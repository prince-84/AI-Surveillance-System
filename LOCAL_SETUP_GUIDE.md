# AI Surveillance System - Complete Local Setup Guide

## Prerequisites (Pehle Ye Install Karo)

### 1. Node.js (v18+)

**Windows:**
```bash
# Download from: https://nodejs.org/
# Ya winget se:
winget install OpenJS.NodeJS.LTS
```

**Mac:**
```bash
brew install node
```

**Linux:**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Verify:**
```bash
node --version  # v18.x.x ya zyada
npm --version   # 9.x.x ya zyada
```

---

### 2. PostgreSQL (v14+)

**Windows:**
```bash
# Download installer: https://www.postgresql.org/download/windows/
# Installation ke dauran password yaad rakho!

# Ya winget se:
winget install PostgreSQL.PostgreSQL
```

**Mac:**
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Linux:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

**Verify:**
```bash
psql --version  # psql (PostgreSQL) 14.x
```

---

### 3. Python (v3.9+)

**Windows:**
```bash
# Download: https://www.python.org/downloads/
# Installation mein "Add Python to PATH" checkbox check karo!

# Ya winget se:
winget install Python.Python.3.11
```

**Mac:**
```bash
brew install python@3.11
```

**Linux:**
```bash
sudo apt install python3 python3-pip
```

**Verify:**
```bash
python --version   # Python 3.9+ (Windows)
python3 --version  # Python 3.9+ (Mac/Linux)
```

---

### 4. FFmpeg (Video Processing)

**Windows:**
```bash
# Download: https://ffmpeg.org/download.html
# Extract karo aur PATH mein add karo

# Ya winget se:
winget install FFmpeg
```

**Mac:**
```bash
brew install ffmpeg
```

**Linux:**
```bash
sudo apt install ffmpeg
```

**Verify:**
```bash
ffmpeg -version
```

---

## Step-by-Step Setup

### Step 1: Project Extract Karo

```bash
# Downloaded ZIP extract karo
unzip surveillance-system.zip
cd surveillance-system
```

---

### Step 2: Node.js Dependencies Install Karo

```bash
npm install
```

---

### Step 3: Python Dependencies Install Karo

**Windows:**
```bash
pip install pillow opencv-python-headless numpy onnxruntime
```

**Mac/Linux:**
```bash
pip3 install pillow opencv-python-headless numpy onnxruntime
```

---

### Step 4: PostgreSQL Database Setup

#### 4.1 PostgreSQL User Setup (First Time Only)

**Windows (Command Prompt as Admin):**
```bash
# pgAdmin use karo ya:
psql -U postgres
# Password enter karo jo installation mein diya tha
```

**Mac:**
```bash
# Default user create karo agar nahi hai
createuser -s postgres

# PostgreSQL shell open karo
psql postgres
```

**Linux:**
```bash
# PostgreSQL user switch karo
sudo -u postgres psql
```

#### 4.2 Database Create Karo

```sql
-- PostgreSQL shell mein:
CREATE DATABASE surveillance_db;
CREATE USER surveillance_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE surveillance_db TO surveillance_user;
\q
```

#### 4.3 Backup Restore Karo

**Windows:**
```bash
psql -U postgres -d surveillance_db -f surveillance_db_backup.sql
```

**Mac/Linux:**
```bash
psql -U postgres -d surveillance_db < surveillance_db_backup.sql
```

#### 4.4 Verify Database

```bash
psql -U postgres -d surveillance_db

# Tables check karo
\dt

# Should show:
#  camera_config
#  events
#  reports
#  videos

# Exit
\q
```

---

### Step 5: Environment Variables Setup

Project root mein `.env` file create karo:

```bash
# Windows (notepad)
notepad .env

# Mac/Linux
nano .env
```

**.env file content:**
```env
# Database Connection
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/surveillance_db

# Session Secret (random string)
SESSION_SECRET=your-super-secret-key-change-this-in-production

# Node Environment
NODE_ENV=development

# Object Storage (Local Directory)
PRIVATE_OBJECT_DIR=./storage/.private
PUBLIC_OBJECT_SEARCH_PATHS=./storage/public
```

---

### Step 6: Storage Directories Create Karo

**Windows:**
```bash
mkdir storage
mkdir storage\.private
mkdir storage\.private\videos
mkdir storage\.private\events
mkdir storage\public
```

**Mac/Linux:**
```bash
mkdir -p storage/.private/videos
mkdir -p storage/.private/events
mkdir -p storage/public
```

