import path from 'node:path';

export const MAX_REPORT_BYTES = 5 * 1024 * 1024;

const ALLOWED = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

export function reportFileError(originalName, mimeType) {
  const ext = path.extname(originalName || '').toLowerCase();
  const expectedMime = ALLOWED[ext];
  if (!expectedMime) {
    return 'Only PDF, JPG, JPEG, and PNG files are allowed';
  }
  if (mimeType !== expectedMime) {
    return 'File type does not match the file extension';
  }
  return null;
}

export function safeStoredName(storedName) {
  if (!storedName || storedName.includes('/') || storedName.includes('\\') || storedName.includes('..')) {
    return null;
  }
  return storedName;
}
