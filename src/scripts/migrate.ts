import { initializeDatabase, pool } from "../config/db";

initializeDatabase()
  .then(async () => {
    console.log("Database initialized successfully");
    await pool.end();
  })
  .catch(async (error) => {
    console.error("Database initialization failed");
    await pool.end();
    process.exit(1);
  });
