import { NextResponse, connection } from "next/server";
import { checkMysqlHealth } from "@/lib/mysql";
import { checkMongoHealth } from "@/lib/mongodb";

export async function GET() {
  await connection();

  const [mysql, mongodb] = await Promise.all([
    checkMysqlHealth(),
    checkMongoHealth(),
  ]);

  const healthy = mysql.connected && mongodb.connected;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      databases: {
        mysql,
        mongodb,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
