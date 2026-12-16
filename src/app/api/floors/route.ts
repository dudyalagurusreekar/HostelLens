import { NextResponse, connection } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";
import { connectMongo } from "@/lib/mongodb";
import { RoomReview } from "@/models/RoomReview";
import { FLOOR_PLAN_META, getPositionMapByCode } from "@/config/floor-plan";

interface FloorRow extends RowDataPacket {
  id: number;
  floor_number: number;
  name: string;
  description: string | null;
}

interface RoomRow extends RowDataPacket {
  id: number;
  room_code: string;
  floor_id: number;
  floor_number: number;
  room_number: string;
  block_name: "west" | "connector" | "east";
  zone_name: string;
  position_index: number;
  room_type: "room" | "bathroom";
  sharing_capacity: number;
  is_active: number;
}

interface MongoStatRow {
  _id: string;
  reviewCount: number;
  demoCount: number;
  avgRating: number;
  yesCount: number;
  lastReviewedAt: Date | null;
}

export async function GET() {
  await connection();

  try {
    const pool = getMysqlPool();
    const [floorRows] = await pool.query<FloorRow[]>(
      `SELECT id, floor_number, name, description
       FROM floors
       ORDER BY floor_number ASC`
    );

    // Explicitly omit room_password_hash from every public query
    const [roomRows] = await pool.query<RoomRow[]>(
      `SELECT r.id, r.room_code, r.floor_id, f.floor_number, r.room_number,
              r.block_name, r.zone_name, r.position_index, r.room_type,
              r.sharing_capacity, r.is_active
       FROM rooms r
       JOIN floors f ON f.id = r.floor_id
       ORDER BY f.floor_number ASC, r.position_index ASC`
    );

    let statsMap = new Map<string, MongoStatRow>();
    let mongoWarning: string | undefined;

    try {
      await connectMongo();
      const agg = await RoomReview.aggregate<MongoStatRow>([
        {
          $group: {
            _id: "$roomCode",
            reviewCount: { $sum: 1 },
            demoCount: { $sum: { $cond: ["$isDemo", 1, 0] } },
            avgRating: { $avg: "$overallRating" },
            yesCount: {
              $sum: { $cond: [{ $eq: ["$recommendation", "yes"] }, 1, 0] },
            },
            lastReviewedAt: { $max: "$createdAt" },
          },
        },
      ]);
      statsMap = new Map(agg.map((item) => [item._id, item]));
    } catch (mongoErr) {
      mongoWarning =
        mongoErr instanceof Error
          ? mongoErr.message
          : "MongoDB review statistics temporarily unavailable";
    }

    const posMap = getPositionMapByCode();

    const floors = floorRows.map((floor) => {
      const rooms = roomRows
        .filter((r) => r.floor_number === floor.floor_number)
        .map((r) => {
          const layout = posMap.get(r.room_code);
          const stat = statsMap.get(r.room_code);
          const reviewCount = stat?.reviewCount ?? 0;
          const recommendPct =
            reviewCount > 0
              ? Math.round(((stat?.yesCount ?? 0) / reviewCount) * 100)
              : null;

          return {
            id: r.id,
            roomCode: r.room_code,
            floorNumber: r.floor_number,
            roomNumber: r.room_number,
            blockName: r.block_name,
            zoneName: r.zone_name,
            positionIndex: r.position_index,
            roomType: r.room_type,
            sharingCapacity: r.sharing_capacity,
            isActive: Boolean(r.is_active),
            x: layout?.x ?? 0,
            y: layout?.y ?? 0,
            width: layout?.width ?? 60,
            height: layout?.height ?? 60,
            reviewCount,
            demoCount: stat?.demoCount ?? 0,
            avgRating:
              reviewCount > 0 && stat?.avgRating != null
                ? Number(stat.avgRating.toFixed(1))
                : null,
            recommendPct,
            lastReviewedAt: stat?.lastReviewedAt ?? null,
          };
        });

      return {
        id: floor.id,
        floorNumber: floor.floor_number,
        name: floor.name,
        description: floor.description,
        rooms,
      };
    });

    return NextResponse.json({
      meta: FLOOR_PLAN_META,
      floors,
      warning: mongoWarning,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database query error";
    return NextResponse.json(
      {
        error: "Unable to load floor plan data from MySQL.",
        code: "MYSQL_UNAVAILABLE",
        details: message,
      },
      { status: 503 }
    );
  }
}
