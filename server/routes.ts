import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { insertCameraConfigSchema } from "@shared/schema";
import { z } from "zod";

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
      // Use insertCameraConfigSchema with additional refinements for safety
      const validatedData = insertCameraConfigSchema
        .extend({
          recordingInterval: z.number().int().min(60).max(7200).refine(Number.isFinite, "Recording interval must be a valid number"),
        })
        .parse(req.body);
      
      const camera = await storage.createCamera(validatedData);
      res.json(camera);
    } catch (error) {
      console.error("Error creating camera:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid camera data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create camera" });
    }
  });

  app.patch("/api/cameras/:id", async (req, res) => {
    try {
      // Create update schema that validates each field when provided
      const updateSchema = z.object({
        name: z.string().min(1).optional(),
        rtspUrl: z.string().url().startsWith("rtsp://").optional(),
        recordingInterval: z.number().int().min(60).max(7200).refine(Number.isFinite, "Recording interval must be a valid number").optional(),
        isActive: z.number().int().min(0).max(1).optional(),
      });
      
      const validatedData = updateSchema.parse(req.body);
      const camera = await storage.updateCamera(req.params.id, validatedData);
      if (!camera) {
        return res.status(404).json({ error: "Camera not found" });
      }
      res.json(camera);
    } catch (error) {
      console.error("Error updating camera:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid camera data", details: error.errors });
      }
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

      console.log(`[FILE SERVE] Requested: ${relativePath}, isLocal: ${objectStorage.isLocal()}`);
      
      if (objectStorage.isLocal()) {
        // Local storage: serve from local file system
        console.log(`[FILE SERVE] Looking for local file: ${relativePath}`);
        const file = await objectStorage.getFile(relativePath);
        console.log(`[FILE SERVE] Found file: ${file}`);
        await objectStorage.downloadObject(file, res);
      } else {
        // Replit: Prepend PRIVATE_OBJECT_DIR to get full storage path
        const privateObjectDir = objectStorage.getPrivateObjectDir();
        const fullPath = `${privateObjectDir}/${relativePath}`;
        
        console.log(`[FILE SERVE] Full storage path: ${fullPath}`);
        
        const file = await objectStorage.getFile(fullPath);
        await objectStorage.downloadObject(file, res);
      }
    } catch (error: any) {
      console.error(`[FILE SERVE ERROR] Path: ${req.path}, Error: ${error.message}`);
      if (!res.headersSent) {
        res.status(404).json({ error: "File not found" });
      }
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
