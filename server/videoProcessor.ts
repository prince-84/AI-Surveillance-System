import { promisify } from "util";
import { exec } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { analyzeBatchWithSmolVLM, generateSmolVLMReport, type SmolVLMDetection } from "./smolvlm_api";

const execPromise = promisify(exec);

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

async function extractFrames(videoPath: string, outputDir: string, fps: number = 0.33): Promise<string[]> {
  // Extract 1 frame every 3 seconds (0.33 FPS) for optimal balance between speed and accuracy
  // Surveillance events typically last 5+ seconds, so this captures all important activity
  await execPromise(`ffmpeg -i "${videoPath}" -vf fps=${fps} "${outputDir}/frame_%04d.jpg"`);
  
  const files = fs.readdirSync(outputDir).filter(f => f.startsWith('frame_'));
  return files.map(f => path.join(outputDir, f)).sort();
}


async function getVideoDuration(videoPath: string): Promise<number> {
  try {
    const { stdout } = await execPromise(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`
    );
    return Math.floor(parseFloat(stdout.trim()));
  } catch (error) {
    console.error('Error getting video duration:', error);
    return 0;
  }
}

export async function processVideo(videoId: string, videoPath: string) {
  console.log(`Starting processing for video ${videoId}`);
  
  try {
    await storage.updateVideo(videoId, { status: 'processing' });
    
    const duration = await getVideoDuration(videoPath);
    await storage.updateVideo(videoId, { duration });
    
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-frames-'));
    
    try {
      console.log('Extracting frames...');
      const frames = await extractFrames(videoPath, tempDir, 0.33);
      
      console.log(`Processing ${frames.length} frames with SmolVLM vision-language analysis...`);
      const allEvents: any[] = [];
      const smolVLMAnalyses: SmolVLMDetection[] = [];
      const objectStorage = new ObjectStorageService();
      
      // Run SmolVLM on all frames (sequential with rate limiting)
      console.log('[SmolVLM] Starting batch vision analysis...');
      const smolVLMPrompt = `Analyze this surveillance camera frame. Describe what you see:
- People: count, activities, clothing
- Vehicles: types, colors, positions  
- Objects: notable items
- Behavior: any unusual or suspicious activity
Keep response under 150 words.`;
      
      const batchResults = await analyzeBatchWithSmolVLM(frames, smolVLMPrompt);
      console.log(`[SmolVLM] Batch analysis complete for ${Object.keys(batchResults).length} frames`);
      
      for (let i = 0; i < frames.length; i++) {
        const framePath = frames[i];
        const frameNumber = i + 1;
        const timestamp = Math.floor((frameNumber / frames.length) * duration);
        
        const smolVLMResult = batchResults[framePath];
        
        if (smolVLMResult && smolVLMResult.confidence > 0.3) {
          smolVLMAnalyses.push(smolVLMResult);
          
          // Determine event type from SmolVLM analysis
          const analysis = smolVLMResult.analysis.toLowerCase();
          let eventType = 'unknown_object';
          
          if (analysis.includes('person') || analysis.includes('people')) {
            const personCount = analysis.match(/(\d+)\s+(person|people)/i);
            if (personCount && parseInt(personCount[1]) >= 3) {
              eventType = 'multiple_people';
            } else {
              eventType = 'person_entered';
            }
          } else if (analysis.includes('vehicle') || analysis.includes('car') || analysis.includes('motorcycle')) {
            eventType = 'vehicle_detected';
          } else if (analysis.includes('suspicious') || analysis.includes('unusual')) {
            eventType = 'suspicious_movement';
          } else if (analysis.includes('bag') || analysis.includes('package') || analysis.includes('unattended')) {
            eventType = 'object_left_behind';
          }
          
          // Upload frame as snapshot (no annotations needed - SmolVLM provides description)
          const snapshotFilename = `event_${videoId}_${frameNumber}_${Date.now()}.jpg`;
          const snapshotBuffer = fs.readFileSync(framePath);
          const storagePath = `events/${snapshotFilename}`;
          
          console.log(`[SmolVLM] Uploading snapshot for frame ${frameNumber}: ${storagePath}`);
          await objectStorage.uploadFile(storagePath, snapshotBuffer, 'image/jpeg');
          
          const thumbnailUrl = `/api/files/${storagePath}`;
          
          const event = await storage.createEvent({
            videoId,
            type: eventType as any,
            timestamp,
            confidence: Math.round(smolVLMResult.confidence * 100),
            description: smolVLMResult.description,
            frameNumber,
            framePath: null,
            thumbnailPath: thumbnailUrl,
            detections: {
              analysis: smolVLMResult.analysis,
              timestamp: formatTime(timestamp),
              frameNumber,
              eventType,
            } as any,
          });
          
          allEvents.push(event);
        }
      }
      
      console.log(`Created ${allEvents.length} events`);
      
      if (allEvents.length > 0 && smolVLMAnalyses.length > 0) {
        const video = await storage.getVideo(videoId);
        console.log('Generating SmolVLM-powered AI report...');
        const reportData = await generateSmolVLMReport(smolVLMAnalyses, video?.originalName || 'Video');
        
        await storage.createReport({
          videoId,
          summary: reportData.summary,
          eventCount: allEvents.length,
          keyFindings: reportData.keyFindings as any,
          recommendations: reportData.recommendations,
        });
      }
      
      await storage.updateVideo(videoId, {
        status: 'completed',
        processedAt: new Date(),
      });
      
      console.log(`Video ${videoId} processed successfully`);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  } catch (error) {
    console.error(`Error processing video ${videoId}:`, error);
    await storage.updateVideo(videoId, {
      status: 'failed',
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
