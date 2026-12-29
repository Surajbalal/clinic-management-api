import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../config/db.js';
import { doctorHasAcceptedOrCompleted } from '../lib/access.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { publicReport } from '../lib/mappers.js';
import { safeStoredName } from '../domain/files.js';
import { uploadRoot } from '../middleware/upload.js';

export async function loadReport(id) {
  const [rows] = await pool.query(
    `SELECT id, patient_id, title, original_name, stored_name, mime_type, size_bytes, created_at
     FROM medical_reports WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

async function assertCanRead(report, user) {
  if (user.role === 'PATIENT' && report.patient_id === user.id) return;
  if (user.role === 'DOCTOR' && await doctorHasAcceptedOrCompleted(user.id, report.patient_id)) return;
  throw forbidden('You are not allowed to access this report');
}

export function resolveStoredPath(storedName) {
  const safe = safeStoredName(storedName);
  if (!safe) throw badRequest('Stored file name is invalid');
  const full = path.resolve(uploadRoot, safe);
  if (!full.startsWith(uploadRoot + path.sep)) {
    throw badRequest('Stored file path is invalid');
  }
  return full;
}

export async function removeUploadedFile(filename) {
  if (!filename) return;
  await fs.unlink(path.join(uploadRoot, filename)).catch(() => {});
}

export async function createReport(patientId, title, file) {
  try {
    const [result] = await pool.query(
      `INSERT INTO medical_reports
        (patient_id, title, original_name, stored_name, mime_type, size_bytes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        patientId,
        title,
        file.originalname,
        file.filename,
        file.mimetype,
        file.size,
      ],
    );

    const report = await loadReport(result.insertId);
    return publicReport(report);
  } catch (error) {
    await removeUploadedFile(file.filename);
    throw error;
  }
}

export async function listReportsByPatient(patientId) {
  const [rows] = await pool.query(
    `SELECT id, patient_id, title, original_name, mime_type, size_bytes, created_at
     FROM medical_reports
     WHERE patient_id = ?
     ORDER BY created_at DESC, id DESC`,
    [patientId],
  );

  return rows.map(publicReport);
}

export async function getReportForDownload(id, user) {
  const report = await loadReport(id);
  if (!report) throw notFound('Report not found');
  await assertCanRead(report, user);

  const filePath = resolveStoredPath(report.stored_name);
  try {
    await fs.access(filePath);
  } catch {
    throw notFound('Stored file is missing');
  }

  return { filePath, originalName: report.original_name };
}

export async function deleteReport(id, patientId) {
  const report = await loadReport(id);
  if (!report) throw notFound('Report not found');
  if (report.patient_id !== patientId) {
    throw forbidden('You can delete only your own reports');
  }

  await pool.query('DELETE FROM medical_reports WHERE id = ?', [id]);

  const filePath = resolveStoredPath(report.stored_name);
  await fs.unlink(filePath).catch((error) => {
    if (error.code !== 'ENOENT') {
      console.error(`Failed to delete stored report file ${report.stored_name}: ${error.message}`);
    }
  });
}
