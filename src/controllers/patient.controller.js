import {
  BLOOD_GROUPS,
  collectErrors,
  readDate,
  readId,
  readString,
  todayISO,
} from '../lib/validate.js';
import {
  getOwnProfile,
  getPatientProfileForDoctor,
  listPatientReportsForDoctor,
  updateOwnProfile,
} from '../services/patient.service.js';

export async function getMyProfile(req, res) {
  const data = await getOwnProfile(req.user.id);
  res.json({ success: true, data });
}

export async function updateMyProfile(req, res) {
  const body = req.body || {};
  const errors = [];
  const hasDob = Object.prototype.hasOwnProperty.call(body, 'dateOfBirth');
  const hasBlood = Object.prototype.hasOwnProperty.call(body, 'bloodGroup');
  const hasAllergies = Object.prototype.hasOwnProperty.call(body, 'allergies');

  if (!hasDob && !hasBlood && !hasAllergies) {
    errors.push('Provide at least one of dateOfBirth, bloodGroup, or allergies');
  }

  let dateOfBirth;
  if (hasDob) {
    if (body.dateOfBirth === null || body.dateOfBirth === '') {
      dateOfBirth = null;
    } else {
      dateOfBirth = readDate(body.dateOfBirth, 'dateOfBirth', errors);
      if (dateOfBirth && dateOfBirth >= todayISO()) {
        errors.push('dateOfBirth must be in the past');
      }
      if (dateOfBirth && dateOfBirth < '1900-01-01') {
        errors.push('dateOfBirth is too far in the past');
      }
    }
  }

  let bloodGroup;
  if (hasBlood) {
    if (body.bloodGroup === null || body.bloodGroup === '') {
      bloodGroup = null;
    } else if (typeof body.bloodGroup !== 'string' || !BLOOD_GROUPS.has(body.bloodGroup.trim().toUpperCase())) {
      errors.push('bloodGroup must be one of A+, A-, B+, B-, AB+, AB-, O+, O-');
    } else {
      bloodGroup = body.bloodGroup.trim().toUpperCase();
    }
  }

  let allergies;
  if (hasAllergies) {
    if (body.allergies === null || body.allergies === '') {
      allergies = null;
    } else {
      allergies = readString(body.allergies, 'allergies', errors, { min: 1, max: 2000 });
    }
  }

  collectErrors(errors);

  const data = await updateOwnProfile(req.user.id, {
    hasDob,
    dateOfBirth,
    hasBlood,
    bloodGroup,
    hasAllergies,
    allergies,
  });

  res.json({
    success: true,
    message: 'Profile updated',
    data,
  });
}

export async function getPatientProfile(req, res) {
  const patientId = readId(req.params.patientId, 'patientId');
  const data = await getPatientProfileForDoctor(req.user.id, patientId);
  res.json({ success: true, data });
}

export async function getPatientReports(req, res) {
  const patientId = readId(req.params.patientId, 'patientId');
  const data = await listPatientReportsForDoctor(req.user.id, patientId);
  res.json({ success: true, data });
}
