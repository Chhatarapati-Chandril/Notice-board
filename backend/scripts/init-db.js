import "dotenv/config";
import pg from "pg";
import { readFile } from "node:fs/promises";

const connectionString = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DIRECT_DATABASE_URL (the direct PostgreSQL connection URL)");
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  // Never overwrite an initialized DB. A partial/failed schema must be inspected.
  const { rows } = await client.query(
    "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
  );
  if (rows[0].count !== 0) throw new Error("Target is not empty; refusing to initialize it");
  await client.query(await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"));
  await client.query(await readFile(new URL("../sql/seed.sql", import.meta.url), "utf8"));
  console.log("Schema and initial categories created.");
} finally {
  await client.end();
}
