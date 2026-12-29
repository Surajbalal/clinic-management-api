import { collectErrors, readString } from '../lib/validate.js';
import { findDoctorsBySpecialization } from '../services/doctor.service.js';

export async function searchDoctors(req, res) {
  const errors = [];
  const specialization = readString(req.query.specialization, 'specialization', errors, { min: 2, max: 120 });
  collectErrors(errors);

  const data = await findDoctorsBySpecialization(specialization);
  res.json({ success: true, data });
}
