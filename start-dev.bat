@echo off
echo Starting AI Surveillance System...
echo.

set NODE_ENV=development
npx tsx server/index-dev.ts
