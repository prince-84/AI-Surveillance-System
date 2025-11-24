import { downloadRTSPSegment } from './rtspDownloader';
import { processVideo } from './videoProcessor';
import { db } from './db';
import { cameraConfig, videos } from '@shared/schema';
import { eq } from 'drizzle-orm';

class RecordingScheduler {
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  
  async start() {
    console.log('[SCHEDULER] Starting automatic recording scheduler...');
    
    // Load all active cameras
    const cameras = await db.select().from(cameraConfig).where(eq(cameraConfig.isActive, 1));
    
    for (const camera of cameras) {
      this.scheduleCamera(camera);
    }
    
    console.log(`[SCHEDULER] Scheduled ${cameras.length} active cameras`);
  }
  
  scheduleCamera(camera: any) {
    if (this.intervals.has(camera.id)) {
      console.log(`[SCHEDULER] Camera ${camera.name} already scheduled, skipping`);
      return;
    }
    
    console.log(`[SCHEDULER] Scheduling camera: ${camera.name} (every ${camera.recordingInterval}s)`);
    
    // Start recording immediately
    this.recordSegment(camera);
    
    // Schedule recurring recordings
    const interval = setInterval(async () => {
      await this.recordSegment(camera);
    }, camera.recordingInterval * 1000);
    
    this.intervals.set(camera.id, interval);
  }
  
  async recordSegment(camera: any) {
    try {
      const now = new Date();
      const endTime = now;
      const startTime = new Date(now.getTime() - (camera.recordingInterval * 1000));
      
      console.log(`[SCHEDULER] Recording segment for camera: ${camera.name}`);
      console.log(`[SCHEDULER] Time range: ${startTime.toISOString()} to ${endTime.toISOString()}`);
      
      // Create video record with "processing" status
      const videoRecord = await db.insert(videos).values({
        cameraId: camera.id,
        filename: `camera_${camera.id}_${Date.now()}.mp4`,
        originalName: `${camera.name} - ${startTime.toLocaleString()}`,
        filePath: 'pending',
        fileSize: 0,
        recordedAt: startTime,
        status: 'processing',
      }).returning();
      
      const videoId = videoRecord[0].id;
      
      // Download RTSP segment (this will update the video record)
      await downloadRTSPSegment(
        camera.rtspUrl,
        startTime.toISOString(),
        endTime.toISOString(),
        videoId
      );
      
      // Process the downloaded video
      await processVideo(videoId);
      
      console.log(`[SCHEDULER] Successfully recorded and processed segment for camera: ${camera.name}`);
    } catch (error) {
      console.error(`[SCHEDULER] Error recording segment for camera ${camera.name}:`, error);
    }
  }
  
  stopCamera(cameraId: string) {
    const interval = this.intervals.get(cameraId);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(cameraId);
      console.log(`[SCHEDULER] Stopped recording for camera ID: ${cameraId}`);
    }
  }
  
  async reloadCameras() {
    console.log('[SCHEDULER] Reloading camera configurations...');
    
    // Stop all current intervals
    this.intervals.forEach((interval, cameraId) => {
      clearInterval(interval);
      console.log(`[SCHEDULER] Stopped camera: ${cameraId}`);
    });
    this.intervals.clear();
    
    // Restart scheduler
    await this.start();
  }
  
  stop() {
    console.log('[SCHEDULER] Stopping all scheduled recordings...');
    this.intervals.forEach((interval) => clearInterval(interval));
    this.intervals.clear();
  }
}

export const scheduler = new RecordingScheduler();
