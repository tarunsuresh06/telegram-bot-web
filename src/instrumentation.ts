// Runs once when the server starts. The bot repo owns the database schema, so
// refuse to serve against a database it has not migrated to the expected revision.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkSchemaRevision } = await import("./lib/db/check-revision");
  try {
    await checkSchemaRevision();
  } catch (error) {
    // Next would keep serving errors; exit so the container restarts and retries,
    // for example while PostgreSQL or the bot is still starting.
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
