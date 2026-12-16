import mongoose from "mongoose";
import { getMongoConfig } from "./env";

const globalForMongo = globalThis as unknown as {
  mongooseConn?: typeof mongoose;
  mongoosePromise?: Promise<typeof mongoose>;
};

export async function connectMongo(): Promise<typeof mongoose> {
  if (globalForMongo.mongooseConn && mongoose.connection.readyState === 1) {
    return globalForMongo.mongooseConn;
  }

  if (!globalForMongo.mongoosePromise) {
    const { uri, dbName } = getMongoConfig();
    globalForMongo.mongoosePromise = mongoose
      .connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: 10,
      })
      .then((conn) => {
        globalForMongo.mongooseConn = conn;
        return conn;
      })
      .catch((err) => {
        globalForMongo.mongoosePromise = undefined;
        throw err;
      });
  }

  return globalForMongo.mongoosePromise;
}

export interface MongoHealthResult {
  connected: boolean;
  database: string;
  latencyMs: number;
  collections?: Record<string, number>;
  error?: string;
}

export async function checkMongoHealth(): Promise<MongoHealthResult> {
  const startedAt = Date.now();
  let dbName = process.env.MONGODB_DB_NAME?.trim() || "HostelLens";

  try {
    const conn = await connectMongo();
    const db = conn.connection.db;
    if (!db) {
      throw new Error("MongoDB database handle unavailable");
    }
    dbName = db.databaseName;
    await db.admin().ping();

    const existing = await db.listCollections().toArray();
    const existingNames = new Set(existing.map((c) => c.name));
    const collections: Record<string, number> = {};

    for (const colName of ["room_reviews", "room_photos"]) {
      if (existingNames.has(colName)) {
        collections[colName] = await db.collection(colName).countDocuments();
      } else {
        collections[colName] = -1;
      }
    }

    return {
      connected: true,
      database: dbName,
      latencyMs: Date.now() - startedAt,
      collections,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown MongoDB error";
    return {
      connected: false,
      database: dbName,
      latencyMs: Date.now() - startedAt,
      error: message,
    };
  }
}
