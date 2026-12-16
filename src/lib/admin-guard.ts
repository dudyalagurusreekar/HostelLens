import { NextResponse } from "next/server";
import { getSessionStudent, type SessionUser } from "./auth";

export async function requireAdmin(): Promise<
  | { ok: true; admin: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const session = await getSessionStudent();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (session.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, admin: session };
}
