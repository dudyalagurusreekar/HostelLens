import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import mongoose from "mongoose";

function getMysqlConfig() {
  return {
    host: process.env.MYSQL_HOST?.trim() || "localhost",
    port: Number(process.env.MYSQL_PORT?.trim() || "3306"),
    user: process.env.MYSQL_USER?.trim() || "root",
    password: process.env.MYSQL_PASSWORD ?? "",
    database: process.env.MYSQL_DATABASE?.trim() || "HostelLensDB",
  };
}

function getMongoConfig() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("Missing MONGODB_URI in environment");
  }
  return {
    uri,
    dbName: process.env.MONGODB_DB_NAME?.trim() || "HostelLens",
  };
}

async function migrateMysql() {
  const cfg = getMysqlConfig();
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    multipleStatements: true,
    connectTimeout: 8000,
  });

  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.changeUser({ database: cfg.database });

    const schemaPath = path.join(process.cwd(), "src", "db", "mysql", "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    await conn.query(sql);

    const [tables] = await conn.query("SHOW TABLES");
    console.log(
      `[MySQL] Database "${cfg.database}" migrated. Tables:`,
      tables.map((row) => Object.values(row)[0])
    );
  } finally {
    await conn.end();
  }
}

async function migrateMongo() {
  const { uri, dbName } = getMongoConfig();
  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 8000,
  });

  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB handle missing");

    const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));
    if (!existing.has("room_reviews")) {
      await db.createCollection("room_reviews");
    }
    if (!existing.has("room_photos")) {
      await db.createCollection("room_photos");
    }

    const reviewsCol = db.collection("room_reviews");
    await reviewsCol.createIndex({ roomId: 1, createdAt: -1 });
    await reviewsCol.createIndex({ roomCode: 1, createdAt: -1 });
    await reviewsCol.createIndex({ floorNumber: 1 });
    await reviewsCol.createIndex({ studentId: 1, roomId: 1 });
    await reviewsCol.createIndex({ isDemo: 1 });

    const photosCol = db.collection("room_photos");
    await photosCol.createIndex({ roomId: 1, createdAt: -1 });
    await photosCol.createIndex({ roomCode: 1, createdAt: -1 });
    await photosCol.createIndex({ reviewId: 1 });
    await photosCol.createIndex({ storedFilename: 1 }, { unique: true });

    console.log(`[MongoDB] Database "${db.databaseName}" collections and indexes verified.`);
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const target = process.argv[2] || "all";
  let hasFailure = false;

  if (target === "all" || target === "mysql") {
    try {
      await migrateMysql();
    } catch (err) {
      hasFailure = true;
      console.error("[MySQL] Migration failed:", err instanceof Error ? err.message : err);
    }
  }

  if (target === "all" || target === "mongo") {
    try {
      await migrateMongo();
    } catch (err) {
      hasFailure = true;
      console.error("[MongoDB] Migration failed:", err instanceof Error ? err.message : err);
    }
  }

  if (hasFailure) {
    process.exit(1);
  }
}

main();
