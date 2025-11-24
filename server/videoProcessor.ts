import { spawn } from "child_process";
import { promisify } from "util";
import { exec } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { fileURLToPath } from "url";
import sharp from "sharp";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { generateIncidentReport } from "./geminiService";
import { analyzeImageWithSmolVLM, analyzeBatchWithSmolVLM, generateSmolVLMReport, type SmolVLMDetection } from "./smolvlm_api";

const execPromise = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface Detection {
  class: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
}

function analyzeDetections(detections: Detection[], frameNumber: number, timestamp: number): {
  type: string;
  description: string;
  confidence: number;
} | null {
  if (detections.length === 0) {
    return null;
  }

  const people = detections.filter(d => d.class === 'person');
  const vehicles = detections.filter(d => d.class === 'car' || d.class === 'truck' || d.class === 'motorcycle');
  const objects = detections.filter(d => d.class === 'bag' || d.class === 'backpack' || d.class === 'suitcase');

  const avgConfidence = Math.round(
    detections.reduce((sum, d) => sum + d.confidence, 0) / detections.length * 100
  );

  if (people.length >= 3) {
    return {
      type: 'multiple_people',
      description: `${people.length} people detected in frame at ${formatTime(timestamp)}`,
      confidence: avgConfidence,
    };
  }

  if (people.length >= 1) {
    return {
      type: 'person_entered',
      description: `Person detected entering area at ${formatTime(timestamp)}`,
      confidence: avgConfidence,
    };
  }

  if (vehicles.length > 0) {
    return {
      type: 'vehicle_detected',
      description: `${vehicles[0].class} detected at ${formatTime(timestamp)}`,
      confidence: avgConfidence,
    };
  }

  if (objects.length > 0) {
    return {
      type: 'object_left_behind',
      description: `Unattended ${objects[0].class} detected at ${formatTime(timestamp)}`,
      confidence: avgConfidence,
    };
  }

  return {
    type: 'unknown_object',
    description: `${detections.length} objects detected at ${formatTime(timestamp)}`,
    confidence: avgConfidence,
  };
}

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

async function runYOLOBatch(framePaths: string[]): Promise<Record<string, Detection[]>> {
  return new Promise((resolve, reject) => {
    try {
      const pythonPath = process.env.PYTHON_PATH || 'python3';
      const scriptPath = path.join(__dirname, 'yolo_detect.py');
      
      // Pass all frame paths to YOLO script for batch processing
      const childProcess = spawn(pythonPath, [scriptPath, ...framePaths]);
      
      let output = '';
      let errorOutput = '';
      
      childProcess.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      childProcess.stderr.on('data', (data) => {
        // stderr is for logging only, should not corrupt JSON on stdout
        errorOutput += data.toString();
        const msg = data.toString().trim();
        if (msg) {
          console.log('[YOLO]', msg);
        }
      });
      
      childProcess.on('close', (code) => {
        if (code !== 0) {
          console.error('[YOLO] Process exited with code:', code);
          console.error('[YOLO] Error output:', errorOutput);
          resolve({});
        } else {
          try {
            // Validate output is valid JSON object
            const results = JSON.parse(output.trim());
            
            // Ensure results is an object (not array or primitive)
            if (typeof results !== 'object' || Array.isArray(results) || results === null) {
              console.error('[YOLO] Invalid batch result format (expected object):', typeof results);
              resolve({});
              return;
            }
            
            // Validate all values are arrays
            const validResults: Record<string, Detection[]> = {};
            for (const [framePath, detections] of Object.entries(results)) {
              if (Array.isArray(detections)) {
                validResults[framePath] = detections as Detection[];
              } else {
                console.warn(`[YOLO] Invalid detections for ${framePath}:`, typeof detections);
                validResults[framePath] = [];
              }
            }
            
            resolve(validResults);
          } catch (e) {
            console.error('[YOLO] Failed to parse batch output:', e);
            console.error('[YOLO] Raw output:', output);
            resolve({});
          }
        }
      });
    } catch (error) {
      console.error('[YOLO] Error running batch:', error);
      resolve({});
    }
  });
}

// Keep backward compatibility
async function runYOLO(framePath: string): Promise<Detection[]> {
  const results = await runYOLOBatch([framePath]);
  return results[framePath] || [];
}

async function annotateImage(framePath: string, detections: Detection[], outputPath: string): Promise<void> {
  const image = sharp(framePath);
  const metadata = await image.metadata();
  const width = metadata.width || 640;
  const height = metadata.height || 480;

  // Create SVG overlay with bounding boxes
  const svgElements = detections.map(det => {
    const color = det.class === 'person' ? '#00FF00' : det.class.includes('vehicle') || det.class.includes('car') ? '#FF0000' : '#FFFF00';
    const x = det.bbox.x;
    const y = det.bbox.y;
    const w = det.bbox.width;
    const h = det.bbox.height;
    
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" 
            fill="none" stroke="${color}" stroke-width="3"/>
      <text x="${x}" y="${y - 5}" 
            font-family="Arial" font-size="16" font-weight="bold"
            fill="${color}" stroke="#000" stroke-width="1">
        ${det.class} ${Math.round(det.confidence * 100)}%
      </text>
    `;
  }).join('');

  const svg = `
    <svg width="${width}" height="${height}">
      ${svgElements}
    </svg>
  `;

  // Composite SVG overlay onto the image
  await image
    .composite([{
      input: Buffer.from(svg),
      top: 0,
      left: 0
    }])
    .toFile(outputPath);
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
      
      // Create directory for annotated snapshots
      const snapshotsDir = path.join(tempDir, 'snapshots');
      fs.mkdirSync(snapshotsDir, { recursive: true });
      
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
            detections: [{ analysis: smolVLMResult.analysis }] as any,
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
