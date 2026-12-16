@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ============================================================
echo   HostelLens - Dual-DB Demo Launcher (MySQL + MongoDB)
echo ============================================================
echo.

if not exist ".env.local" (
    echo [ERROR] .env.local not found in %cd%
    echo Copy .env.example to .env.local and fill in your database credentials.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/4] Installing npm dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
) else (
    echo [1/4] Dependencies already installed.
)

echo [2/4] Ensuring MySQL service is running...
net start MySQL80 >nul 2>&1

echo [3/4] Running MySQL and MongoDB migrations...
call npm run db:migrate
if errorlevel 1 (
    echo [ERROR] Database migration failed. Check MYSQL_PASSWORD and MONGODB_URI in .env.local.
    pause
    exit /b 1
)

echo [4/4] Seeding floors, rooms, demo accounts, and demo reviews...
call npm run db:seed
if errorlevel 1 (
    echo [ERROR] Database seeding failed.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   Demo Credentials ^& URLs
echo ============================================================
echo   Student App : http://localhost:3000
echo   Admin Panel : http://localhost:3000/admin
echo   Health API  : http://localhost:3000/api/health
echo.
echo   Demo Students (Password = same as USN):
echo     - 1SI24AD016 / 1SI24AD016  (Authorized: F1-101, F2-205)
echo     - 1SI24AD023 / 1SI24AD023  (Authorized: F1-112, F3-308)
echo     - 1SI24AD064 / 1SI24AD064  (Authorized: F1-102, F2-210)
echo.
echo   Demo Admin:
echo     - ADMIN001   / ADMIN001
echo.
echo   Room Verification Passwords (pattern: HL-^<ROOM_CODE^>):
echo     - F1-101 : HL-F1-101  ^|  F2-205 : HL-F2-205
echo     - F1-112 : HL-F1-112  ^|  F3-308 : HL-F3-308
echo     - F1-102 : HL-F1-102  ^|  F2-210 : HL-F2-210
echo ============================================================
echo.

if /i "%~1"=="--check" (
    echo [CHECK] Pre-flight steps completed successfully.
    exit /b 0
)

echo Starting HostelLens dev server and opening browser...
echo Press Ctrl+C in this window to stop the server.
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000 & start http://localhost:3000/api/health"
call npm run dev
if errorlevel 1 (
    echo [ERROR] Next.js dev server exited with an error.
    pause
    exit /b 1
)

endlocal
