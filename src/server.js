import app from './app.js';
import { env } from './config/env.js';
import { testConnection } from './config/db.js';

async function startServer() {
  try {
    await testConnection();
    app.listen(env.port, () => {
      console.log(`Clinic API listening on port ${env.port}`);
    });
  } catch (error) {
    console.error('MySQL connection failed:', error.message);
    process.exit(1);
  }
}

startServer();