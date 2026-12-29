import { pool } from '../config/db.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { publicNote } from '../lib/mappers.js';
import { loadAppointment } from './appointment.service.js';

async function loadNote(id) {
  const [rows] = await pool.query(
    `SELECT
       n.id,
       n.appointment_id,
       n.doctor_id,
       n.content,
       n.created_at,
       n.updated_at,
       u.name AS doctor_name,
       a.status AS appointment_status,
       a.patient_id
     FROM doctor_notes n
     JOIN users u ON u.id = n.doctor_id
     JOIN appointments a ON a.id = n.appointment_id
     WHERE n.id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

function assertCanMutate(user, note) {
  if (user.role === 'PATIENT') {
    throw forbidden('Patients cannot edit or delete doctor notes');
  }
  if (user.role !== 'DOCTOR' || note.doctor_id !== user.id) {
    throw forbidden('Only the doctor who wrote this note can change it');
  }
}

export async function addAppointmentNote(appointmentId, doctorId, content) {
  const appointment = await loadAppointment(appointmentId);
  if (!appointment) throw notFound('Appointment not found');
  if (appointment.doctor_id !== doctorId) {
    throw forbidden('Only the assigned doctor can add a note');
  }
  if (appointment.status !== 'ACCEPTED' && appointment.status !== 'COMPLETED') {
    throw badRequest('Notes can be added only after the appointment is accepted');
  }

  const [result] = await pool.query(
    'INSERT INTO doctor_notes (appointment_id, doctor_id, content) VALUES (?, ?, ?)',
    [appointmentId, doctorId, content],
  );

  const [rows] = await pool.query(
    `SELECT n.id, n.appointment_id, n.doctor_id, n.content, n.created_at, n.updated_at, u.name AS doctor_name
     FROM doctor_notes n
     JOIN users u ON u.id = n.doctor_id
     WHERE n.id = ?`,
    [result.insertId],
  );

  return publicNote(rows[0]);
}

export async function listAppointmentNotes(appointmentId, user) {
  const appointment = await loadAppointment(appointmentId);
  if (!appointment) throw notFound('Appointment not found');

  const isPatient = user.role === 'PATIENT' && appointment.patient_id === user.id;
  const isAuthorizedDoctor = user.role === 'DOCTOR' && appointment.doctor_id === user.id;
  if (!isPatient && !isAuthorizedDoctor) {
    throw forbidden('Only the patient and the authorized doctor can read these notes');
  }

  const [rows] = await pool.query(
    `SELECT n.id, n.appointment_id, n.doctor_id, n.content, n.created_at, n.updated_at, u.name AS doctor_name
     FROM doctor_notes n
     JOIN users u ON u.id = n.doctor_id
     WHERE n.appointment_id = ?
     ORDER BY n.created_at ASC, n.id ASC`,
    [appointmentId],
  );

  return rows.map(publicNote);
}

export async function updateNote(id, content, user) {
  const note = await loadNote(id);
  if (!note) throw notFound('Note not found');
  assertCanMutate(user, note);

  await pool.query('UPDATE doctor_notes SET content = ? WHERE id = ?', [content, id]);
  const updated = await loadNote(id);
  return publicNote(updated);
}

export async function deleteNote(id, user) {
  const note = await loadNote(id);
  if (!note) throw notFound('Note not found');
  assertCanMutate(user, note);

  if (note.appointment_status === 'COMPLETED') {
    const [countRows] = await pool.query(
      'SELECT COUNT(*) AS note_count FROM doctor_notes WHERE appointment_id = ?',
      [note.appointment_id],
    );
    if (Number(countRows[0].note_count) <= 1) {
      throw badRequest('A completed appointment must keep at least one doctor note');
    }
  }

  await pool.query('DELETE FROM doctor_notes WHERE id = ?', [id]);
}
