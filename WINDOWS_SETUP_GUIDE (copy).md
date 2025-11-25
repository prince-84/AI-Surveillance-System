# AI Surveillance System - Windows 10 Setup Guide

## Prerequisites (Pehle Ye Install Karo)

### 1. Node.js Install Karo

1. **Download:** https://nodejs.org/ (LTS version - v18 ya v20)
2. **Installer run karo** → Next, Next, Install
3. **Verify karo** (Command Prompt open karo):
```cmd
node --version
npm --version
```

---

### 2. PostgreSQL Install Karo

1. **Download:** https://www.postgresql.org/download/windows/
2. **Installer run karo:**
   - Installation Directory: Default rakho
   - Components: Sab check rakho
   - Data Directory: Default
   - **Password: Yaad rakho! (jaise `postgres123`)**
   - Port: `5432` (default)
   - Locale: Default
3. **Install complete hone do**

4. **Verify karo** (Command Prompt):
```cmd
psql --version
```

**Agar "psql not found" aaye:**
- Windows Search → "Environment Variables"
- System Variables → Path → Edit
- Add: `C:\Program Files\PostgreSQL\14\bin`
- OK, OK, Close
- **Command Prompt restart karo**

---

### 3. Python Install Karo

1. **Download:** https://www.python.org/downloads/
2. **Installer run karo:**
   - **CHECK KARO:** "Add Python to PATH" ✅
   - Install Now click karo
3. **Verify karo:**
```cmd
python --version
pip --version
```

---

### 4. FFmpeg Install Karo

1. **Download:** https://www.gyan.dev/ffmpeg/builds/
   - `ffmpeg-release-essentials.zip` download karo

2. **Extract karo:** `C:\ffmpeg`

3. **PATH mein add karo:**
   - Windows Search → "Environment Variables"
   - System Variables → Path → Edit → New
   - Add: `C:\ffmpeg\bin`
   - OK, OK, Close

4. **Verify karo** (NEW Command Prompt):
```cmd
ffmpeg -version
```

---

## Project Setup

### Step 1: Project Extract Karo

1. Downloaded ZIP file pe **Right-click** → **Extract All**
2. Location choose karo (jaise `C:\Projects\surveillance-system`)
3. **Extract** click karo

### Step 2: Command Prompt Open Karo

```cmd
cd C:\Projects\surveillance-system
```

### Step 3: Node.js Dependencies Install Karo

```cmd
npm install
```
**(Ye 2-3 minute lagega)**

### Step 4: Python Dependencies Install Karo

```cmd
pip install pillow opencv-python-headless numpy onnxruntime
```

---

## Database Setup

### Step 1: PostgreSQL Shell Open Karo

```cmd
psql -U postgres
```
**Password enter karo** (jo installation mein diya tha)

### Step 2: Database Create Karo

```sql
CREATE DATABASE surveillance_db;
\q
```

### Step 3: Backup Restore Karo

```cmd
cd C:\Projects\surveillance-system
psql -U postgres -d surveillance_db -f surveillance_db_backup.sql
```
**Password enter karo**

### Step 4: Verify Karo

```cmd
psql -U postgres -d surveillance_db
```

```sql
\dt
```

**Ye tables dikhne chahiye:**
```
 Schema |     Name      | Type  
--------+---------------+-------
 public | camera_config | table 
 public | events        | table 
 public | reports       | table 
 public | videos        | table 
```

```sql
\q
```

---

## Environment Variables Setup

### Step 1: .env File Create Karo

Project folder mein Notepad se `.env` file create karo:

```cmd
cd C:\Projects\surveillance-system
notepad .env
```

### Step 2: Ye Content Paste Karo:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/surveillance_db
SESSION_SECRET=my-super-secret-key-12345
NODE_ENV=development
PRIVATE_OBJECT_DIR=./storage/.private
PUBLIC_OBJECT_SEARCH_PATHS=./storage/public
```

**`YOUR_PASSWORD` change karo** apne PostgreSQL password se!

**Save karo (Ctrl+S)** aur close karo.

---

## Storage Folders Create Karo

```cmd
cd C:\Projects\surveillance-system
mkdir storage
mkdir storage\.private
mkdir storage\.private\videos
mkdir storage\.private\events
mkdir storage\public
```

---

## Application Start Karo

```cmd
cd C:\Projects\surveillance-system
npm run dev
```

**Ye dikhega:**
```
[express] serving on port 5000
[Scheduler] Starting automatic recording system
```

---

## Browser Mein Open Karo

```
http://localhost:5000
```

---

## Camera Add Karo

1. **Cameras** page pe jao (sidebar mein)
2. **Add Camera** button click karo
3. Details enter karo:
   - **Name:** `Parking Camera`
   - **RTSP URL:** `rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101`
   - **Recording Interval:** `180`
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

---

## Troubleshooting

### "psql not found"
```cmd
# PATH add karo:
# C:\Program Files\PostgreSQL\14\bin
# Phir Command Prompt restart karo
```

### "ECONNREFUSED" Database Error
```cmd
# PostgreSQL service start karo:
net start postgresql-x64-14
```

### "Python not found"
```cmd
# Reinstall Python with "Add to PATH" checked
# Ya manually PATH add karo:
# C:\Users\YourName\AppData\Local\Programs\Python\Python311
```

### "FFmpeg not found"
```cmd
# PATH verify karo:
echo %PATH%
# C:\ffmpeg\bin hona chahiye
```

### Port 5000 Already in Use
```cmd
# Process find karo
netstat -ano | findstr :5000

# Kill karo (PID number use karo)
taskkill /PID 12345 /F
```

### "Module not found" Python Error
```cmd
pip install --upgrade pillow opencv-python-headless numpy onnxruntime
```

---

## Quick Commands Summary

```cmd
:: 1. Project folder mein jao
cd C:\Projects\surveillance-system

:: 2. Dependencies install
npm install
pip install pillow opencv-python-headless numpy onnxruntime

:: 3. Database setup
psql -U postgres -c "CREATE DATABASE surveillance_db;"
psql -U postgres -d surveillance_db -f surveillance_db_backup.sql

:: 4. Start application
npm run dev

:: 5. Browser open
start http://localhost:5000
```

---

## System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| OS | Windows 10 | Windows 10/11 |
| CPU | 2 cores | 4+ cores |
| RAM | 4 GB | 8+ GB |
| Storage | 20 GB | 100+ GB |
| Network | Required | Gigabit LAN |

---

## Files in This Package

| File | Description |
|------|-------------|
| `surveillance_db_backup.sql` | Database backup with all data |
| `WINDOWS_SETUP_GUIDE.md` | This setup guide |
| `LOCAL_SETUP_GUIDE.md` | General setup guide |
| `EXPORT_README.md` | Quick reference |

---

## Support

Agar koi issue aaye:
1. Console logs check karo
2. Database connection verify karo
3. FFmpeg/Python installation verify karo
4. Camera RTSP URL VLC mein test karo

---

**Happy Surveillance!**
