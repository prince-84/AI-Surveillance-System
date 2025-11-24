# AI Surveillance System

## Overview

This is an AI-powered video surveillance analysis system that allows users to upload recorded surveillance videos OR download footage directly from RTSP cameras with date/time range selection. The system automatically detects objects and events using computer vision, and generates comprehensive incident reports using AI. It processes videos to identify people, vehicles, and suspicious activities, then creates detailed security reports with recommendations.

**Key Features:**
- File upload support for MP4 videos (up to 500MB)
- RTSP camera stream download with date/time range selection (up to 2 hours)
- Automatic object detection using YOLO
- Event timeline with detected activities
- AI-generated incident reports using Google Gemini

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React with TypeScript, utilizing Vite as the build tool and development server.

**UI Component System**: Built on Radix UI primitives with shadcn/ui component library following the "new-york" style variant. The design system emphasizes:
- Material Design principles with inspiration from Linear's data presentation
- Professional security dashboard aesthetic (DataDog, Grafana-inspired)
- Data-first visual hierarchy prioritizing events, timestamps, and detections
- Custom typography using Inter for UI text and JetBrains Mono for technical data
- Tailwind CSS with custom spacing primitives and HSL-based color system

**Routing**: Client-side routing implemented with Wouter, supporting routes for:
- Video upload (`/`)
- Video library (`/videos`)
- Event timeline (`/events`)
- Reports listing (`/reports`)
- Individual report details (`/reports/:videoId`)

**State Management**: TanStack Query (React Query) for server state management with aggressive caching strategies (staleTime: Infinity) to minimize API calls.

**Key Design Decisions**:
- Single-page application with code-splitting via dynamic imports
- Form handling through React Hook Form with Zod validation via @hookform/resolvers
- Toast notifications for user feedback using Radix UI Toast primitives
- Responsive sidebar navigation with mobile-friendly collapsible menu

### Backend Architecture

**Runtime**: Node.js with Express.js server framework.

**Development vs Production**:
- **Development**: Vite middleware integration for HMR and on-demand compilation
- **Production**: Pre-built static assets served from `dist/public` directory
- Separate entry points (`index-dev.ts` vs `index-prod.ts`) for environment-specific setup

**API Design**: RESTful endpoints with the following structure:
- `GET /api/videos` - Retrieve all videos
- `GET /api/videos/:id` - Retrieve single video details
- `POST /api/videos/upload` - Upload new video (multipart/form-data, 500MB limit)
- `POST /api/videos/rtsp` - Download RTSP stream with date/time range (JSON body with rtspUrl, startDateTime, endDateTime)
- `GET /api/events` - Retrieve all events
- `GET /api/events?videoId=:id` - Retrieve events for specific video
- `GET /api/reports` - Retrieve all reports
- `GET /api/reports/video/:videoId` - Retrieve report for specific video
- `POST /api/reports/generate/:videoId` - Generate AI report for video

**Request Processing**:
- Multer middleware for handling multipart file uploads (in-memory storage)
- JSON body parsing with raw body preservation for webhook verification
- Request/response logging with duration tracking for API endpoints

### Data Storage

**Database**: PostgreSQL accessed via Neon serverless driver with WebSocket connections for edge compatibility.

**ORM**: Drizzle ORM with type-safe schema definitions and migrations stored in `./migrations` directory.

**Schema Structure**:
- **Videos Table**: Stores video metadata (filename, file path, size, duration, processing status, timestamps)
- **Events Table**: Records detected events with foreign key to videos (type, timestamp, confidence, frame data, detections as JSONB)
- **Reports Table**: AI-generated incident reports with foreign key to videos (summary, event count, key findings as JSONB array, recommendations)

**Enums**:
- `video_status`: uploading | processing | completed | failed
- `event_type`: person_entered | suspicious_movement | multiple_people | object_left_behind | vehicle_detected | unknown_object

**Data Access Layer**: Repository pattern implemented via `IStorage` interface with `DatabaseStorage` implementation for all CRUD operations.

### Video Processing Pipeline

**Processing Flow (File Upload)**:
1. Video upload via multipart form data
2. File stored to object storage (Google Cloud Storage via Replit sidecar)
3. Video status updated to "processing"
4. FFmpeg extracts frames at 1 FPS intervals
5. Python YOLO detection script (`yolo_detect.py`) analyzes each frame
6. Detection results aggregated into events based on thresholds (e.g., multiple people detected)
7. Events stored in database with frame references
8. Video status updated to "completed" or "failed"

**Processing Flow (RTSP Stream)**:
1. User provides RTSP URL with start and end date/time
2. Server validates inputs (start < end, max 2 hours duration)
3. FFmpeg downloads stream segment using RTSP protocol with TCP transport
4. Downloaded MP4 file stored to object storage
5. Follows same processing pipeline as file upload (frames → YOLO → events → report)

**Object Detection**: Currently using mock YOLO implementation for demonstration. Production deployment would integrate:
- Real YOLO model (Ultralytics YOLO or TensorFlow)
- Object classes: person, car, bag, bicycle, motorcycle, truck
- Confidence scoring and bounding box coordinates

**Event Analysis Logic**:
- Aggregates detections into meaningful security events
- Applies business rules (e.g., ≥3 people = multiple_people event)
- Calculates average confidence scores
- Generates human-readable descriptions with timestamps

### External Dependencies

**Google Cloud Storage**: Video and frame storage via `@google-cloud/storage` SDK.
- Authentication through Replit sidecar service using external account credentials
- Endpoint: `http://127.0.0.1:1106` for token and credential retrieval
- Private object storage configured via `PRIVATE_OBJECT_DIR` environment variable

**Google Gemini AI**: Report generation using `@google/genai` SDK.
- Model: `gemini-2.0-flash-exp` for natural language generation
- Processes event data to create comprehensive security reports
- Generates summaries, key findings (3-5 items), and recommendations
- JSON response parsing with error handling
- Graceful quota handling: Falls back to manual analysis with specific messaging when API quota is exceeded
- User-friendly error messages distinguish quota errors from general API failures

**FFmpeg**: Video frame extraction and RTSP stream download.
- Spawned as child process via Node.js `child_process`
- Downloads RTSP streams with Hikvision-compatible VLC settings:
  - `-user_agent LibVLC/3.0.20` - Spoofs VLC user-agent for Hikvision playback compatibility
  - `-rtsp_transport tcp` + `-rtsp_flags prefer_tcp` - Forces TCP interleaving (required for Hikvision)
  - `-timeout 60000000` - 60-second timeout for stream initialization (Hikvision needs ~30s to start playback)
  - `-use_wallclock_as_timestamps 1` - Accurate timestamp positioning for time-based playback
  - Audio conversion: pcm_mulaw → AAC for MP4 container compatibility
- Extracts frames at specified intervals (1 FPS default)
- Temporary file storage in OS temp directory with automatic cleanup
- Handles date/time range parameters for camera playback (ISO 8601 format)
- Error parsing for user-friendly messages (timeout, auth failure, invalid URL, codec issues)

**Python Runtime**: YOLO object detection script execution.
- Executed via `child_process.spawn` for each frame
- JSON-based communication for detection results
- Error handling for script failures

**Database Connection**: Neon PostgreSQL serverless.
- WebSocket-based connection pooling
- Connection string from `DATABASE_URL` environment variable
- Required for application startup (throws error if missing)

**Environment Variables Required**:
- `DATABASE_URL` - PostgreSQL connection string
- `GEMINI_API_KEY` - Google Gemini API authentication
- `PRIVATE_OBJECT_DIR` - Object storage directory path
- `NODE_ENV` - Environment mode (development/production)