import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getSessionStudent, verifyPassword } from "@/lib/auth";
import { getMysqlPool } from "@/lib/mysql";
import { connectMongo } from "@/lib/mongodb";
import { RoomReview, type ConditionLevel, type RecommendationChoice, type SharingType } from "@/models/RoomReview";
import { RoomPhoto } from "@/models/RoomPhoto";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  VALID_CONDITIONS,
  VALID_RECOMMENDATIONS,
  VALID_SHARING_TYPES,
  detectImageFromMagicBytes,
  parseIntInRange,
  sanitizeRoomCode,
} from "@/lib/validation";

interface RoomVerifyRow extends RowDataPacket {
  id: number;
  room_code: string;
  floor_number: number;
  room_number: string;
  room_type: "room" | "bathroom";
  room_password_hash: string | null;
  is_active: number;
}

const UPLOAD_ROOT = path.join(process.cwd(), "uploads", "reviews");

export async function POST(request: NextRequest) {
  const session = await getSessionStudent();
  if (!session) {
    return NextResponse.json(
      { error: "Please log in with your USN before submitting a review." },
      { status: 401 }
    );
  }

  let roomCode = "";
  let roomPassword = "";
  let sharingTypeRaw = "";
  let spaciousnessRaw: unknown;
  let ambienceRaw: unknown;
  let windowCountRaw: unknown;
  let lightRaw = "";
  let fanRaw = "";
  let wifiRaw = "";
  let recommendationRaw = "";
  let remarks = "";
  const files: File[] = [];

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    roomCode = sanitizeRoomCode(form.get("roomCode"));
    roomPassword = String(form.get("roomPassword") ?? "");
    sharingTypeRaw = String(form.get("sharingType") ?? "").trim().toLowerCase();
    spaciousnessRaw = form.get("spaciousnessRating");
    ambienceRaw = form.get("ambienceRating");
    windowCountRaw = form.get("windowCount");
    lightRaw = String(form.get("lightCondition") ?? "").trim().toLowerCase();
    fanRaw = String(form.get("fanCondition") ?? "").trim().toLowerCase();
    wifiRaw = String(form.get("wifiQuality") ?? "").trim().toLowerCase();
    recommendationRaw = String(form.get("recommendation") ?? "").trim().toLowerCase();
    remarks = String(form.get("remarks") ?? "").trim();

    for (const entry of form.getAll("photos")) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }
  } else {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    roomCode = sanitizeRoomCode(body.roomCode);
    roomPassword = typeof body.roomPassword === "string" ? body.roomPassword : "";
    sharingTypeRaw = String(body.sharingType ?? "").trim().toLowerCase();
    spaciousnessRaw = body.spaciousnessRating;
    ambienceRaw = body.ambienceRating;
    windowCountRaw = body.windowCount;
    lightRaw = String(body.lightCondition ?? "").trim().toLowerCase();
    fanRaw = String(body.fanCondition ?? "").trim().toLowerCase();
    wifiRaw = String(body.wifiQuality ?? "").trim().toLowerCase();
    recommendationRaw = String(body.recommendation ?? "").trim().toLowerCase();
    remarks = typeof body.remarks === "string" ? body.remarks.trim() : "";
  }

  // Server-side field validation
  if (!roomCode) {
    return NextResponse.json({ error: "Room code is required." }, { status: 400 });
  }
  if (!roomPassword) {
    return NextResponse.json({ error: "Room-specific password is required." }, { status: 400 });
  }
  if (!VALID_SHARING_TYPES.includes(sharingTypeRaw as SharingType)) {
    return NextResponse.json({ error: "Sharing type must be single, double, or triple." }, { status: 400 });
  }
  const spaciousnessRating = parseIntInRange(spaciousnessRaw, 1, 5);
  const ambienceRating = parseIntInRange(ambienceRaw, 1, 5);
  const windowCount = parseIntInRange(windowCountRaw, 0, 6);
  if (spaciousnessRating === null || ambienceRating === null) {
    return NextResponse.json({ error: "Spaciousness and ambience ratings must be between 1 and 5." }, { status: 400 });
  }
  if (windowCount === null) {
    return NextResponse.json({ error: "Window count must be an integer between 0 and 6." }, { status: 400 });
  }
  if (
    !VALID_CONDITIONS.includes(lightRaw as ConditionLevel) ||
    !VALID_CONDITIONS.includes(fanRaw as ConditionLevel) ||
    !VALID_CONDITIONS.includes(wifiRaw as ConditionLevel)
  ) {
    return NextResponse.json(
      { error: "Light, fan, and Wi-Fi conditions must be excellent, good, average, or poor." },
      { status: 400 }
    );
  }
  if (!VALID_RECOMMENDATIONS.includes(recommendationRaw as RecommendationChoice)) {
    return NextResponse.json({ error: "Recommendation must be yes, no, or maybe." }, { status: 400 });
  }
  if (remarks.length > 2000) {
    return NextResponse.json({ error: "Remarks cannot exceed 2000 characters." }, { status: 400 });
  }
  if (files.length > MAX_UPLOAD_FILES) {
    return NextResponse.json({ error: `At most ${MAX_UPLOAD_FILES} photos can be uploaded per review.` }, { status: 400 });
  }

  // Validate uploaded files before touching DB
  const validatedFiles: Array<{
    originalName: string;
    storedFilename: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    sizeBytes: number;
    buffer: Buffer;
  }> = [];

  for (const file of files) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `File "${file.name}" exceeds the 5 MB size limit.` },
        { status: 400 }
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const detected = detectImageFromMagicBytes(buf);
    if (!detected) {
      return NextResponse.json(
        { error: `File "${file.name}" is not a valid JPEG, PNG, or WebP image.` },
        { status: 400 }
      );
    }
    const storedFilename = `${crypto.randomUUID()}.${detected.ext}`;
    validatedFiles.push({
      originalName: file.name.slice(0, 200) || `photo.${detected.ext}`,
      storedFilename,
      mimeType: detected.mimeType,
      sizeBytes: buf.length,
      buffer: buf,
    });
  }

  try {
    const pool = getMysqlPool();
    const [roomRows] = await pool.query<RoomVerifyRow[]>(
      `SELECT r.id, r.room_code, f.floor_number, r.room_number, r.room_type,
              r.room_password_hash, r.is_active
       FROM rooms r
       JOIN floors f ON f.id = r.floor_id
       WHERE r.room_code = ?
       LIMIT 1`,
      [roomCode]
    );

    const room = roomRows[0];
    if (!room || !room.is_active) {
      return NextResponse.json({ error: "Room not found or inactive." }, { status: 404 });
    }
    if (room.room_type === "bathroom") {
      return NextResponse.json({ error: "Bathroom positions cannot be reviewed as bedrooms." }, { status: 400 });
    }

    // 1) Check student authorization in MySQL room_authorizations
    const [authRows] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM room_authorizations
       WHERE student_id = ? AND room_id = ? AND is_active = 1
       LIMIT 1`,
      [session.studentId, room.id]
    );
    if (authRows.length === 0) {
      return NextResponse.json(
        { error: `USN ${session.usn} is not authorized to review room ${room.room_code}.` },
        { status: 403 }
      );
    }

    // 2) Verify room-specific password
    if (!room.room_password_hash) {
      return NextResponse.json(
        { error: "Room review credential has not been configured by an administrator." },
        { status: 403 }
      );
    }
    const roomPasswordOk = await verifyPassword(roomPassword, room.room_password_hash);
    if (!roomPasswordOk) {
      return NextResponse.json(
        { error: "Incorrect room-specific password." },
        { status: 403 }
      );
    }

    // Persist validated image files
    await fs.mkdir(UPLOAD_ROOT, { recursive: true });
    for (const f of validatedFiles) {
      await fs.writeFile(path.join(UPLOAD_ROOT, f.storedFilename), f.buffer);
    }

    await connectMongo();

    const overallRating = Number(((spaciousnessRating + ambienceRating) / 2).toFixed(1));
    const review = await RoomReview.create({
      roomId: room.id,
      roomCode: room.room_code,
      floorNumber: room.floor_number,
      roomNumber: room.room_number,
      studentId: session.studentId,
      studentUsn: session.usn,
      studentName: session.fullName,
      sharingType: sharingTypeRaw as SharingType,
      spaciousnessRating,
      ambienceRating,
      overallRating,
      windowCount,
      lightCondition: lightRaw as ConditionLevel,
      fanCondition: fanRaw as ConditionLevel,
      wifiQuality: wifiRaw as ConditionLevel,
      recommendation: recommendationRaw as RecommendationChoice,
      remarks,
      photos: [],
      isDemo: false,
    });

    if (validatedFiles.length > 0) {
      const photoDocs = await RoomPhoto.insertMany(
        validatedFiles.map((f) => ({
          roomId: room.id,
          roomCode: room.room_code,
          reviewId: review._id,
          studentId: session.studentId,
          originalName: f.originalName,
          storedFilename: f.storedFilename,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
          url: `/api/uploads/${f.storedFilename}`,
          isDemo: false,
        }))
      );

      review.photos = photoDocs.map((doc) => ({
        photoId: doc._id,
        url: doc.url,
        caption: "",
      }));
      await review.save();
    }

    return NextResponse.json(
      {
        message: "Review submitted successfully.",
        reviewId: String(review._id),
        roomCode: room.room_code,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save review";
    return NextResponse.json(
      { error: "Unable to submit review.", details: message },
      { status: 500 }
    );
  }
}
