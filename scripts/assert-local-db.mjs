import process from "node:process";
import "dotenv/config";

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

let databaseUrl;
try {
  databaseUrl = new URL(raw);
} catch {
  console.error("DATABASE_URL must be a valid PostgreSQL URL.");
  process.exit(1);
}

const allowedHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\//, ""));
const allowedDatabase = databaseName === "shopera_dev" || /^shopera_test(?:_|$)/.test(databaseName);

if (!allowedHosts.has(databaseUrl.hostname) || !allowedDatabase) {
  console.error("Blocked database command: only localhost databases named shopera_dev or shopera_test* are allowed.");
  console.error("This command cannot target staging or production. Use a separately reviewed workflow with explicit authorization.");
  process.exit(1);
}

console.log(`Local database target approved: ${databaseUrl.hostname}/${databaseName}`);