---

### Step 7: Database Schema Sync Karo

```bash
npm run db:push
```

---

### Step 8: Application Start Karo

**Development Mode:**
```bash
npm run dev
```

**Production Mode:**
```bash
npm run build
npm start
```

---

### Step 9: Browser Mein Open Karo

```
http://localhost:5000
```

---

## Camera Configuration

1. **Cameras page** pe jao: `http://localhost:5000/cameras`

2. **Add Camera** button click karo

3. Details enter karo:
   - **Name:** Parking Area (ya koi bhi naam)
   - **RTSP URL:** `rtsp://username:password@camera-ip:554/path`
   - **Recording Interval:** 180 (3 minutes)
   - **Active:** Enable

4. **Save** karo

---

## RTSP URL Examples

**Hikvision:**
```
rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101
rtsp://admin:password@192.168.1.100:554/Streaming/tracks/101
```

**Dahua:**
```
rtsp://admin:password@192.168.1.100:554/cam/realmonitor?channel=1&subtype=0
```

**Generic IP Camera:**
```
rtsp://admin:password@192.168.1.100:554/stream1
```

**Testing (Without Real Camera):**
```
# Public test streams:
rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4
```

---

## Troubleshooting

### Issue: "ECONNREFUSED" Database Error

```bash
# PostgreSQL running check karo
# Windows:
net start postgresql-x64-14

# Mac:
brew services start postgresql@14

# Linux:
sudo systemctl start postgresql
```

### Issue: "relation does not exist"

```bash
# Schema sync karo
npm run db:push --force
```

### Issue: "FFmpeg not found"

```bash
# FFmpeg install verify karo
ffmpeg -version

# PATH mein add karo agar nahi hai
```

### Issue: "Python module not found"

```bash
# Reinstall Python packages
pip install --upgrade pillow opencv-python-headless numpy onnxruntime

# Ya pip3 use karo
pip3 install --upgrade pillow opencv-python-headless numpy onnxruntime
```

### Issue: "RTSP connection timeout"

- Camera IP ping karo: `ping 192.168.1.100`
- RTSP URL VLC mein test karo
- Firewall check karo
- Camera credentials verify karo

### Issue: Port 5000 Already in Use

```bash
# .env mein port change karo
PORT=3000

# Ya process kill karo
# Windows:
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Mac/Linux:
lsof -i :5000
kill -9 <PID>
```

---

## Directory Structure

```
surveillance-system/
├── client/                 # Frontend (React)
│   ├── src/
│   │   ├── components/    # UI Components
│   │   ├── pages/         # Page Components
│   │   ├── hooks/         # Custom Hooks
│   │   └── lib/           # Utilities
│   └── index.html
├── server/                 # Backend (Express)
│   ├── routes.ts          # API Routes
│   ├── storage.ts         # Database Layer
│   ├── scheduler.ts       # Recording Scheduler
│   ├── rtspDownloader.ts  # RTSP Handler
│   ├── videoProcessor.ts  # Frame Extraction
│   ├── smolvlm_api.ts     # SmolVLM Integration
│   └── smolvlm_local.py   # Python Analysis
├── shared/                 # Shared Code
│   └── schema.ts          # Database Schema
├── storage/               # Local File Storage
│   ├── .private/
│   │   ├── videos/       # Recorded Videos
│   │   └── events/       # Event Snapshots
│   └── public/
├── .env                   # Environment Variables
├── package.json
├── surveillance_db_backup.sql
└── drizzle.config.ts
```

---

## System Requirements (Minimum)

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| CPU | 2 cores | 4+ cores |
| RAM | 4 GB | 8+ GB |
| Storage | 20 GB | 100+ GB |
| OS | Windows 10/Mac/Linux | Any |

---

## Quick Start Commands Summary

```bash
# 1. Dependencies install
npm install
pip install pillow opencv-python-headless numpy onnxruntime

# 2. Database setup
createdb surveillance_db
psql -d surveillance_db < surveillance_db_backup.sql

# 3. Environment setup
# Create .env file with DATABASE_URL

# 4. Start application
npm run dev

# 5. Open browser
# http://localhost:5000
```

---

## Support

Agar koi issue aaye:
1. Console logs check karo
2. Database connection verify karo
3. FFmpeg/Python installation verify karo
4. Camera RTSP URL test karo (VLC mein)

---

**Happy Surveillance! 🎥**
