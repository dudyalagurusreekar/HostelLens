import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { hashPassword } from "@/lib/auth";
import { getMysqlPool } from "@/lib/mysql";
import { sanitizeUsn } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | { usn?: unknown; fullName?: unknown; email?: unknown; password?: unknown; role?: unknown }
    | null;

  const usn = sanitizeUsn(body?.usn);
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : null;
  const password = typeof body?.password === "string" ? body.password : "";
  const role = body?.role === "admin" ? "admin" : "student";

  if (!usn || usn.length < 3 || !fullName || password.length < 6) {
    return NextResponse.json(
      { error: "USN (3+ chars), fullName, and password (6+ chars) are required." },
      { status: 400 }
    );
  }

  try {
    const passwordHash = await hashPassword(password);
    const pool = getMysqlPool();
    await pool.query(
      `INSERT INTO students (usn, full_name, email, password_hash, role)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         full_name = VALUES(full_name),
         email = VALUES(email),
         password_hash = VALUES(password_hash),
         role = VALUES(role)`,
      [usn, fullName.slice(0, 120), email ? email.slice(0, 160) : null, passwordHash, role]
    );
    return NextResponse.json({ ok: true, usn, role }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save student" },
      { status: 500 }
    );
  }
}
