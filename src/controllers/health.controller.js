import { checkDatabaseHealth } from '../services/health.service.js';

export async function getHealth(req, res) {
  try {
    await checkDatabaseHealth();
    res.status(200).json({ success: true, message: 'Clinic API is healthy' });
  } catch {
    res.status(503).json({ success: false, message: 'Service unavailable: database is unreachable' });
  }
}
