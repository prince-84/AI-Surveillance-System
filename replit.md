# AI Surveillance System

## Overview

This is an AI-powered automated video surveillance analysis system that continuously records from RTSP cameras (Hikvision compatible) at configurable intervals, downloads segments to date-organized storage, analyzes with YOLO object detection and Gemini AI, and provides comprehensive incident reports. The system manages multiple cameras via database configuration, eliminates manual upload entirely in favor of automatic periodic recording, and enables filtering by date-time ranges.

**Key Features:**
- Automatic RTSP camera recording at configurable intervals (60-7200 seconds)
- Multi-camera support with database-driven configuration
- Date-organized video storage (videos/YYYY-MM-DD/)
- Automatic object detection using OpenCV contour detection and image analysis
- Event timeline with detected activities and date range filtering
- AI-generated incident reports using Google Gemini with date range filtering
- Background scheduler for continuous surveillance recording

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
- Camera configuration (`/cameras`) - CRUD operations for RTSP cameras
- Video library (`/videos`) - Read-only view of automatic recordings
- Event timeline (`/events`) - Event listing with date range filtering
- Reports listing (`/reports`) - Incident reports with date range filtering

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
- **Camera Configuration:**
  - `GET /api/cameras` - List all cameras
  - `GET /api/cameras/:id` - Get single camera
  - `POST /api/cameras` - Create camera (Zod validated: name, rtspUrl, recordingInterval, isActive)
  - `PATCH /api/cameras/:id` - Update camera (Zod validated with Number.isFinite checks)
  - `DELETE /api/cameras/:id` - Delete camera
- **Videos:**
  - `GET /api/videos` - Retrieve all automatically recorded videos
  - `GET /api/videos/:id` - Retrieve single video details
- **Events:**
  - `GET /api/events` - Retrieve all events (supports ?videoId, ?startDate, ?endDate query params)
- **Reports:**
  - `GET /api/reports` - Retrieve all reports (supports ?startDate, ?endDate query params)
  - `GET /api/reports/video/:videoId` - Retrieve report for specific video
- **File Serving:**
  - `GET /api/files/*` - Serve files from object storage (snapshots, videos)

**Request Processing**:
- Zod schema validation for all camera configuration endpoints
- JSON body parsing for API requests
- Request/response logging with duration tracking
- Backend validation prevents malformed data from reaching scheduler/database

### Data Storage

**Database**: PostgreSQL accessed via Neon serverless driver with WebSocket connections for edge compatibility.

**ORM**: Drizzle ORM with type-safe schema definitions and migrations stored in `./migrations` directory.

**Schema Structure**:
- **Camera Config Table**: Stores RTSP camera configuration (name, rtspUrl, recordingInterval, isActive, timestamps)
- **Videos Table**: Stores video metadata (cameraId FK, filename, file path, size, duration, recordedAt, processing status, errorMessage, timestamps)
- **Events Table**: Records detected events with foreign key to videos (type, timestamp, confidence, frame data, detections as JSONB, thumbnailPath)
- **Reports Table**: AI-generated incident reports with foreign key to videos (summary, event count, key findings as JSONB array, recommendations)

**Enums**:
- `video_status`: uploading | processing | completed | failed
- `event_type`: person_entered | suspicious_movement | multiple_people | object_left_behind | vehicle_detected | unknown_object

**Data Access Layer**: Repository pattern implemented via `IStorage` interface with `DatabaseStorage` implementation for all CRUD operations.

### Automated Recording & Processing Pipeline

**Background Scheduler** (`server/scheduler.ts`):
- Manages automatic recording for all active cameras
- Creates video records in database before download begins
- Coordinates download → processing → cleanup flow
- Handles errors and sets appropriate status (failed/completed)
- Cleans up temporary files in finally block after processing

**Automatic Recording Flow**:
1. Scheduler creates video record with status='uploading', sets recordedAt timestamp
2. RTSP downloader downloads stream segment for configured interval duration
3. Downloaded video uploaded to object storage in date-organized path (videos/YYYY-MM-DD/)
4. Database updated with filename, filePath, fileSize metadata
5. Temp file returned to scheduler for processing (not deleted yet)
6. Scheduler sets status='processing'
7. Video processor extracts frames (0.33 FPS), runs SmolVLM vision-language analysis
8. Events created with snapshot frames uploaded to storage
9. SmolVLM generates comprehensive incident report from frame analyses
10. Video status set to 'completed' with processedAt timestamp
11. Scheduler cleans up temp directory in finally block
12. On any error: status set to 'failed' with errorMessage, cleanup still occurs

**SmolVLM Vision-Language Analysis** (`server/smolvlm_api.ts`):
- **Hugging Face Inference API** with SmolVLM-256M-Instruct model (FREE tier, 1000+ requests/day)
- Vision-language model provides rich natural language descriptions of surveillance footage
- Replaces both YOLO object detection and Gemini report generation with single unified solution
- API endpoint: `https://router.huggingface.co/models/HuggingFaceTB/SmolVLM-256M-Instruct` (new router endpoint)
- Authentication via `HUGGINGFACE_API_KEY` environment variable
- Batch processing with rate limiting (500ms delay between requests to avoid quota limits)
- Each frame analyzed with surveillance-specific prompt:
  - People counting, activities, clothing descriptions
  - Vehicle detection with types, colors, positions
  - Notable objects and unattended items
  - Suspicious or unusual behavior patterns
- Response format: Natural language analysis + structured confidence score + concise description
- Fallback handling: Gracefully handles API errors, model loading delays, and quota limits
- Cost: **FREE** (no API costs, no local dependencies)

**Event Analysis Logic**:
- SmolVLM natural language output parsed to determine event types
- Keyword-based classification: person/people → person_entered/multiple_people
- Vehicle detection from analysis mentions of car/vehicle/motorcycle
- Suspicious activity flagged from analysis keywords (suspicious, unusual)
- Unattended objects detected via bag/package/unattended mentions
- Confidence scores normalized to percentage (0-100)
- Rich JSONB detections field stores full SmolVLM analysis text
- No annotation needed - SmolVLM provides descriptive analysis instead of bounding boxes

**Camera Configuration**:
- Database-driven camera management with CRUD operations
- Each camera has: name, RTSP URL, recording interval (60-7200s), active status
- Backend validation ensures valid RTSP URLs and finite recording intervals
- Scheduler automatically starts/stops recording based on isActive flag
- Multiple cameras supported with independent scheduling

### External Dependencies

**Google Cloud Storage**: Video and frame storage via `@google-cloud/storage` SDK.
- Authentication through Replit sidecar service using external account credentials
- Endpoint: `http://127.0.0.1:1106` for token and credential retrieval
- Private object storage configured via `PRIVATE_OBJECT_DIR` environment variable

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

**Database Connection**: Neon PostgreSQL serverless.
- WebSocket-based connection pooling
- Connection string from `DATABASE_URL` environment variable
- Required for application startup (throws error if missing)

**Environment Variables Required**:
- `DATABASE_URL` - PostgreSQL connection string
- `HUGGINGFACE_API_KEY` - Hugging Face Inference API authentication (FREE tier)
- `PRIVATE_OBJECT_DIR` - Object storage directory path
- `NODE_ENV` - Environment mode (development/production)