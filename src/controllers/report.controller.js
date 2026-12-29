import { collectErrors, readId, readString } from '../lib/validate.js';
import {
  createReport,
  deleteReport,
  getReportForDownload,
  listReportsByPatient,
  removeUploadedFile,
} from '../services/report.service.js';

export async function upload(req, res) {
  const errors = [];
  const title = readString(req.body?.title, 'title', errors, { min: 1, max: 200 });
  if (!req.file) errors.push('file is required');
  if (req.file && req.file.size === 0) errors.push('file must not be empty');

  if (errors.length > 0) {
    await removeUploadedFile(req.file?.filename);
    collectErrors(errors);
  }

  const data = await createReport(req.user.id, title, req.file);
  res.status(201).json({
    success: true,
    message: 'Report uploaded',
    data,
  });
}

export async function listMyReports(req, res) {
  const data = await listReportsByPatient(req.user.id);
  res.json({ success: true, data });
}

export async function downloadReport(req, res) {
  const id = readId(req.params.id, 'report id');
  const { filePath, originalName } = await getReportForDownload(id, req.user);
  res.download(filePath, originalName);
}

export async function removeReport(req, res) {
  const id = readId(req.params.id, 'report id');
  await deleteReport(id, req.user.id);
  res.json({ success: true, message: 'Report and stored file deleted' });
}
