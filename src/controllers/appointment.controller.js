import { forbidden } from '../lib/errors.js';
import {
  collectErrors,
  readDate,
  readId,
  readString,
  todayISO,
} from '../lib/validate.js';
import {
  createAppointment,
  getAppointmentById,
  listAppointments,
  updateAppointmentStatus,
} from '../services/appointment.service.js';
import { addAppointmentNote, listAppointmentNotes } from '../services/note.service.js';

export async function requestAppointment(req, res) {
  const errors = [];
  const doctorId = Number(req.body?.doctorId);
  if (!Number.isInteger(doctorId) || doctorId <= 0) {
    errors.push('doctorId must be a positive integer');
  }
  const appointmentDate = readDate(req.body?.appointmentDate, 'appointmentDate', errors);
  const reason = readString(req.body?.reason, 'reason', errors, { min: 3, max: 500 });
  if (appointmentDate && appointmentDate < todayISO()) {
    errors.push('appointmentDate cannot be in the past');
  }
  collectErrors(errors);

  const data = await createAppointment(req.user.id, { doctorId, appointmentDate, reason });
  res.status(201).json({
    success: true,
    message: 'Appointment requested',
    data,
  });
}

export async function getAppointments(req, res) {
  const data = await listAppointments(req.user);
  res.json({ success: true, data });
}

export async function getAppointment(req, res) {
  const id = readId(req.params.id, 'appointment id');
  const data = await getAppointmentById(id, req.user);
  res.json({ success: true, data });
}

export async function changeAppointmentStatus(req, res) {
  if (req.user.role !== 'DOCTOR') {
    throw forbidden('Patients cannot change appointment status');
  }

  const id = readId(req.params.id, 'appointment id');
  const errors = [];
  const nextStatus = readString(req.body?.status, 'status', errors, { min: 8, max: 9 });
  collectErrors(errors);

  const data = await updateAppointmentStatus(id, nextStatus, req.user);
  res.json({
    success: true,
    message: `Appointment marked ${nextStatus}`,
    data,
  });
}

export async function createNote(req, res) {
  const id = readId(req.params.id, 'appointment id');
  const errors = [];
  const content = readString(req.body?.content, 'content', errors, { min: 1, max: 5000 });
  collectErrors(errors);

  const data = await addAppointmentNote(id, req.user.id, content);
  res.status(201).json({
    success: true,
    message: 'Note added',
    data,
  });
}

export async function getNotes(req, res) {
  const id = readId(req.params.id, 'appointment id');
  const data = await listAppointmentNotes(id, req.user);
  res.json({ success: true, data });
}
