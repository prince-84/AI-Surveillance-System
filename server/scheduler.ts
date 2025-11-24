import { db } from './db';
import { cameraConfig, videos } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { downloadRTSPSegment } from './rtspDownloader';
import { processVideo } from './videoProcessor';
import fs from 'fs';
import path from 'path';

class RecordingScheduler {
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private isRunning = false;

  async start() {
    if (this.isRunning) {
      console.log('[Scheduler] Already running');
      return;
    }

    console.log('[Scheduler] Starting automatic recording system');
    this.isRunning = true;

    const cameras = await db.select().from(cameraConfig).where(eq(cameraConfig.isActive, 1));
    
    console.log(`[Scheduler] Found ${cameras.length} active camera(s)`);

    for (const camera of cameras) {
      await this.scheduleCamera(camera);
    }
  }

  async scheduleCamera(camera: typeof cameraConfig.$inferSelect) {
    if (this.intervals.has(camera.id)) {
      clearInterval(this.intervals.get(camera.id)!);
    }

    console.log(`[Scheduler] Scheduling camera "${camera.name}" (${camera.rtspUrl}) - recording every ${camera.recordingInterval} seconds`);

    const recordSegment = async () => {
      try {
        const now = new Date();
        const startTime = new Date(now.getTime() - camera.recordingInterval * 1000);
        const endTime = now;

        console.log(`[Scheduler] Recording segment for camera "${camera.name}" from ${startTime.toISOString()} to ${endTime.toISOString()}`);

        const [video] = await db.insert(videos).values({
          cameraId: camera.id,
          filename: '',
          originalName: `${camera.name}_${Date.now()}`,
          filePath: '',
          fileSize: 0,
          status: 'uploading',
          duration: camera.recordingInterval,
          recordedAt: startTime,
          thumbnailPath: null,
        }).returning();

        let tempVideoPath: string | null = null;
        try {
          tempVideoPath = await downloadRTSPSegment(
            camera.rtspUrl,
            startTime.toISOString(),
            endTime.toISOString(),
            video.id
          );

          await db.update(videos)
            .set({ status: 'processing' })
            .where(eq(videos.id, video.id));

          await processVideo(video.id, tempVideoPath);

          console.log(`[Scheduler] Successfully processed video ${video.id} from camera "${camera.name}"`);
        } catch (error) {
          console.error(`[Scheduler] Error processing video ${video.id}:`, error);
          
          await db.update(videos)
            .set({ 
              status: 'failed',
              errorMessage: error instanceof Error ? error.message : 'Unknown error'
            })
            .where(eq(videos.id, video.id));
        } finally {
          // Clean up temp file and directory
          if (tempVideoPath) {
            const tempDir = path.dirname(tempVideoPath);
            if (fs.existsSync(tempDir)) {
              fs.rmSync(tempDir, { recursive: true, force: true });
              console.log(`[Scheduler] Cleaned up temp directory: ${tempDir}`);
            }
          }
        }
      } catch (error) {
        console.error(`[Scheduler] Error recording segment for camera "${camera.name}":`, error);
      }
    };

    recordSegment();
    const interval = setInterval(recordSegment, camera.recordingInterval * 1000);
    this.intervals.set(camera.id, interval);
  }

  stop() {
    console.log('[Scheduler] Stopping automatic recording system');
    this.intervals.forEach((interval, cameraId) => {
      clearInterval(interval);
    });
    this.intervals.clear();
    this.isRunning = false;
  }

  async updateCamera(cameraId: string) {
    const [camera] = await db.select().from(cameraConfig).where(eq(cameraConfig.id, cameraId));
    
    if (this.intervals.has(cameraId)) {
      clearInterval(this.intervals.get(cameraId)!);
      this.intervals.delete(cameraId);
    }

    if (camera && camera.isActive === 1) {
      await this.scheduleCamera(camera);
    }
  }
}

export const scheduler = new RecordingScheduler();
