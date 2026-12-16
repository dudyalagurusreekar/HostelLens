import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { getMysqlConfig } from "./env";

const globalForMysql = globalThis as unknown as {
  mysqlPool?: Pool;
};

export function getMysqlPool(): Pool {
  if (!globalForMysql.mysqlPool) {
    const cfg = getMysqlConfig();
    globalForMysql.mysqlPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 8000,
    });
  }
  return globalForMysql.mysqlPool;
}

export interface MysqlHealthResult {
  connected: boolean;
  database: string;
  latencyMs: number;
  tables?: Record<string, number>;
  error?: string;
}

const REQUIRED_TABLES = [
  "students",
  "floors",
  "rooms",
  "room_authorizations",
] as const;

export async function checkMysqlHealth(): Promise<MysqlHealthResult> {
  const cfg = getMysqlConfig();
  const startedAt = Date.now();

  if (!cfg.password && process.env.MYSQL_ALLOW_EMPTY_PASSWORD !== "true") {
    // Still attempt connection in case MySQL actually allows empty password,
    // so the reported error comes directly from MySQL if authentication fails.
  }

  try {
    const pool = getMysqlPool();
    await pool.query("SELECT 1 AS ok");

    const tables: Record<string, number> = {};
    for (const table of REQUIRED_TABLES) {
      try {
        const [rows] = await pool.query<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM \`${table}\``
        );
        tables[table] = Number(rows[0]?.cnt ?? 0);
      } catch {
        tables[table] = -1;
      }
    }

    return {
      connected: true,
      database: cfg.database,
      latencyMs: Date.now() - startedAt,
      tables,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown MySQL error";
    return {
      connected: false,
      database: cfg.database,
      latencyMs: Date.now() - startedAt,
      error: message,
    };
  }
}
