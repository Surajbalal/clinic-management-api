import { pool } from '../config/db.js';
import { statusChangeError } from '../domain/appointmentRules.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { APPOINTMENT_SELECT, publicAppointment } from '../lib/mappers.js';
import { sendMail } from './mailer.js';

export async function loadAppointment(id) {
  const [rows] = await pool.query(`${APPOINTMENT_SELECT} WHERE a.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

function assertParticipant(appointment, user) {
  const isPatient = user.role === 'PATIENT' && appointment.patient_id === user.id;
  const isDoctor = user.role === 'DOCTOR' && appointment.doctor_id === user.id;
  if (!isPatient && !isDoctor) {
    throw forbidden('You can access only your own appointments');
  }
}

export async function createAppointment(patientId, { doctorId, appointmentDate, reason }) {
  const [doctors] = await pool.query(
    `SELECT id, name, email FROM users WHERE id = ? AND role = 'DOCTOR' LIMIT 1`,
    [doctorId],
  );
  if (doctors.length === 0) {
    throw notFound('Doctor not found');
  }

  const [result] = await pool.query(
    `INSERT INTO appointments (patient_id, doctor_id, appointment_date, reason, status)
     VALUES (?, ?, ?, ?, 'REQUESTED')`,
    [patientId, doctorId, appointmentDate, reason],
  );

  const appointment = await loadAppointment(result.insertId);
  const [patients] = await pool.query('SELECT name FROM users WHERE id = ?', [patientId]);

  await sendMail({
    to: doctors[0].email,
    subject: 'New appointment request',
    text: [
      `Hello ${doctors[0].name},`,
      '',
      `${patients[0].name} requested an appointment on ${appointmentDate}.`,
      `Reason: ${reason}`,
      `Appointment id: ${appointment.id}`,
    ].join('\n'),
  });

  return publicAppointment(appointment);
}

export async function listAppointments(user) {
  const column = user.role === 'PATIENT' ? 'a.patient_id' : 'a.doctor_id';
  const [rows] = await pool.query(
    `${APPOINTMENT_SELECT}
     WHERE ${column} = ?
     ORDER BY a.appointment_date DESC, a.id DESC`,
    [user.id],
  );

  return rows.map(publicAppointment);
}

export async function getAppointmentById(id, user) {
  const appointment = await loadAppointment(id);
  if (!appointment) throw notFound('Appointment not found');
  assertParticipant(appointment, user);
  return publicAppointment(appointment);
}

export async function updateAppointmentStatus(id, nextStatus, user) {
  if (user.role !== 'DOCTOR') {
    throw forbidden('Patients cannot change appointment status');
  }

  const connection = await pool.getConnection();
  let previousStatus;

  try {
    await connection.beginTransaction();

    const [locked] = await connection.query(
      'SELECT id, patient_id, doctor_id, status FROM appointments WHERE id = ? FOR UPDATE',
      [id],
    );
    if (locked.length === 0) throw notFound('Appointment not found');
    if (locked[0].doctor_id !== user.id) {
      throw forbidden('Only the assigned doctor can update this appointment');
    }

    const [noteRows] = await connection.query(
      'SELECT COUNT(*) AS note_count FROM doctor_notes WHERE appointment_id = ?',
      [id],
    );
    const noteCount = Number(noteRows[0].note_count);
    const ruleError = statusChangeError(locked[0].status, nextStatus, noteCount);
    if (ruleError) throw badRequest(ruleError);

    previousStatus = locked[0].status;
    await connection.query(
      'UPDATE appointments SET status = ? WHERE id = ?',
      [nextStatus, id],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const appointment = await loadAppointment(id);

  if (nextStatus === 'ACCEPTED' || nextStatus === 'REJECTED') {
    const verb = nextStatus === 'ACCEPTED' ? 'accepted' : 'rejected';
    await sendMail({
      to: appointment.patient_email,
      subject: `Appointment ${verb}`,
      text: [
        `Hello ${appointment.patient_name},`,
        '',
        `Dr. ${appointment.doctor_name} has ${verb} your appointment on ${appointment.appointment_date}.`,
        `Previous status: ${previousStatus}`,
        `Current status: ${nextStatus}`,
      ].join('\n'),
    });
  }

  return publicAppointment(appointment);
}
