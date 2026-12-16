import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";
import { setSessionCookie, verifyPassword, type UserRole } from "@/lib/auth";
import { sanitizeUsn } from "@/lib/validation";

interface StudentRow extends RowDataPacket {
  id: number;
  usn: string;
  full_name: string;
  email: string | null;
  password_hash: string;
  role: UserRole;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { usn?: unknown; password?: unknown }
      | null;

    const usn = sanitizeUsn(body?.usn);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!usn || usn.length < 3 || !password) {
      return NextResponse.json(
        { error: "USN and password are required." },
        { status: 400 }
      );
    }

    const pool = getMysqlPool();
    const [rows] = await pool.query<StudentRow[]>(
      `SELECT id, usn, full_name, email, password_hash, role
       FROM students
       WHERE usn = ?
       LIMIT 1`,
      [usn]
    );

    const student = rows[0];
    if (!student) {
      return NextResponse.json(
        { error: "Invalid USN or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, student.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid USN or password." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      studentId: student.id,
      usn: student.usn,
      fullName: student.full_name,
      role: student.role,
    });

    const [authRows] = await pool.query<RowDataPacket[]>(
      `SELECT r.room_code
       FROM room_authorizations ra
       JOIN rooms r ON r.id = ra.room_id
       WHERE ra.student_id = ? AND ra.is_active = 1 AND r.is_active = 1`,
      [student.id]
    );

    return NextResponse.json({
      user: {
        studentId: student.id,
        usn: student.usn,
        fullName: student.full_name,
        email: student.email,
        role: student.role,
        authorizedRooms: authRows.map((r) => String(r.room_code)),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed";
    return NextResponse.json(
      { error: "Authentication service error.", details: message },
      { status: 500 }
    );
  }
}
