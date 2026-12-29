import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, text }) {
  try {
    const mailer = getTransporter();
    if (!mailer) {
      console.warn(`[mail] SMTP is not configured. Skipped "${subject}" to ${to}`);
      return { delivered: false, skipped: true };
    }

    await mailer.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
    });
    return { delivered: true };
  } catch (error) {
    console.error(`[mail] Failed to send "${subject}" to ${to}: ${error.message}`);
    return { delivered: false, error: error.message };
  }
}
