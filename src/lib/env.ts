function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

export function getMysqlConfig() {
  const host = process.env.MYSQL_HOST?.trim() || "localhost";
  const port = Number(process.env.MYSQL_PORT?.trim() || "3306");
  const user = process.env.MYSQL_USER?.trim() || "root";
  const password = process.env.MYSQL_PASSWORD ?? "";
  const database = process.env.MYSQL_DATABASE?.trim() || "HostelLensDB";

  if (!Number.isFinite(port) || port <= 0) {
    throw new Error("Invalid MYSQL_PORT environment variable");
  }

  return { host, port, user, password, database };
}

export function getMongoConfig() {
  return {
    uri: requireEnv("MONGODB_URI"),
    dbName: process.env.MONGODB_DB_NAME?.trim() || "HostelLens",
  };
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured with at least 16 characters in production");
  }
  return "hostellens-dev-fallback-secret-change-me";
}
