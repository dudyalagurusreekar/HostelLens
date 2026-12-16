import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";
import { connectMongo } from "@/lib/mongodb";
import { RoomReview } from "@/models/RoomReview";
import { RoomPhoto } from "@/models/RoomPhoto";
import { getSessionStudent } from "@/lib/auth";
import { sanitizeRoomCode } from "@/lib/validation";

interface RoomDetailRow extends RowDataPacket {
  id: number;
  room_code: string;
  floor_id: number;
  floor_number: number;
  floor_name: string;
  room_number: string;
  block_name: "west" | "connector" | "east";
  zone_name: string;
  position_index: number;
  room_type: "room" | "bathroom";
  sharing_capacity: number;
  is_active: number;
}

const CONDITION_SCORE: Record<string, number> = {
  excellent: 4,
  good: 3,
  average: 2,
  poor: 1,
};

function scoreToLabel(avg: number | null): string | null {
  if (avg === null) return null;
  if (avg >= 3.5) return "Excellent";
  if (avg >= 2.6) return "Good";
  if (avg >= 1.7) return "Average";
  return "Poor";
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ roomCode: string }> }
) {
  const { roomCode: rawCode } = await context.params;
  const roomCode = sanitizeRoomCode(rawCode);

  if (!roomCode) {
    return NextResponse.json({ error: "Invalid room code." }, { status: 400 });
  }

  try {
    const pool = getMysqlPool();
    const [rows] = await pool.query<RoomDetailRow[]>(
      `SELECT r.id, r.room_code, r.floor_id, f.floor_number, f.name AS floor_name,
              r.room_number, r.block_name, r.zone_name, r.position_index,
              r.room_type, r.sharing_capacity, r.is_active
       FROM rooms r
       JOIN floors f ON f.id = r.floor_id
       WHERE r.room_code = ?
       LIMIT 1`,
      [roomCode]
    );

    const room = rows[0];
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const session = await getSessionStudent();
    let isAuthorized = false;
    if (session) {
      const [authRows] = await pool.query<RowDataPacket[]>(
        `SELECT id FROM room_authorizations
         WHERE student_id = ? AND room_id = ? AND is_active = 1
         LIMIT 1`,
        [session.studentId, room.id]
      );
      isAuthorized = authRows.length > 0;
    }

    await connectMongo();
    const reviews = await RoomReview.find({ roomCode })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const photos = await RoomPhoto.find({ roomCode })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    const reviewCount = reviews.length;
    const avgOverall =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.overallRating, 0) / reviewCount
            ).toFixed(1)
          )
        : null;
    const avgSpaciousness =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.spaciousnessRating, 0) /
              reviewCount
            ).toFixed(1)
          )
        : null;
    const avgAmbience =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.ambienceRating, 0) / reviewCount
            ).toFixed(1)
          )
        : null;
    const avgWindows =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.windowCount, 0) / reviewCount
            ).toFixed(1)
          )
        : null;

    const yesCount = reviews.filter((r) => r.recommendation === "yes").length;
    const maybeCount = reviews.filter((r) => r.recommendation === "maybe").length;
    const noCount = reviews.filter((r) => r.recommendation === "no").length;
    const recommendPct =
      reviewCount > 0 ? Math.round((yesCount / reviewCount) * 100) : null;

    const avgCondition = (field: "lightCondition" | "fanCondition" | "wifiQuality") => {
      if (reviewCount === 0) return null;
      const total = reviews.reduce(
        (sum, r) => sum + (CONDITION_SCORE[r[field]] ?? 2),
        0
      );
      return scoreToLabel(total / reviewCount);
    };

    return NextResponse.json({
      room: {
        id: room.id,
        roomCode: room.room_code,
        floorNumber: room.floor_number,
        floorName: room.floor_name,
        roomNumber: room.room_number,
        blockName: room.block_name,
        zoneName: room.zone_name,
        roomType: room.room_type,
        sharingCapacity: room.sharing_capacity,
        isActive: Boolean(room.is_active),
        isAuthorizedForCurrentUser: isAuthorized,
      },
      summary: {
        reviewCount,
        demoReviewCount: reviews.filter((r) => r.isDemo).length,
        avgRating: avgOverall,
        avgSpaciousness,
        avgAmbience,
        avgWindows,
        lightCondition: avgCondition("lightCondition"),
        fanCondition: avgCondition("fanCondition"),
        wifiQuality: avgCondition("wifiQuality"),
        recommendPct,
        recommendations: { yes: yesCount, maybe: maybeCount, no: noCount },
      },
      photos: photos.map((p) => ({
        id: String(p._id),
        url: p.url,
        originalName: p.originalName,
        caption: p.caption ?? "",
        isDemo: p.isDemo,
        createdAt: p.createdAt,
      })),
      reviews: reviews.map((r) => ({
        id: String(r._id),
        studentUsn: r.studentUsn,
        studentName: r.studentName,
        sharingType: r.sharingType,
        spaciousnessRating: r.spaciousnessRating,
        ambienceRating: r.ambienceRating,
        overallRating: r.overallRating,
        windowCount: r.windowCount,
        lightCondition: r.lightCondition,
        fanCondition: r.fanCondition,
        wifiQuality: r.wifiQuality,
        recommendation: r.recommendation,
        remarks: r.remarks,
        photos: r.photos.map((p) => ({
          photoId: String(p.photoId),
          url: p.url,
          caption: p.caption ?? "",
        })),
        isDemo: r.isDemo,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load room";
    return NextResponse.json(
      { error: "Unable to load room details.", details: message },
      { status: 500 }
    );
  }
}
