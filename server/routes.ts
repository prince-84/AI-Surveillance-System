import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { processVideo } from "./videoProcessor";
import { spawn } from "child_process";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  const objectStorage = new ObjectStorageService();

  // Get all videos
  app.get("/api/videos", async (req, res) => {
    try {
      const videos = await storage.getAllVideos();
      res.json(videos);
    } catch (error) {
      console.error("Error fetching videos:", error);
      res.status(500).json({ error: "Failed to fetch videos" });
    }
  });

  // Get single video
  app.get("/api/videos/:id", async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ error: "Video not found" });
      }
      res.json(video);
    } catch (error) {
      console.error("Error fetching video:", error);
      res.status(500).json({ error: "Failed to fetch video" });
    }
  });

  // Upload video
  app.post("/api/videos/upload", upload.single("video"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No video file provided" });
      }

      const filename = `${Date.now()}-${req.file.originalname.replace(/\s+/g, '-')}`;
      const filePath = `videos/${filename}`;
      
      // Upload to object storage
      await objectStorage.uploadFile(filePath, req.file.buffer, req.file.mimetype);
      
      // Create video record
      const video = await storage.createVideo({
        filename,
        originalName: req.file.originalname,
        filePath,
        fileSize: req.file.size,
        status: 'uploading',
        duration: null,
        thumbnailPath: null,
        errorMessage: null,
      });

      // Save video temporarily for processing
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-upload-'));
      const tempVideoPath = path.join(tempDir, filename);
      fs.writeFileSync(tempVideoPath, req.file.buffer);

      // Start processing asynchronously
      processVideo(video.id, tempVideoPath).finally(() => {
        if (tempDir) {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }
      });

      res.json({ success: true, videoId: video.id });
    } catch (error) {
      console.error("Error uploading video:", error);
      res.status(500).json({ error: "Failed to upload video" });
    }
  });

  // Process RTSP stream
  app.post("/api/videos/rtsp", async (req, res) => {
    let tempDir: string | null = null;
    
    try {
      const { rtspUrl, startDateTime, endDateTime } = req.body;

      if (!rtspUrl || !startDateTime || !endDateTime) {
        return res.status(400).json({ error: "Missing required fields: rtspUrl, startDateTime, endDateTime" });
      }

      // Parse start and end times
      const startDate = new Date(startDateTime);
      const endDate = new Date(endDateTime);

      // Validate times
      if (startDate >= endDate) {
        return res.status(400).json({ error: "Start time must be before end time" });
      }

      // Calculate duration in seconds
      const durationSeconds = Math.floor((endDate.getTime() - startDate.getTime()) / 1000);
      
      // Limit to 2 hours maximum
      if (durationSeconds > 7200) {
        return res.status(400).json({ error: "Maximum recording duration is 2 hours" });
      }

      // Convert datetime-local string to FFmpeg format (YYYYMMDDTHHMMSSZ)
      // Preserve the exact date/time entered by user without timezone conversion
      const formatDateTime = (dateStr: string) => {
        // datetime-local format is "YYYY-MM-DDTHH:mm" or "YYYY-MM-DDTHH:mm:ss"
        // Parse directly without timezone conversion
        const parts = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
        if (!parts) {
          throw new Error(`Invalid datetime format: ${dateStr}`);
        }
        const [, year, month, day, hours, minutes, seconds = '00'] = parts;
        return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
      };

      const startTime = formatDateTime(startDateTime);
      const endTime = formatDateTime(endDateTime);

      // Construct RTSP URL with time parameters - check if URL already has query string
      const separator = rtspUrl.includes('?') ? '&' : '?';
      const fullRtspUrl = `${rtspUrl}${separator}starttime=${startTime}&endtime=${endTime}`;

      const filename = `rtsp-${Date.now()}.mp4`;
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtsp-download-'));
      const tempVideoPath = path.join(tempDir, filename);

      console.log(`Downloading RTSP stream: ${fullRtspUrl} (duration: ${durationSeconds}s)`);

      // Download RTSP stream using FFmpeg with Hikvision-compatible settings
      // Hikvision cameras require VLC-style RTSP handshake for time-based playback
      await new Promise<void>((resolve, reject) => {
        const ffmpeg = spawn('ffmpeg', [
          // Spoof VLC user-agent for Hikvision compatibility
          '-user_agent', 'LibVLC/3.0.20 (LIVE555 Streaming Media v2018.02.18)',
          // Force TCP interleaving (required for Hikvision playback)
          '-rtsp_transport', 'tcp',
          '-rtsp_flags', 'prefer_tcp',
          // Extended timeout for playback stream initialization (60 seconds in microseconds)
          '-timeout', '60000000',
          // Use wall clock timestamps for accurate playback positioning
          '-use_wallclock_as_timestamps', '1',
          '-i', fullRtspUrl,
          '-c:v', 'copy',        // Copy video without re-encoding (fast)
          '-c:a', 'aac',         // Convert audio to AAC (MP4 compatible)
          '-b:a', '128k',        // Audio bitrate
          '-t', String(durationSeconds), // Duration limit
          tempVideoPath
        ]);

        let errorOutput = '';

        ffmpeg.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });

        ffmpeg.on('close', (code) => {
          if (code !== 0) {
            console.error('FFmpeg error:', errorOutput);
            
            // Parse common FFmpeg errors for better user feedback
            let errorMessage = 'Failed to download RTSP stream';
            if (errorOutput.includes('Connection timed out')) {
              errorMessage = 'Camera connection timed out. Please check if camera is accessible.';
            } else if (errorOutput.includes('404 Not Found') || errorOutput.includes('method OPTIONS failed')) {
              errorMessage = 'Invalid RTSP URL or camera path. Please verify the URL is correct.';
            } else if (errorOutput.includes('401') || errorOutput.includes('403')) {
              errorMessage = 'Authentication failed. Please check camera username and password.';
            } else if (errorOutput.includes('codec') && errorOutput.includes('not currently supported')) {
              errorMessage = 'Camera video format not supported. Please try a different camera or encoding setting.';
            }
            
            reject(new Error(errorMessage));
          } else {
            console.log('FFmpeg download completed successfully');
            resolve();
          }
        });

        ffmpeg.on('error', (err) => {
          console.error('FFmpeg spawn error:', err);
          reject(err);
        });
      });

      // Validate downloaded file
      const fileStats = fs.statSync(tempVideoPath);
      const fileSize = fileStats.size;

      // Check if file is empty (download failed)
      if (fileSize === 0) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        return res.status(500).json({ 
          error: "Camera connection failed. Please check: 1) Camera is online, 2) RTSP URL is correct, 3) Time range has recorded data" 
        });
      }

      // Read the downloaded file
      const fileBuffer = fs.readFileSync(tempVideoPath);
      const filePath = `videos/${filename}`;
      
      // Upload to object storage
      await objectStorage.uploadFile(filePath, fileBuffer, 'video/mp4');
      
      // Create video record
      const video = await storage.createVideo({
        filename,
        originalName: `RTSP Recording ${new Date(startDateTime).toLocaleString()}`,
        filePath,
        fileSize,
        status: 'uploading',
        duration: null,
        thumbnailPath: null,
        errorMessage: null,
      });

      // Start processing asynchronously
      processVideo(video.id, tempVideoPath).finally(() => {
        if (tempDir) {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }
      });

      res.json({ success: true, videoId: video.id });
    } catch (error) {
      console.error("Error processing RTSP stream:", error);
      
      // Clean up temp directory if it exists
      if (tempDir) {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (cleanupError) {
          console.error("Failed to cleanup temp directory:", cleanupError);
        }
      }
      
      // Send specific error message if available
      const errorMessage = error instanceof Error ? error.message : "Failed to process RTSP stream";
      res.status(500).json({ error: errorMessage });
    }
  });

  // Get all events
  app.get("/api/events", async (req, res) => {
    try {
      const videoId = req.query.videoId as string | undefined;
      const events = videoId 
        ? await storage.getEventsByVideoId(videoId)
        : await storage.getAllEvents();
      res.json(events);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  // Get single event
  app.get("/api/events/:id", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error) {
      console.error("Error fetching event:", error);
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  // Get all reports
  app.get("/api/reports", async (req, res) => {
    try {
      const reports = await storage.getAllReports();
      res.json(reports);
    } catch (error) {
      console.error("Error fetching reports:", error);
      res.status(500).json({ error: "Failed to fetch reports" });
    }
  });

  // Get report by video ID
  app.get("/api/reports/video/:videoId", async (req, res) => {
    try {
      const report = await storage.getReportByVideoId(req.params.videoId);
      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }
      res.json(report);
    } catch (error) {
      console.error("Error fetching report:", error);
      res.status(500).json({ error: "Failed to fetch report" });
    }
  });

  // Get single report
  app.get("/api/reports/:id", async (req, res) => {
    try {
      const report = await storage.getReport(req.params.id);
      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }
      res.json(report);
    } catch (error) {
      console.error("Error fetching report:", error);
      res.status(500).json({ error: "Failed to fetch report" });
    }
  });

  // Camera Configuration CRUD
  app.get("/api/cameras", async (req, res) => {
    try {
      const cameras = await storage.getAllCameras();
      res.json(cameras);
    } catch (error) {
      console.error("Error fetching cameras:", error);
      res.status(500).json({ error: "Failed to fetch cameras" });
    }
  });

  app.get("/api/cameras/:id", async (req, res) => {
    try {
      const camera = await storage.getCamera(req.params.id);
      if (!camera) {
        return res.status(404).json({ error: "Camera not found" });
      }
      res.json(camera);
    } catch (error) {
      console.error("Error fetching camera:", error);
      res.status(500).json({ error: "Failed to fetch camera" });
    }
  });

  app.post("/api/cameras", async (req, res) => {
    try {
      const camera = await storage.createCamera(req.body);
      res.json(camera);
    } catch (error) {
      console.error("Error creating camera:", error);
      res.status(500).json({ error: "Failed to create camera" });
    }
  });

  app.patch("/api/cameras/:id", async (req, res) => {
    try {
      const camera = await storage.updateCamera(req.params.id, req.body);
      if (!camera) {
        return res.status(404).json({ error: "Camera not found" });
      }
      res.json(camera);
    } catch (error) {
      console.error("Error updating camera:", error);
      res.status(500).json({ error: "Failed to update camera" });
    }
  });

  app.delete("/api/cameras/:id", async (req, res) => {
    try {
      await storage.deleteCamera(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting camera:", error);
      res.status(500).json({ error: "Failed to delete camera" });
    }
  });

  // Serve files from object storage (snapshots, videos, etc.)
  app.get("/api/files/*", async (req, res) => {
    try {
      // Extract file path from URL (everything after /api/files/)
      const relativePath = req.path.replace('/api/files/', '');
      if (!relativePath) {
        return res.status(400).json({ error: "File path is required" });
      }

      // Prepend PRIVATE_OBJECT_DIR to get full storage path
      const privateObjectDir = objectStorage.getPrivateObjectDir();
      const fullPath = `${privateObjectDir}/${relativePath}`;
      
      console.log(`[FILE SERVE] Requested URL: ${req.path}`);
      console.log(`[FILE SERVE] Relative path: ${relativePath}`);
      console.log(`[FILE SERVE] Private object dir: ${privateObjectDir}`);
      console.log(`[FILE SERVE] Full storage path: ${fullPath}`);
      
      const file = await objectStorage.getFile(fullPath);
      await objectStorage.downloadObject(file, res);
    } catch (error) {
      console.error(`[FILE SERVE ERROR] Path: ${req.path}`, error);
      if (!res.headersSent) {
        res.status(404).json({ error: "File not found" });
      }
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
