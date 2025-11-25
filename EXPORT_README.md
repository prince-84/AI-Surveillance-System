# AI Surveillance System - Export Package

## 📦 Package Contents

This export contains:
- ✅ Complete source code
- ✅ Database backup (PostgreSQL)
- ✅ All configurations

## 🔧 System Requirements

- Node.js 18+
- PostgreSQL 14+
- Python 3.9+ (for SmolVLM analysis)
- FFmpeg (for video processing)

## 📥 Installation Steps

### 1. Extract Project Files
```bash
unzip surveillance-system.zip
cd surveillance-system
```

### 2. Install Dependencies
```bash
# Node.js packages
npm install

# Python packages
pip install pillow opencv-python-headless numpy onnxruntime
```

### 3. Setup PostgreSQL Database

Create a new PostgreSQL database:
```bash
createdb surveillance_db
```

Restore the database backup:
```bash
psql surveillance_db < surveillance_db_backup.sql
```

### 4. Configure Environment Variables

Create `.env` file:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/surveillance_db
NODE_ENV=production
SESSION_SECRET=your-secret-key-here
PRIVATE_OBJECT_DIR=/path/to/storage
```

### 5. Setup Object Storage

The system uses file-based object storage. Create storage directory:
```bash
mkdir -p /path/to/storage/videos
mkdir -p /path/to/storage/events
```

### 6. Run Database Migrations
```bash
npm run db:push
```

### 7. Start Application
```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## 🎥 Camera Configuration

1. Navigate to `/cameras` page
2. Add your RTSP camera:
   - Name: Camera name
   - RTSP URL: `rtsp://username:password@ip:port/path`
   - Recording Interval: 180 seconds (3 minutes)
   - Active: Enable

## 📊 Database Schema

The system includes these tables:
- **camera_config** - Camera settings
- **videos** - Recorded video metadata
- **events** - Detected events with SmolVLM analysis
- **reports** - AI-generated incident reports

## 🔒 Security Notes

⚠️ **Important:**
- Change `SESSION_SECRET` before production use
- Secure your RTSP camera credentials
- Use HTTPS in production
- Restrict database access

## 🚀 Features

- ✅ Automatic RTSP recording (configurable intervals)
- ✅ SmolVLM vision-language analysis (FREE, local inference)
- ✅ Event detection (people, vehicles, suspicious activity)
- ✅ AI incident reports
- ✅ Date-organized storage
- ✅ Multi-camera support

## 📝 Technology Stack

- **Backend:** Node.js, Express, TypeScript
- **Frontend:** React, Vite, TailwindCSS
- **Database:** PostgreSQL with Drizzle ORM
- **AI Analysis:** SmolVLM-256M-Instruct (local Python)
- **Video Processing:** FFmpeg

## 🐛 Troubleshooting

### Database connection errors:
```bash
# Check PostgreSQL is running
pg_isready

# Verify connection string
echo $DATABASE_URL
```

### RTSP download fails:
- Verify camera IP/credentials
- Test RTSP URL in VLC player
- Check firewall settings

### SmolVLM analysis errors:
```bash
# Install Python dependencies
pip install pillow opencv-python-headless numpy onnxruntime

# Verify Python version
python --version  # Should be 3.9+
```

## 📞 Support

For issues or questions:
- Check logs in console
- Verify all dependencies installed
- Ensure PostgreSQL is running
- Test camera RTSP URL separately

---

**Developed with ❤️ using Replit**
