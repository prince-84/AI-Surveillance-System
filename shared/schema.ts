import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const videoStatusEnum = pgEnum("video_status", ["uploading", "processing", "completed", "failed"]);
export const eventTypeEnum = pgEnum("event_type", [
  "person_entered",
  "suspicious_movement",
  "multiple_people",
  "object_left_behind",
  "vehicle_detected",
  "unknown_object"
]);

export const cameraConfig = pgTable("camera_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  rtspUrl: text("rtsp_url").notNull(),
  recordingInterval: integer("recording_interval").notNull().default(600),
  isActive: integer("is_active").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const videos = pgTable("videos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cameraId: varchar("camera_id").references(() => cameraConfig.id, { onDelete: "set null" }),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  filePath: text("file_path").notNull(),
  fileSize: integer("file_size").notNull(),
  duration: integer("duration"),
  recordedAt: timestamp("recorded_at"),
  status: videoStatusEnum("status").notNull().default("uploading"),
  thumbnailPath: text("thumbnail_path"),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
});

export const events = pgTable("events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  videoId: varchar("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
  type: eventTypeEnum("type").notNull(),
  timestamp: integer("timestamp").notNull(),
  confidence: integer("confidence").notNull(),
  description: text("description").notNull(),
  frameNumber: integer("frame_number").notNull(),
  framePath: text("frame_path"),
  thumbnailPath: text("thumbnail_path"),
  detections: jsonb("detections").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  videoId: varchar("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
  summary: text("summary").notNull(),
  eventCount: integer("event_count").notNull(),
  keyFindings: jsonb("key_findings").notNull(),
  recommendations: text("recommendations"),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
});

export const cameraConfigRelations = relations(cameraConfig, ({ many }) => ({
  videos: many(videos),
}));

export const videosRelations = relations(videos, ({ many, one }) => ({
  events: many(events),
  reports: many(reports),
  camera: one(cameraConfig, {
    fields: [videos.cameraId],
    references: [cameraConfig.id],
  }),
}));

export const eventsRelations = relations(events, ({ one }) => ({
  video: one(videos, {
    fields: [events.videoId],
    references: [videos.id],
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  video: one(videos, {
    fields: [reports.videoId],
    references: [videos.id],
  }),
}));

export const insertCameraConfigSchema = createInsertSchema(cameraConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertVideoSchema = createInsertSchema(videos).omit({
  id: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  generatedAt: true,
});

export type InsertCameraConfig = z.infer<typeof insertCameraConfigSchema>;
export type CameraConfig = typeof cameraConfig.$inferSelect;
export type InsertVideo = z.infer<typeof insertVideoSchema>;
export type Video = typeof videos.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reports.$inferSelect;
