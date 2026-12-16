import { NextResponse, connection } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getSessionStudent } from "@/lib/auth";
import { getMysqlPool } from "@/lib/mysql";

export async function GET() {
  await connection();
  const session = await getSessionStudent();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  try {
    const pool = getMysqlPool();
    const [authRows] = await pool.query<RowDataPacket[]>(
      `SELECT r.room_code
       FROM room_authorizations ra
       JOIN rooms r ON r.id = ra.room_id
       WHERE ra.student_id = ? AND ra.is_active = 1 AND r.is_active = 1`,
      [session.studentId]
    );

    return NextResponse.json({
      user: {
        studentId: session.studentId,
        usn: session.usn,
        fullName: session.fullName,
        role: session.role,
        authorizedRooms: authRows.map((r) => String(r.room_code)),
      },
    });
  } catch {
    return NextResponse.json({
      user: {
        studentId: session.studentId,
        usn: session.usn,
        fullName: session.fullName,
        role: session.role,
        authorizedRooms: [],
      },
    });
  }
}
