# AI Surveillance System - Windows 11 Complete Setup Guide

## PART 1: Prerequisites Install Karo

### 1.1 Node.js (v18+) Install Karo

1. **Download:** https://nodejs.org/ (LTS version download karo)
2. **Installer run karo** → Next → Next → Install
3. **Verify karo** (PowerShell ya Command Prompt):
```powershell
node --version
npm --version
```
Expected output: `v18.x.x` ya `v20.x.x`

---

### 1.2 PostgreSQL (v16) Install Karo

1. **Download:** https://www.postgresql.org/download/windows/
2. Click **"Download the installer"**
3. **Latest version (16.x)** download karo
4. **Installer run karo:**
   - Installation Directory: `C:\Program Files\PostgreSQL\16` (default)
   - Components: **Sab check rakho**
   - Data Directory: Default
   - **Password set karo** (yaad rakho! e.g., `postgres123`)
   - Port: `5432` (default)
   - Locale: Default
5. **Finish** click karo

6. **PATH mein add karo:**
   - Windows Search → `environment variables`
   - **"Edit the system environment variables"** click karo
   - **"Environment Variables"** button click karo
   - **System variables** → **Path** → **Edit**
   - **New** → Add: `C:\Program Files\PostgreSQL\16\bin`
   - **OK** → **OK** → **OK**

7. **PowerShell restart karo** aur verify karo:
```powershell
psql --version
```
Expected: `psql (PostgreSQL) 16.x`

---

### 1.3 Python (v3.11+) Install Karo

1. **Download:** https://www.python.org/downloads/
2. **IMPORTANT:** Installation mein **"Add Python to PATH"** checkbox **check karo**
3. **"Install Now"** click karo
4. **Verify karo:**
```powershell
python --version
pip --version
```
Expected: `Python 3.11.x` ya higher

---

### 1.4 FFmpeg Install Karo

1. **Download:** https://www.gyan.dev/ffmpeg/builds/
2. **"ffmpeg-release-essentials.zip"** download karo
3. **Extract karo:** `C:\ffmpeg` mein
4. **PATH mein add karo:**
   - Windows Search → `environment variables`
   - **System variables** → **Path** → **Edit**
   - **New** → Add: `C:\ffmpeg\bin`
   - **OK** → **OK** → **OK**
5. **PowerShell restart karo** aur verify karo:
```powershell
ffmpeg -version
```

---

## PART 2: Project Setup

### 2.1 Project Extract Karo

1. Downloaded ZIP file pe **Right-click** → **Extract All**
2. Location: `C:\projects\surveillance-system`
3. **Extract** click karo

### 2.2 PowerShell Open Karo (Admin)

```powershell
cd C:\projects\surveillance-system
```

### 2.3 Node.js Dependencies Install Karo

```powershell
npm install
```

### 2.4 Additional Packages Install Karo

```powershell
npm install dotenv cross-env
```

### 2.5 Python Dependencies Install Karo

```powershell
pip install pillow opencv-python-headless numpy onnxruntime
```

---

## PART 3: Package.json Update Karo

### 3.1 package.json Open Karo

```powershell
notepad package.json
```

### 3.2 "scripts" Section Dhundo aur Update Karo

**FIND THIS (around line 6-12):**
```json
"scripts": {
    "dev": "NODE_ENV=development tsx server/index-dev.ts",
    "build": "vite build && esbuild server/index-prod.ts --platform=node --packages=external --bundle --format=esm --outfile=dist/index.js",
    "start": "NODE_ENV=production node dist/index.js",
    "check": "tsc",
    "db:push": "drizzle-kit push"
},
```

**REPLACE WITH:**
```json
"scripts": {
    "dev": "cross-env NODE_ENV=development tsx server/index-dev.ts",
    "build": "vite build && esbuild server/index-prod.ts --platform=node --packages=external --bundle --format=esm --outfile=dist/index.js",
    "start": "cross-env NODE_ENV=production node dist/index.js",
    "check": "tsc",
    "db:push": "drizzle-kit push"
},
```

### 3.3 Save Karo (Ctrl+S) aur Close Karo

---

## PART 4: Server Files Update Karo

### 4.1 server/index-dev.ts Update Karo

```powershell
notepad server\index-dev.ts
```

**File ke BILKUL TOP pe ye line add karo (line 1):**
```typescript
import 'dotenv/config';
```

**Complete file aisa dikhega:**
```typescript
import 'dotenv/config';
import fs from "node:fs";
import path from "node:path";
// ... rest of the file
```

**Save karo (Ctrl+S)**

---

### 4.2 server/index-prod.ts Update Karo

```powershell
notepad server\index-prod.ts
```

**File ke BILKUL TOP pe ye line add karo (line 1):**
```typescript
import 'dotenv/config';
```

**Save karo (Ctrl+S)**

---

### 4.3 server/app.ts Update Karo

```powershell
notepad server\app.ts
```

**FIND THIS (around line 88-97):**
```typescript
const port = parseInt(process.env.PORT || '5000', 10);
server.listen({
  port,
  host: "0.0.0.0",
  reusePort: true,
}, async () => {
```

**REPLACE WITH:**
```typescript
const port = parseInt(process.env.PORT || '5000', 10);
const host = process.platform === 'win32' ? 'localhost' : '0.0.0.0';
server.listen({
  port,
  host,
}, async () => {
```

**Save karo (Ctrl+S)**

---

## PART 5: Database Setup

### 5.1 PostgreSQL Service Start Karo

```powershell
net start postgresql-x64-16
```

### 5.2 Database Create Karo

