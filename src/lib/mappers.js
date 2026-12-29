export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    specialization: row.specialization,
    createdAt: row.created_at,
  };
}

export function publicProfile(row) {
  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    dateOfBirth: row.date_of_birth,
    bloodGroup: row.blood_group,
    allergies: row.allergies,
    updatedAt: row.updated_at,
  };
}

export function publicAppointment(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    appointmentDate: row.appointment_date,
    reason: row.reason,
    status: row.status,
    patient: {
      id: row.patient_id,
      name: row.patient_name,
      email: row.patient_email,
    },
    doctor: {
      id: row.doctor_id,
      name: row.doctor_name,
      email: row.doctor_email,
      specialization: row.specialization,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function publicReport(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    title: row.title,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

export function publicNote(row) {
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const APPOINTMENT_SELECT = `
  SELECT
    a.id,
    a.patient_id,
    a.doctor_id,
    a.appointment_date,
    a.reason,
    a.status,
    a.created_at,
    a.updated_at,
    p.name AS patient_name,
    p.email AS patient_email,
    d.name AS doctor_name,
    d.email AS doctor_email,
    d.specialization
  FROM appointments a
  JOIN users p ON p.id = a.patient_id
  JOIN users d ON d.id = a.doctor_id
`;
