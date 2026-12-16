import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";
import mongoose from "mongoose";
import { buildAllFloorPlans } from "../src/config/floor-plan-data.mjs";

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
  if (!uri) throw new Error("Missing MONGODB_URI in environment");
  return {
    uri,
    dbName: process.env.MONGODB_DB_NAME?.trim() || "HostelLens",
  };
}

const DEMO_STUDENTS = [
  {
    usn: "1SI24AD016",
    fullName: "Team Member 1 (1SI24AD016)",
    email: "1si24ad016@hostellens.local",
    password: "1SI24AD016",
    role: "student",
    authorizedRooms: ["F1-101", "F2-205"],
  },
  {
    usn: "1SI24AD023",
    fullName: "Team Member 2 (1SI24AD023)",
    email: "1si24ad023@hostellens.local",
    password: "1SI24AD023",
    role: "student",
    authorizedRooms: ["F1-112", "F3-308"],
  },
  {
    usn: "1SI24AD064",
    fullName: "Team Member 3 (1SI24AD064)",
    email: "1si24ad064@hostellens.local",
    password: "1SI24AD064",
    role: "student",
    authorizedRooms: ["F1-102", "F2-210"],
  },
  {
    usn: "ADMIN001",
    fullName: "Hostel Warden Admin",
    email: "admin@hostellens.local",
    password: "ADMIN001",
    role: "admin",
    authorizedRooms: [],
  },
];

const DEMO_REVIEWS = [
  {
    roomCode: "F1-101",
    studentUsn: "1SI24AD016",
    sharingType: "double",
    spaciousnessRating: 4,
    ambienceRating: 5,
    windowCount: 2,
    lightCondition: "excellent",
    fanCondition: "good",
    wifiQuality: "good",
    recommendation: "yes",
    remarks:
      "[DEMO SEED] Bright corner-adjacent room on Floor 1 with steady cross-ventilation and good desk spacing.",
  },
  {
    roomCode: "F1-112",
    studentUsn: "1SI24AD023",
    sharingType: "triple",
    spaciousnessRating: 3,
    ambienceRating: 3,
    windowCount: 1,
    lightCondition: "good",
    fanCondition: "average",
    wifiQuality: "average",
    recommendation: "maybe",
    remarks:
      "[DEMO SEED] Adequate for three beds; afternoon sunlight is warm and corridor noise picks up near evening hours.",
  },
  {
    roomCode: "F2-205",
    studentUsn: "1SI24AD016",
    sharingType: "double",
    spaciousnessRating: 5,
    ambienceRating: 4,
    windowCount: 2,
    lightCondition: "excellent",
    fanCondition: "excellent",
    wifiQuality: "excellent",
    recommendation: "yes",
    remarks:
      "[DEMO SEED] Strong Wi-Fi signal near the Floor 2 central access point and quiet study atmosphere.",
  },
  {
    roomCode: "F3-308",
    studentUsn: "1SI24AD023",
    sharingType: "single",
    spaciousnessRating: 4,
    ambienceRating: 4,
    windowCount: 2,
    lightCondition: "excellent",
    fanCondition: "good",
    wifiQuality: "poor",
    recommendation: "yes",
    remarks:
      "[DEMO SEED] Quiet top-floor single room with great natural light; Wi-Fi drops occasionally at the far end.",
  },
];

