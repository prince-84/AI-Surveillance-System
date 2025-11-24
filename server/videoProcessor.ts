import { spawn } from "child_process";
import { promisify } from "util";
import { exec } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { fileURLToPath } from "url";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { generateIncidentReport } from "./geminiService";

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

async function runYOLO(framePath: string): Promise<Detection[]> {
  return new Promise((resolve, reject) => {
    const pythonPath = process.env.PYTHON_PATH || 'python3';
    const scriptPath = path.join(__dirname, 'yolo_detect.py');
    
    const childProcess = spawn(pythonPath, [scriptPath, framePath]);
    
    let output = '';
    let errorOutput = '';
    
    childProcess.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    childProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    childProcess.on('close', (code) => {
      if (code !== 0) {
        console.error('YOLO process error:', errorOutput);
        resolve([]);
      } else {
        try {
          const detections = JSON.parse(output);
          resolve(detections);
        } catch (e) {
          console.error('Failed to parse YOLO output:', e);
          resolve([]);
        }
      }
    });
  });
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
      const frames = await extractFrames(videoPath, tempDir, 0.5);
      
      console.log(`Processing ${frames.length} frames...`);
      const allEvents: any[] = [];
      
      for (let i = 0; i < frames.length; i++) {
        const framePath = frames[i];
        const frameNumber = i + 1;
        const timestamp = Math.floor((frameNumber / frames.length) * duration);
        
        const detections = await runYOLO(framePath);
        
        if (detections.length > 0) {
          const eventData = analyzeDetections(detections, frameNumber, timestamp);
          
          if (eventData) {
            const event = await storage.createEvent({
              videoId,
              type: eventData.type as any,
              timestamp,
              confidence: eventData.confidence,
              description: eventData.description,
              frameNumber,
              framePath: null,
              detections: detections as any,
            });
            
            allEvents.push(event);
          }
        }
      }
      
      console.log(`Created ${allEvents.length} events`);
      
      if (allEvents.length > 0) {
        const video = await storage.getVideo(videoId);
        console.log('Generating AI report...');
        const reportData = await generateIncidentReport(allEvents, video?.originalName || 'Video');
        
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
