import { videos, events, reports, cameraConfig, type Video, type Event, type Report, type CameraConfig, type InsertVideo, type InsertEvent, type InsertReport, type InsertCameraConfig } from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // Camera Configuration
  getCamera(id: string): Promise<CameraConfig | undefined>;
  getAllCameras(): Promise<CameraConfig[]>;
  createCamera(camera: InsertCameraConfig): Promise<CameraConfig>;
  updateCamera(id: string, updates: Partial<Omit<CameraConfig, 'id' | 'createdAt'>>): Promise<CameraConfig | undefined>;
  deleteCamera(id: string): Promise<void>;
  
  // Videos
  getVideo(id: string): Promise<Video | undefined>;
  getAllVideos(): Promise<Video[]>;
  createVideo(video: InsertVideo): Promise<Video>;
  updateVideo(id: string, updates: Partial<Omit<Video, 'id' | 'uploadedAt'>>): Promise<Video | undefined>;
  
  // Events
  getEvent(id: string): Promise<Event | undefined>;
  getAllEvents(): Promise<Event[]>;
  getEventsByVideoId(videoId: string): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  
  // Reports
  getReport(id: string): Promise<Report | undefined>;
  getAllReports(): Promise<Report[]>;
  getReportByVideoId(videoId: string): Promise<Report | undefined>;
  createReport(report: InsertReport): Promise<Report>;
}

export class DatabaseStorage implements IStorage {
  // Camera Configuration
  async getCamera(id: string): Promise<CameraConfig | undefined> {
    const [camera] = await db.select().from(cameraConfig).where(eq(cameraConfig.id, id));
    return camera || undefined;
  }

  async getAllCameras(): Promise<CameraConfig[]> {
    return await db.select().from(cameraConfig).orderBy(desc(cameraConfig.createdAt));
  }

  async createCamera(insertCamera: InsertCameraConfig): Promise<CameraConfig> {
    const [camera] = await db.insert(cameraConfig).values(insertCamera).returning();
    return camera;
  }

  async updateCamera(id: string, updates: Partial<Omit<CameraConfig, 'id' | 'createdAt'>>): Promise<CameraConfig | undefined> {
    const [camera] = await db
      .update(cameraConfig)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(cameraConfig.id, id))
      .returning();
    return camera || undefined;
  }

  async deleteCamera(id: string): Promise<void> {
    await db.delete(cameraConfig).where(eq(cameraConfig.id, id));
  }

  // Videos
  async getVideo(id: string): Promise<Video | undefined> {
    const [video] = await db.select().from(videos).where(eq(videos.id, id));
    return video || undefined;
  }

  async getAllVideos(): Promise<Video[]> {
    return await db.select().from(videos).orderBy(desc(videos.uploadedAt));
  }

  async createVideo(insertVideo: InsertVideo): Promise<Video> {
    const [video] = await db.insert(videos).values(insertVideo).returning();
    return video;
  }

  async updateVideo(id: string, updates: Partial<Omit<Video, 'id' | 'uploadedAt'>>): Promise<Video | undefined> {
    const [video] = await db
      .update(videos)
      .set(updates as any)
      .where(eq(videos.id, id))
      .returning();
    return video || undefined;
  }

  // Events
  async getEvent(id: string): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getAllEvents(): Promise<Event[]> {
    return await db.select().from(events).orderBy(desc(events.timestamp));
  }

  async getEventsByVideoId(videoId: string): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.videoId, videoId)).orderBy(desc(events.timestamp));
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const [event] = await db.insert(events).values(insertEvent).returning();
    return event;
  }

  // Reports
  async getReport(id: string): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.id, id));
    return report || undefined;
  }

  async getAllReports(): Promise<Report[]> {
    return await db.select().from(reports).orderBy(desc(reports.generatedAt));
  }

  async getReportByVideoId(videoId: string): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.videoId, videoId));
    return report || undefined;
  }

  async createReport(insertReport: InsertReport): Promise<Report> {
    const [report] = await db.insert(reports).values(insertReport).returning();
    return report;
  }
}

export const storage = new DatabaseStorage();
