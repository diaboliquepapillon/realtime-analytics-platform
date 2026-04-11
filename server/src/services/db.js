import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createPool(databaseUrl, log) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 10_000,
  });

  pool.on("error", (err) => {
    log.error({ err }, "Postgres pool error");
  });

  return pool;
}

export async function applySchema(pool, log) {
  const schemaPath = path.join(__dirname, "..", "..", "db", "schema.sql");
  const sql = await fs.readFile(schemaPath, "utf8");
  await pool.query(sql);
  log.info("Database schema ensured");
}
