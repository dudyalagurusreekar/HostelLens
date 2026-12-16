# HostelLens

Interactive dual-database hostel room discovery and verified student review platform built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **MySQL 8.0 (`mysql2`)**, and **MongoDB Atlas (`mongoose`)**.

## Features

- **Interactive Courtyard SVG Floor Plan**: 3 floors, 72 configurable positions per floor (70 bedrooms + NE/SE corner bathrooms), zoom controls, room number search, sharing capacity badges (`1S`/`2S`/`3S`), and rating-based color coding.
- **Dual-Database Architecture**:
  - **MySQL (`HostelLensDB`)**: `students`, `floors`, `rooms`, `room_authorizations`.
  - **MongoDB Atlas (`HostelLens`)**: `room_reviews`, `room_photos`.
- **Two-Factor Verified Reviews**: Requires authenticated student USN login, active MySQL `room_authorizations` entry, and room-specific password verification, with optional validated multi-photo uploads.
- **Admin Console (`/admin`)**: Manage floors, rooms, sharing capacities, room passwords, student/admin accounts, and room authorizations.
- **Health Endpoint (`/api/health`)**: Independently checks MySQL and MongoDB connectivity and counts.

## Setup

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your local MySQL and MongoDB Atlas credentials:
   ```powershell
   Copy-Item .env.example .env.local
   ```
3. Run database migrations and seed data:
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```
4. Start the app (or double-click `run.bat` on Windows):
   ```powershell
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (Student Dashboard) and [http://localhost:3000/admin](http://localhost:3000/admin) (Admin Console).
