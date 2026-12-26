import { app } from "./app";
import { env } from "./config/env";
import { initializeDatabase, pool } from "./config/db";

async function start(): Promise<void> {
  await initializeDatabase();
  app.listen(env.port, () => {
    console.log(`EventHive server running on port ${env.port}`);
  });
}

start().catch(async (error) => {
  console.error("Failed to start server");
  await pool.end();
  process.exit(1);
});
