import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { processVideo } from "./videoProcessor";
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
        fs.rmSync(tempDir, { recursive: true, force: true });
      });

      res.json({ success: true, videoId: video.id });
    } catch (error) {
      console.error("Error uploading video:", error);
      res.status(500).json({ error: "Failed to upload video" });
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

  const httpServer = createServer(app);

  return httpServer;
}
