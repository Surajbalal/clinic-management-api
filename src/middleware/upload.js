import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest } from '../lib/errors.js';
import { MAX_REPORT_BYTES, reportFileError } from '../domain/files.js';

export const uploadRoot = path.resolve(process.cwd(), env.uploadDir);

fs.mkdirSync(uploadRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadRoot),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

export const uploadReport = multer({
  storage,
  limits: { fileSize: MAX_REPORT_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const error = reportFileError(file.originalname, file.mimetype);
    if (error) {
      cb(badRequest(error));
      return;
    }
    cb(null, true);
  },
}).single('file');

export function handleReportUpload(req, res, next) {
  uploadReport(req, res, async (error) => {
    if (error) {
      if (req.file?.filename) {
        await fsp.unlink(path.join(uploadRoot, req.file.filename)).catch(() => {});
      }
      next(error);
      return;
    }
    next();
  });
}
