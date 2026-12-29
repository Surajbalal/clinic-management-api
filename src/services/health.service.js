import { pool } from '../config/db.js';

export async function checkDatabaseHealth() {
  await pool.query('SELECT 1');
}
