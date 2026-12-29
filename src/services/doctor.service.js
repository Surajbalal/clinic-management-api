import { pool } from '../config/db.js';

export async function findDoctorsBySpecialization(specialization) {
  const [rows] = await pool.query(
    `SELECT id, name, email, role, specialization, created_at
     FROM users
     WHERE role = 'DOCTOR' AND LOWER(specialization) = LOWER(?)
     ORDER BY name ASC`,
    [specialization],
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    specialization: row.specialization,
  }));
}
