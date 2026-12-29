import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { conflict, unauthorized } from '../lib/errors.js';
import { publicUser } from '../lib/mappers.js';

// Precomputed bcrypt hash used only to keep login timing similar when the email is unknown.
const DUMMY_HASH = '$2b$10$YhKDIIbcmNb17XBCThmi7eGSItf.XacaEWx/O4HnKu19ZX/f7k2vW';

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function toUtcDateTime(unixSeconds) {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 19).replace('T', ' ');
}

function signAccessToken(user) {
  return jwt.sign(
    { role: user.role, email: user.email, type: 'access' },
    env.jwt.accessSecret,
    { subject: String(user.id), expiresIn: env.jwt.accessExpiresIn },
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { type: 'refresh', jti: crypto.randomUUID() },
    env.jwt.refreshSecret,
    { subject: String(user.id), expiresIn: env.jwt.refreshExpiresIn },
  );
}

async function issueTokenPair(user, executor = pool) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);
  const decoded = jwt.decode(refreshToken);
  const expiresAt = toUtcDateTime(decoded.exp);

  await executor.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [user.id, tokenHash, expiresAt],
  );

  return { accessToken, refreshToken, tokenHash };
}

function buildAuthPayload(userRow, { accessToken, refreshToken }) {
  return {
    user: publicUser(userRow),
    accessToken,
    refreshToken,
    token: accessToken,
  };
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

    const [rows] = await connection.query(
      'SELECT id, name, email, role, specialization, created_at FROM users WHERE id = ?',
      [result.insertId],
    );

    const tokens = await issueTokenPair(rows[0], connection);
    await connection.commit();

    return buildAuthPayload(rows[0], tokens);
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

  const tokens = await issueTokenPair(user);
  return buildAuthPayload(user, tokens);
}

export async function refreshAuthTokens(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw unauthorized('Refresh token has expired');
    }
    throw unauthorized('Invalid refresh token');
  }

  const userId = Number(payload.sub);
  if (payload.type !== 'refresh' || !Number.isInteger(userId) || userId <= 0) {
    throw unauthorized('Invalid refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const connection = await pool.getConnection();
  let committed = false;

  try {
    await connection.beginTransaction();

    const [tokenRows] = await connection.query(
      `SELECT id, user_id, token_hash, revoked_at,
              (expires_at <= UTC_TIMESTAMP()) AS is_expired
       FROM refresh_tokens
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    const stored = tokenRows[0];

    if (!stored || stored.user_id !== userId) {
      throw unauthorized('Invalid refresh token');
    }

    if (stored.revoked_at !== null) {
      // Reuse detected: revoke every active refresh token for this user and commit before returning 401.
      await connection.query(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP()
         WHERE user_id = ? AND revoked_at IS NULL`,
        [stored.user_id],
      );
      await connection.commit();
      committed = true;
      throw unauthorized('Refresh token reuse detected. All sessions have been revoked. Please log in again.');
    }

    if (Number(stored.is_expired) === 1) {
      throw unauthorized('Refresh token has expired');
    }

    const [userRows] = await connection.query(
      `SELECT id, name, email, role, specialization, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    const user = userRows[0];

    if (!user) {
      await connection.query(
        'UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE id = ?',
        [stored.id],
      );
      await connection.commit();
      committed = true;
      throw unauthorized('Invalid refresh token');
    }

    const nextTokens = await issueTokenPair(user, connection);

    await connection.query(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP(), replaced_by_token_hash = ?
       WHERE id = ?`,
      [nextTokens.tokenHash, stored.id],
    );

    await connection.commit();
    committed = true;

    return buildAuthPayload(user, nextTokens);
  } catch (error) {
    if (!committed) {
      await connection.rollback();
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function logoutUser(refreshToken) {
  const tokenHash = hashToken(refreshToken);
  await pool.query(
    `UPDATE refresh_tokens
     SET revoked_at = UTC_TIMESTAMP()
     WHERE token_hash = ? AND revoked_at IS NULL`,
    [tokenHash],
  );
}
