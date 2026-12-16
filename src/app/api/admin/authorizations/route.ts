import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { requireAdmin } from "@/lib/admin-guard";
import { getMysqlPool } from "@/lib/mysql";
import { parseIntInRange, sanitizeRoomCode, sanitizeUsn } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | { usn?: unknown; roomCode?: unknown; academicTerm?: unknown }
    | null;

  const usn = sanitizeUsn(body?.usn);
  const roomCode = sanitizeRoomCode(body?.roomCode);
  const academicTerm =
    typeof body?.academicTerm === "string" && body.academicTerm.trim()
      ? body.academicTerm.trim().slice(0, 32)
      : "2026-27";

  if (!usn || !roomCode) {
    return NextResponse.json(
      { error: "Valid USN and roomCode are required." },
      { status: 400 }
    );
  }

  try {
    const pool = getMysqlPool();
    const [students] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM students WHERE usn = ? LIMIT 1`,
      [usn]
    );
    if (students.length === 0) {
      return NextResponse.json({ error: `Student ${usn} not found.` }, { status: 404 });
    }

    const [rooms] = await pool.query<RowDataPacket[]>(
      `SELECT id, room_type FROM rooms WHERE room_code = ? LIMIT 1`,
      [roomCode]
    );
    if (rooms.length === 0) {
      return NextResponse.json({ error: `Room ${roomCode} not found.` }, { status: 404 });
    }
    if (rooms[0].room_type === "bathroom") {
      return NextResponse.json(
        { error: "Cannot authorize students to review a bathroom position." },
        { status: 400 }
      );
    }

    await pool.query(
      `INSERT INTO room_authorizations (student_id, room_id, granted_by, academic_term, is_active)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE is_active = 1, academic_term = VALUES(academic_term), granted_by = VALUES(granted_by)`,
      [students[0].id, rooms[0].id, guard.admin.studentId, academicTerm]
    );

    return NextResponse.json({ ok: true, usn, roomCode }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to grant authorization" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const idParam = request.nextUrl.searchParams.get("id");
  const id = parseIntInRange(idParam, 1, 10000000);
  if (id === null) {
    return NextResponse.json({ error: "Valid authorization id is required." }, { status: 400 });
  }

  try {
    const pool = getMysqlPool();
    await pool.query(`DELETE FROM room_authorizations WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to revoke authorization" },
      { status: 500 }
    );
  }
}
