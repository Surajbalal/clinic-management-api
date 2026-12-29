import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { conflict, unauthorized } from '../lib/errors.js';
import { publicUser } from '../lib/mappers.js';

// Precomputed bcrypt hash used only to keep login timing similar when the email is unknown.
const DUMMY_HASH = '$2b$10$YhKDIIbcmNb17XBCThmi7eGSItf.XacaEWx/O4HnKu19ZX/f7k2vW';

function signToken(user) {
  return jwt.sign(
    { role: user.role, email: user.email },
    env.jwt.secret,
    { subject: String(user.id), expiresIn: env.jwt.expiresIn },
  );
}

export async function registerUser({ name, email, password, role, specialization }) {
  const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length > 0) {
    throw conflict('Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      `INSERT INTO users (name, email, password_hash, role, specialization)
       VALUES (?, ?, ?, ?, ?)`,
      [name, email, passwordHash, role, specialization],
    );

    if (role === 'PATIENT') {
      await connection.query(
        'INSERT INTO patient_profiles (user_id) VALUES (?)',
        [result.insertId],
      );
    }

    await connection.commit();

    const [rows] = await pool.query(
      'SELECT id, name, email, role, specialization, created_at FROM users WHERE id = ?',
      [result.insertId],
    );

    return {
      user: publicUser(rows[0]),
      token: signToken(rows[0]),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function loginUser({ email, password }) {
  const [rows] = await pool.query(
    `SELECT id, name, email, password_hash, role, specialization, created_at
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);

  if (!user || !matches) {
    throw unauthorized('Invalid email or password');
  }

  return {
    user: publicUser(user),
    token: signToken(user),
  };
}
