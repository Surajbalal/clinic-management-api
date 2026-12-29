import { badRequest } from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const BLOOD_GROUPS = new Set(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

export function collectErrors(errors) {
  if (errors.length > 0) {
    throw badRequest('Validation failed', errors);
  }
}

export function readString(value, field, errors, { min = 1, max = 255, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push(`${field} is required`);
    return null;
  }
  if (typeof value !== 'string') {
    errors.push(`${field} must be a string`);
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    errors.push(`${field} must be between ${min} and ${max} characters`);
    return null;
  }
  return trimmed;
}

export function readEmail(value, errors) {
  const email = readString(value, 'email', errors, { min: 5, max: 255 });
  if (email && !EMAIL_RE.test(email)) {
    errors.push('email must be a valid email address');
    return null;
  }
  return email ? email.toLowerCase() : null;
}

export function readPassword(value, errors) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
    errors.push('password must be between 8 and 72 characters');
    return null;
  }
  return value;
}

export function readDate(value, field, errors, { required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push(`${field} is required`);
    return null;
  }
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    errors.push(`${field} must be a date in YYYY-MM-DD format`);
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year
    || parsed.getUTCMonth() !== month - 1
    || parsed.getUTCDate() !== day
  ) {
    errors.push(`${field} must be a valid calendar date`);
    return null;
  }
  return value;
}

export function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function readId(value, field = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`${field} must be a positive integer`);
  }
  return id;
}