```powershell
psql -U postgres
```
Password enter karo (jo installation mein diya tha)

```sql
CREATE DATABASE surveillance_db;
\q
```

### 5.3 Backup Restore Karo

```powershell
cd C:\projects\surveillance-system
psql -U postgres -d surveillance_db -f surveillance_db_backup.sql
```
Password enter karo

### 5.4 Verify Karo

```powershell
psql -U postgres -d surveillance_db -c "\dt"
```

**Ye tables dikhne chahiye:**
```
 Schema |     Name      | Type  |  Owner
--------+---------------+-------+----------
 public | camera_config | table | postgres
 public | events        | table | postgres
 public | reports       | table | postgres
 public | session       | table | postgres
 public | videos        | table | postgres
```

---

## PART 6: Environment Variables Setup

### 6.1 .env File Create Karo

```powershell
cd C:\projects\surveillance-system
notepad .env
```

### 6.2 Ye Content Paste Karo:

```env
# Database Connection
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/surveillance_db

# Session Secret
SESSION_SECRET=my-super-secret-key-change-in-production-12345

# Environment
NODE_ENV=development

# Storage Paths
PRIVATE_OBJECT_DIR=./storage/.private
PUBLIC_OBJECT_SEARCH_PATHS=./storage/public
```

**IMPORTANT:** `YOUR_PASSWORD` ko apne PostgreSQL password se replace karo!

**Example:** Agar password `postgres123` hai:
```env
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/surveillance_db
```

### 6.3 Save Karo (Ctrl+S)

---

## PART 7: Storage Folders Create Karo

```powershell
cd C:\projects\surveillance-system
mkdir storage
mkdir storage\.private
mkdir storage\.private\videos
mkdir storage\.private\events
mkdir storage\public
```

---

## PART 8: Application Start Karo

### 8.1 Development Mode Start Karo

```powershell
cd C:\projects\surveillance-system
npm run dev
```

### 8.2 Success Message

Ye dikhega:
```
[express] serving on port 5000
[Scheduler] Starting automatic recording system
[Scheduler] Found X active camera(s)
```

### 8.3 Browser Open Karo

```
http://localhost:5000
```

---

## PART 9: Camera Configuration

1. **Cameras** page pe jao (sidebar mein click karo)
2. **"Add Camera"** button click karo
3. Details enter karo:
   - **Name:** `Parking Camera` (ya koi bhi naam)
   - **RTSP URL:** `rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101`
   - **Recording Interval:** `180` (3 minutes)
   - **Active:** Toggle ON karo
4. **Save** click karo

### RTSP URL Examples

**Hikvision:**
```
rtsp://admin:password@IP:554/Streaming/Channels/101
rtsp://admin:password@IP:554/Streaming/tracks/101
rtsp://admin:password@IP:554/Streaming/tracks/2401
```

**Dahua:**
```
rtsp://admin:password@IP:554/cam/realmonitor?channel=1&subtype=0
```

**Generic:**
```
rtsp://admin:password@IP:554/stream1
rtsp://admin:password@IP:554/live/ch00_0
```

---

## PART 10: Troubleshooting

### Error: "psql not found"
```powershell
# PATH add karo:
# C:\Program Files\PostgreSQL\16\bin
# PowerShell restart karo
```

### Error: "ECONNREFUSED" Database
```powershell
# PostgreSQL start karo:
net start postgresql-x64-16
```

### Error: "Python not found"
```powershell
# Python PATH check karo:
where python

# Agar nahi mila, reinstall karo with "Add to PATH" checked
```

### Error: "FFmpeg not found"
```powershell
# PATH check karo:
where ffmpeg

# Agar nahi mila, PATH mein C:\ffmpeg\bin add karo
```

### Error: "Port 5000 in use"
```powershell
# Process find karo:
netstat -ano | findstr :5000

# Kill karo:
taskkill /PID <PID_NUMBER> /F
```

### Error: "DATABASE_URL not set"
```powershell
# .env file check karo
# Make sure dotenv import hai server files mein
```

### Error: Module not found
```powershell
npm install
pip install pillow opencv-python-headless numpy onnxruntime
```

---

## Quick Commands Summary

```powershell
# 1. Project folder
cd C:\projects\surveillance-system

# 2. Dependencies
npm install
npm install dotenv cross-env
pip install pillow opencv-python-headless numpy onnxruntime

# 3. Database
psql -U postgres -c "CREATE DATABASE surveillance_db;"
psql -U postgres -d surveillance_db -f surveillance_db_backup.sql

# 4. Start
npm run dev

# 5. Browser
start http://localhost:5000
```

---

## Files Changed for Windows Compatibility

| File | Change |
|------|--------|
| `package.json` | Added `cross-env` to scripts |
| `server/index-dev.ts` | Added `import 'dotenv/config'` at top |
| `server/index-prod.ts` | Added `import 'dotenv/config'` at top |
| `server/app.ts` | Changed host to `localhost` for Windows |
| `.env` | Created with database connection |

---

## System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| OS | Windows 10 | Windows 11 |
| CPU | 4 cores | 8+ cores |
| RAM | 8 GB | 16+ GB |
| Storage | 50 GB | 200+ GB |
| Network | Required | Gigabit |

---

## Application Features

- Automatic RTSP camera recording (configurable intervals)
- SmolVLM AI-powered video analysis (FREE, local)
- Event detection (people, vehicles, suspicious activity)
- AI incident reports generation
- Date-organized video storage
- Multi-camera support
- Real-time monitoring dashboard

---

**Setup Complete! Enjoy your AI Surveillance System!**
