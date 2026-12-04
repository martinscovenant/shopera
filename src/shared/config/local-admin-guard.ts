const LOCAL_DATABASE_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const LOCAL_DATABASE_NAMES = new Set(["shopera_dev"]);

export function assertLocalAdminAccess(): void {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("The Shopera admin preview is disabled outside local development until admin authentication is implemented.");
  }

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("Set DATABASE_URL to your local shopera_dev database before opening the admin preview.");
  }

  let databaseUrl: URL;
  try {
    databaseUrl = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL.");
  }

  const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\//, ""));
  if (!LOCAL_DATABASE_HOSTS.has(databaseUrl.hostname) || !LOCAL_DATABASE_NAMES.has(databaseName)) {
    throw new Error("The admin preview can only access a local shopera_dev database.");
  }
}