async function seedMysqlAndCollectRoomMap() {
  const cfg = getMysqlConfig();
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    connectTimeout: 8000,
  });

  try {
    const floorPlans = buildAllFloorPlans();

    // 1. Seed floors
    const floorIdByNumber = new Map();
    for (const floor of floorPlans) {
      await conn.query(
        `INSERT INTO floors (floor_number, name, description)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
        [floor.floorNumber, floor.name, floor.description]
      );
      const [rows] = await conn.query("SELECT id FROM floors WHERE floor_number = ?", [
        floor.floorNumber,
      ]);
      floorIdByNumber.set(floor.floorNumber, rows[0].id);
    }

    // 2. Seed rooms (hash room-specific password once for demo default, e.g. HL-<roomCode>)
    const defaultRoomPassCache = new Map();
    const roomIdByCode = new Map();

    for (const floor of floorPlans) {
      const floorId = floorIdByNumber.get(floor.floorNumber);
      for (const pos of floor.positions) {
        let passHash = null;
        if (pos.roomType === "room") {
          const rawPass = `HL-${pos.roomCode}`;
          if (!defaultRoomPassCache.has(rawPass)) {
            defaultRoomPassCache.set(rawPass, await bcrypt.hash(rawPass, 10));
          }
          passHash = defaultRoomPassCache.get(rawPass);
        }

        await conn.query(
          `INSERT INTO rooms (
             room_code, floor_id, room_number, block_name, zone_name,
             position_index, room_type, sharing_capacity, room_password_hash, is_active
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
           ON DUPLICATE KEY UPDATE
             block_name = VALUES(block_name),
             zone_name = VALUES(zone_name),
             position_index = VALUES(position_index),
             room_type = VALUES(room_type)`,
          [
            pos.roomCode,
            floorId,
            pos.roomNumber,
            pos.blockName,
            pos.zoneName,
            pos.positionIndex,
            pos.roomType,
            pos.sharingCapacity,
            passHash,
          ]
        );
      }
    }

    const [roomRows] = await conn.query(
      `SELECT r.id, r.room_code, r.room_number, f.floor_number
       FROM rooms r
       JOIN floors f ON f.id = r.floor_id`
    );
    for (const r of roomRows) {
      roomIdByCode.set(r.room_code, {
        id: r.id,
        roomCode: r.room_code,
        roomNumber: r.room_number,
        floorNumber: r.floor_number,
      });
    }

    // 3. Remove previous placeholder series if present, then seed students and authorizations
    await conn.query(
      `DELETE FROM students WHERE usn IN ('1HL23CS001', '1HL23CS002', '1SI24AD017', '1SI24AD018')`
    );

    const studentByUsn = new Map();
    for (const s of DEMO_STUDENTS) {
      const hash = await bcrypt.hash(s.password, 10);
      await conn.query(
        `INSERT INTO students (usn, full_name, email, password_hash, role)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           email = VALUES(email),
           password_hash = VALUES(password_hash),
           role = VALUES(role)`,
        [s.usn, s.fullName, s.email, hash, s.role]
      );
      const [sRows] = await conn.query(
        "SELECT id, usn, full_name FROM students WHERE usn = ?",
        [s.usn]
      );
      const studentRow = sRows[0];
      studentByUsn.set(s.usn, studentRow);

      for (const roomCode of s.authorizedRooms) {
        const room = roomIdByCode.get(roomCode);
        if (room) {
          await conn.query(
            `INSERT INTO room_authorizations (student_id, room_id, academic_term, is_active)
             VALUES (?, ?, '2026-27', 1)
             ON DUPLICATE KEY UPDATE is_active = 1`,
            [studentRow.id, room.id]
          );
        }
      }
    }

    console.log(
      `[MySQL] Seeded ${floorIdByNumber.size} floors, ${roomIdByCode.size} room positions, and ${studentByUsn.size} accounts.`
    );
    return { roomIdByCode, studentByUsn };
  } finally {
    await conn.end();
  }
}

async function seedMongoDemoReviews({ roomIdByCode, studentByUsn }) {
  const { uri, dbName } = getMongoConfig();
  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 8000,
  });

  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB handle missing");

    const reviewsCol = db.collection("room_reviews");
    await reviewsCol.deleteMany({ isDemo: true });

    const docs = [];
    for (const item of DEMO_REVIEWS) {
      const room = roomIdByCode.get(item.roomCode);
      const student = studentByUsn.get(item.studentUsn);
      if (!room || !student) continue;

      const overallRating = Number(
        ((item.spaciousnessRating + item.ambienceRating) / 2).toFixed(1)
      );

      docs.push({
        roomId: room.id,
        roomCode: room.roomCode,
        floorNumber: room.floorNumber,
        roomNumber: room.roomNumber,
        studentId: student.id,
        studentUsn: student.usn,
        studentName: student.full_name,
        sharingType: item.sharingType,
        spaciousnessRating: item.spaciousnessRating,
        ambienceRating: item.ambienceRating,
        overallRating,
        windowCount: item.windowCount,
        lightCondition: item.lightCondition,
        fanCondition: item.fanCondition,
        wifiQuality: item.wifiQuality,
        recommendation: item.recommendation,
        remarks: item.remarks,
        photos: [],
        isDemo: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    if (docs.length > 0) {
      await reviewsCol.insertMany(docs);
    }

    console.log(
      `[MongoDB] Seeded ${docs.length} clearly marked demonstration reviews (isDemo: true).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const mysqlData = await seedMysqlAndCollectRoomMap();
  await seedMongoDemoReviews(mysqlData);
}

main().catch((err) => {
  console.error("[Seed] Failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
