import { pool } from '../config/db.js';
import { doctorHasAcceptedOrCompleted } from '../lib/access.js';
import { forbidden, notFound } from '../lib/errors.js';
import { publicProfile } from '../lib/mappers.js';
import { listReportsByPatient } from './report.service.js';

const PROFILE_SELECT = `
  SELECT
    u.id AS user_id,
    u.name,
    u.email,
    p.date_of_birth,
    p.blood_group,
    p.allergies,
    p.updated_at
  FROM users u
  JOIN patient_profiles p ON p.user_id = u.id
  WHERE u.id = ? AND u.role = 'PATIENT'
`;

export async function getOwnProfile(patientId) {
  const [rows] = await pool.query(PROFILE_SELECT, [patientId]);
  if (rows.length === 0) throw notFound('Patient profile not found');
  return publicProfile(rows[0]);
}

export async function updateOwnProfile(patientId, { hasDob, dateOfBirth, hasBlood, bloodGroup, hasAllergies, allergies }) {
  const updates = [];
  const values = [];

  if (hasDob) {
    updates.push('date_of_birth = ?');
    values.push(dateOfBirth);
  }
  if (hasBlood) {
    updates.push('blood_group = ?');
    values.push(bloodGroup);
  }
  if (hasAllergies) {
    updates.push('allergies = ?');
    values.push(allergies);
  }
  values.push(patientId);

  await pool.query(
    `UPDATE patient_profiles SET ${updates.join(', ')} WHERE user_id = ?`,
    values,
  );

  const [rows] = await pool.query(PROFILE_SELECT, [patientId]);
  return publicProfile(rows[0]);
}

export async function getPatientProfileForDoctor(doctorId, patientId) {
  const allowed = await doctorHasAcceptedOrCompleted(doctorId, patientId);
  if (!allowed) {
    throw forbidden('You can view a patient profile only with an accepted or completed appointment');
  }

  const [rows] = await pool.query(PROFILE_SELECT, [patientId]);
  if (rows.length === 0) throw notFound('Patient not found');

  return publicProfile(rows[0]);
}

export async function listPatientReportsForDoctor(doctorId, patientId) {
  const allowed = await doctorHasAcceptedOrCompleted(doctorId, patientId);
  if (!allowed) {
    throw forbidden('You can view patient reports only with an accepted or completed appointment');
  }

  const [patient] = await pool.query(
    `SELECT id FROM users WHERE id = ? AND role = 'PATIENT' LIMIT 1`,
    [patientId],
  );
  if (patient.length === 0) throw notFound('Patient not found');

  return listReportsByPatient(patientId);
}
