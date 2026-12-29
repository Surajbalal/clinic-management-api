import { pool } from '../config/db.js';

export async function doctorHasAcceptedOrCompleted(doctorId, patientId) {
  const [rows] = await pool.query(
    `SELECT id
     FROM appointments
     WHERE doctor_id = ? AND patient_id = ? AND status IN ('ACCEPTED', 'COMPLETED')
     LIMIT 1`,
    [doctorId, patientId],
  );
  return rows.length > 0;
}
