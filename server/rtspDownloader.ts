import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { db } from './db';
import { videos } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { ObjectStorageService } from './objectStorage';

const objectStorage = new ObjectStorageService();

export async function downloadRTSPSegment(
  rtspUrl: string,
  startDateTime: string,
  endDateTime: string,
  videoId: string
): Promise<string> {
  const startDate = new Date(startDateTime);
  const endDate = new Date(endDateTime);
  
  const durationSeconds = Math.floor((endDate.getTime() - startDate.getTime()) / 1000);
  
  const formatDateTime = (date: Date) => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
  };
  
  const startTime = formatDateTime(startDate);
  const endTime = formatDateTime(endDate);
  
  const separator = rtspUrl.includes('?') ? '&' : '?';
  const fullRtspUrl = `${rtspUrl}${separator}starttime=${startTime}&endtime=${endTime}`;
  
  const filename = `camera_${videoId}_${Date.now()}.mp4`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtsp-download-'));
  const tempVideoPath = path.join(tempDir, filename);
  
  console.log(`[RTSP] Downloading stream: ${fullRtspUrl} (duration: ${durationSeconds}s)`);
  
  try {
    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn('ffmpeg', [
        '-user_agent', 'LibVLC/3.0.20 (LIVE555 Streaming Media v2018.02.18)',
        '-rtsp_transport', 'tcp',
        '-rtsp_flags', 'prefer_tcp',
        '-timeout', '60000000',
        '-use_wallclock_as_timestamps', '1',
        '-i', fullRtspUrl,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-t', String(durationSeconds),
        tempVideoPath
      ]);
      
      let errorOutput = '';
      
      ffmpeg.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      ffmpeg.on('close', (code) => {
        if (code !== 0) {
          console.error('[RTSP] FFmpeg error:', errorOutput);
          
          let errorMessage = 'Failed to download RTSP stream';
          if (errorOutput.includes('Connection timed out')) {
            errorMessage = 'Camera connection timed out';
          } else if (errorOutput.includes('404 Not Found')) {
            errorMessage = 'Invalid RTSP URL or camera path';
          } else if (errorOutput.includes('401') || errorOutput.includes('403')) {
            errorMessage = 'Authentication failed';
          }
          
          reject(new Error(errorMessage));
        } else {
          console.log('[RTSP] Download completed successfully');
          resolve();
        }
      });
      
      ffmpeg.on('error', (err) => {
        console.error('[RTSP] Spawn error:', err);
        reject(err);
      });
    });
    
    const fileStats = fs.statSync(tempVideoPath);
    const fileSize = fileStats.size;
    
    if (fileSize === 0) {
      throw new Error('Downloaded file is empty');
    }
    
    const fileBuffer = fs.readFileSync(tempVideoPath);
    
    // Organize by date: videos/YYYY-MM-DD/filename.mp4
    const dateStr = startDate.toISOString().split('T')[0];
    const filePath = `videos/${dateStr}/${filename}`;
    
    await objectStorage.uploadFile(filePath, fileBuffer, 'video/mp4');
    
    // Update video record
    await db.update(videos)
      .set({
        filePath,
        fileSize,
        filename,
      })
      .where(eq(videos.id, videoId));
    
    console.log(`[RTSP] Video uploaded to storage: ${filePath}`);
    
    // Clean up temp files
    fs.rmSync(tempDir, { recursive: true, force: true });
    
    return tempVideoPath;
  } catch (error) {
    // Clean up on error
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    
    // Update video status to failed
    await db.update(videos)
      .set({
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      })
      .where(eq(videos.id, videoId));
    
    throw error;
  }
}
