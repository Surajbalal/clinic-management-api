import { checkDatabaseHealth } from '../services/health.service.js';

export async function getHealth(req, res) {
  await checkDatabaseHealth();
  res.json({ success: true, message: 'Clinic API is healthy' });
}
