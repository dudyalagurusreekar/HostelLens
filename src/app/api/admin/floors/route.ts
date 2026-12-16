import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { getMysqlPool } from "@/lib/mysql";
import { parseIntInRange } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | { floorNumber?: unknown; name?: unknown; description?: unknown }
    | null;

  const floorNumber = parseIntInRange(body?.floorNumber, 1, 20);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";

  if (floorNumber === null || !name) {
    return NextResponse.json(
      { error: "Valid floorNumber (1-20) and floor name are required." },
      { status: 400 }
    );
  }

  try {
    const pool = getMysqlPool();
    await pool.query(
      `INSERT INTO floors (floor_number, name, description)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
      [floorNumber, name.slice(0, 80), description.slice(0, 255)]
    );
    return NextResponse.json({ ok: true, floorNumber, name }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save floor" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as
    | { id?: unknown; name?: unknown; description?: unknown }
    | null;

  const id = parseIntInRange(body?.id, 1, 1000000);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";

  if (id === null || !name) {
    return NextResponse.json(
      { error: "Floor id and name are required." },
      { status: 400 }
    );
  }

  try {
    const pool = getMysqlPool();
    await pool.query(
      `UPDATE floors SET name = ?, description = ? WHERE id = ?`,
      [name.slice(0, 80), description.slice(0, 255), id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update floor" },
      { status: 500 }
    );
  }
}
