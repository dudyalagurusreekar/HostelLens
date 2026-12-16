import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { requireAdmin } from "@/lib/admin-guard";
import { hashPassword } from "@/lib/auth";
import { getMysqlPool } from "@/lib/mysql";
import { parseIntInRange, sanitizeRoomCode } from "@/lib/validation";

export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | {
        roomCode?: unknown;
        sharingCapacity?: unknown;
        roomType?: unknown;
        isActive?: unknown;
        roomPassword?: unknown;
      }
    | null;

  const roomCode = sanitizeRoomCode(body?.roomCode);
  if (!roomCode) {
    return NextResponse.json({ error: "roomCode is required." }, { status: 400 });
  }

  const updates: string[] = [];
  const params: Array<string | number> = [];

  if (body?.roomType !== undefined) {
    const rt = String(body.roomType);
    if (rt !== "room" && rt !== "bathroom") {
      return NextResponse.json(
        { error: "roomType must be 'room' or 'bathroom'." },
        { status: 400 }
      );
    }
    updates.push("room_type = ?");
    params.push(rt);
  }

  if (body?.sharingCapacity !== undefined) {
    const cap = parseIntInRange(body.sharingCapacity, 0, 6);
    if (cap === null) {
      return NextResponse.json(
        { error: "sharingCapacity must be between 0 and 6." },
        { status: 400 }
      );
    }
    updates.push("sharing_capacity = ?");
    params.push(cap);
  }

  if (body?.isActive !== undefined) {
    updates.push("is_active = ?");
    params.push(body.isActive ? 1 : 0);
  }

  if (typeof body?.roomPassword === "string" && body.roomPassword.trim().length > 0) {
    if (body.roomPassword.trim().length < 4) {
      return NextResponse.json(
        { error: "Room password must be at least 4 characters." },
        { status: 400 }
      );
    }
    const hashed = await hashPassword(body.roomPassword.trim());
    updates.push("room_password_hash = ?");
    params.push(hashed);
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: "No valid fields provided to update." }, { status: 400 });
  }

  try {
    const pool = getMysqlPool();
    params.push(roomCode);
    await pool.query(
      `UPDATE rooms SET ${updates.join(", ")} WHERE room_code = ?`,
      params
    );
    return NextResponse.json({ ok: true, roomCode });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update room" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | {
        floorNumber?: unknown;
        roomNumber?: unknown;
        blockName?: unknown;
        zoneName?: unknown;
        positionIndex?: unknown;
        roomType?: unknown;
        sharingCapacity?: unknown;
        roomPassword?: unknown;
      }
    | null;

  const floorNumber = parseIntInRange(body?.floorNumber, 1, 20);
  const roomNumber = typeof body?.roomNumber === "string" ? body.roomNumber.trim().toUpperCase() : "";
  const blockName = String(body?.blockName ?? "west");
  const zoneName = typeof body?.zoneName === "string" ? body.zoneName.trim() : "custom";
  const positionIndex = parseIntInRange(body?.positionIndex ?? 99, 1, 500) ?? 99;
  const roomType = body?.roomType === "bathroom" ? "bathroom" : "room";
  const sharingCapacity = parseIntInRange(body?.sharingCapacity ?? 2, 0, 6) ?? 2;

  if (floorNumber === null || !roomNumber) {
    return NextResponse.json({ error: "floorNumber and roomNumber are required." }, { status: 400 });
  }
  if (!["west", "connector", "east"].includes(blockName)) {
    return NextResponse.json({ error: "Invalid blockName." }, { status: 400 });
  }

  const roomCode = `F${floorNumber}-${roomNumber}`;
  const rawPass =
    typeof body?.roomPassword === "string" && body.roomPassword.trim().length >= 4
      ? body.roomPassword.trim()
      : `HL-${roomCode}`;

  try {
    const pool = getMysqlPool();
    const [floors] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM floors WHERE floor_number = ? LIMIT 1`,
      [floorNumber]
    );
    if (floors.length === 0) {
      return NextResponse.json({ error: `Floor ${floorNumber} does not exist.` }, { status: 404 });
    }
    const passHash = roomType === "room" ? await hashPassword(rawPass) : null;

    await pool.query(
      `INSERT INTO rooms (
         room_code, floor_id, room_number, block_name, zone_name,
         position_index, room_type, sharing_capacity, room_password_hash, is_active
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        roomCode,
        floors[0].id,
        roomNumber,
        blockName,
        zoneName.slice(0, 48),
        positionIndex,
        roomType,
        sharingCapacity,
        passHash,
      ]
    );

    return NextResponse.json({ ok: true, roomCode }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create room" },
      { status: 500 }
    );
  }
}
