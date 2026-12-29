import {
  collectErrors,
  readEmail,
  readPassword,
  readString,
} from '../lib/validate.js';
import {
  loginUser,
  logoutUser,
  refreshAuthTokens,
  registerUser,
} from '../services/auth.service.js';

export async function register(req, res) {
  const errors = [];
  const name = readString(req.body?.name, 'name', errors, { min: 2, max: 120 });
  const email = readEmail(req.body?.email, errors);
  const password = readPassword(req.body?.password, errors);
  const role = readString(req.body?.role, 'role', errors, { min: 6, max: 7 });
  const specializationInput = req.body?.specialization;

  if (role && role !== 'PATIENT' && role !== 'DOCTOR') {
    errors.push('role must be PATIENT or DOCTOR');
  }

  let specialization = null;
  if (role === 'DOCTOR') {
    specialization = readString(specializationInput, 'specialization', errors, { min: 2, max: 120 });
  } else if (specializationInput !== undefined && specializationInput !== null && specializationInput !== '') {
    errors.push('specialization is only allowed when role is DOCTOR');
  }

  collectErrors(errors);

  const data = await registerUser({ name, email, password, role, specialization });
  res.status(201).json({
    success: true,
    message: 'Registered successfully',
    data,
  });
}

export async function login(req, res) {
  const errors = [];
  const email = readEmail(req.body?.email, errors);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) errors.push('password is required');
  collectErrors(errors);

  const data = await loginUser({ email, password });
  res.json({
    success: true,
    message: 'Logged in successfully',
    data,
  });
}

export async function refresh(req, res) {
  const errors = [];
  const refreshToken = readString(req.body?.refreshToken, 'refreshToken', errors, { min: 1, max: 2048 });
  collectErrors(errors);

  const data = await refreshAuthTokens(refreshToken);
  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data,
  });
}

export async function logout(req, res) {
  const errors = [];
  const refreshToken = readString(req.body?.refreshToken, 'refreshToken', errors, { min: 1, max: 2048 });
  collectErrors(errors);

  await logoutUser(refreshToken);
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
}
