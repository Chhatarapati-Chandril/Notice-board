import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

// Use the Neon pooled URL for runtime queries. The URL must enable TLS
// for remote connections (Neon's console supplies the correct options).
const pool = new Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

// Handle errors from idle connections (including a serverless compute restart).
pool.on("error", (error) => {
  console.error("PostgreSQL idle connection error:", error.message);
});

export default pool;
