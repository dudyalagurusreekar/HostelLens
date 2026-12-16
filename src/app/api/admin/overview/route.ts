import { NextResponse, connection } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { requireAdmin } from "@/lib/admin-guard";
import { getMysqlPool } from "@/lib/mysql";

export async function GET() {
  await connection();
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const pool = getMysqlPool();

    const [floors] = await pool.query<RowDataPacket[]>(
      `SELECT id, floor_number, name, description, created_at
       FROM floors
       ORDER BY floor_number ASC`
    );

    // Explicitly omit room_password_hash; only return a boolean hasPassword flag
    const [rooms] = await pool.query<RowDataPacket[]>(
      `SELECT r.id, r.room_code, r.floor_id, f.floor_number, r.room_number,
              r.block_name, r.zone_name, r.position_index, r.room_type,
              r.sharing_capacity, r.is_active,
              (r.room_password_hash IS NOT NULL AND r.room_password_hash <> '') AS has_room_password
       FROM rooms r
       JOIN floors f ON f.id = r.floor_id
       ORDER BY f.floor_number ASC, r.position_index ASC`
    );

    const [students] = await pool.query<RowDataPacket[]>(
      `SELECT id, usn, full_name, email, role, created_at
       FROM students
       ORDER BY role DESC, usn ASC`
    );

    const [authorizations] = await pool.query<RowDataPacket[]>(
      `SELECT ra.id, ra.student_id, s.usn, s.full_name,
              ra.room_id, r.room_code, r.room_number, f.floor_number,
              ra.academic_term, ra.is_active, ra.created_at
       FROM room_authorizations ra
       JOIN students s ON s.id = ra.student_id
       JOIN rooms r ON r.id = ra.room_id
       JOIN floors f ON f.id = r.floor_id
       ORDER BY ra.created_at DESC`
    );

    return NextResponse.json({
      floors,
      rooms: rooms.map((r) => ({
        ...r,
        is_active: Boolean(r.is_active),
        has_room_password: Boolean(r.has_room_password),
      })),
      students,
      authorizations: authorizations.map((a) => ({
        ...a,
        is_active: Boolean(a.is_active),
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load admin overview";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
