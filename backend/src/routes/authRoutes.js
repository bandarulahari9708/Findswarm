import express from 'express';
import crypto from 'crypto';
import { getSupabaseClient } from '../utils/supabaseClient.js';

const router = express.Router();

// In-memory fallback map for offline/sandboxed tests when Supabase isn't reachable
const localUsers = new Map();

const BLOCKED_DUMMY_DOMAINS = new Set([
  'example.com',
  'example.org',
  'test.com',
  'fake.com',
  'invalid.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
]);

function getTokenSecret() {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    'findswarm-campus-auth-secret-key'
  );
}

function validateEmail(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  const regex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!regex.test(email)) {
    return { valid: false, error: 'Please enter a valid email address (e.g. name@gmail.com).' };
  }
  const domain = email.split('@')[1];
  if (BLOCKED_DUMMY_DOMAINS.has(domain)) {
    return {
      valid: false,
      error: `Dummy or disposable email domain (${domain}) is not allowed. Please use your valid email address.`,
    };
  }
  return { valid: true, email };
}

function validatePassword(password) {
  const pwd = String(password || '');
  if (pwd.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(pwd) || !/[a-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signSessionToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    fullName: user.full_name,
    campusId: user.campus_id || null,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    campusId: row.campus_id || null,
  };
}

async function findUserByEmail(email) {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('findswarm_users')
        .select('*')
        .eq('email', email)
        .maybeSingle();
      if (!error && data) return data;
    } catch {
      // Fall back to localUsers map
    }
  }
  return localUsers.get(email) || null;
}

async function saveUser(userRow) {
  localUsers.set(userRow.email, userRow);
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { error } = await sb
        .from('findswarm_users')
        .upsert(userRow, { onConflict: 'email' });
      if (error) throw error;
    } catch (err) {
      console.warn('[Auth] Supabase user save warning:', err?.message || err);
    }
  }
}

/**
 * POST /api/auth/signup
 */
router.post('/signup', async (req, res) => {
  try {
    const { fullName, campusId, email: rawEmail, password } = req.body || {};
    const name = String(fullName || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Full name is required.' });
    }

    const emailCheck = validateEmail(rawEmail);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error });
    }

    const pwdError = validatePassword(password);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const existing = await findUserByEmail(emailCheck.email);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const now = new Date().toISOString();
    const newUser = {
      id: `usr-${crypto.randomUUID()}`,
      email: emailCheck.email,
      full_name: name,
      campus_id: campusId ? String(campusId).trim() : null,
      password_hash: hashPassword(password),
      reset_token: null,
      reset_expires_at: null,
      created_at: now,
      updated_at: now,
    };

    await saveUser(newUser);
    const token = signSessionToken(newUser);

    return res.status(201).json({
      user: publicUser(newUser),
      token,
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email: rawEmail, password } = req.body || {};
    const emailCheck = validateEmail(rawEmail);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error });
    }
    if (!password) {
      return res.status(400).json({ error: 'Please enter your password.' });
    }

    const user = await findUserByEmail(emailCheck.email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signSessionToken(user);
    return res.json({
      user: publicUser(user),
      token,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

/**
 * POST /api/auth/forgot-password
 * Generates a 6-digit recovery code valid for 15 minutes with zero SMTP rate limits.
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email: rawEmail } = req.body || {};
    const emailCheck = validateEmail(rawEmail);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error });
    }

    const user = await findUserByEmail(emailCheck.email);
    if (!user) {
      return res.status(404).json({
        error: 'No registered account found for that email address. Please create an account first.',
      });
    }

    const resetCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const updated = {
      ...user,
      reset_token: resetCode,
      reset_expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    };
    await saveUser(updated);

    return res.json({
      ok: true,
      email: user.email,
      resetCode,
      expiresAt,
      message: `Recovery code issued for ${user.email}. Enter the 6-digit code below to set your new password.`,
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Failed to issue password recovery code.' });
  }
});

/**
 * POST /api/auth/reset-password
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { email: rawEmail, resetCode, newPassword } = req.body || {};
    const emailCheck = validateEmail(rawEmail);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error });
    }
    if (!resetCode || String(resetCode).trim().length !== 6) {
      return res.status(400).json({ error: 'Please enter the 6-digit recovery code.' });
    }

    const pwdError = validatePassword(newPassword);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const user = await findUserByEmail(emailCheck.email);
    if (!user || !user.reset_token || user.reset_token !== String(resetCode).trim()) {
      return res.status(400).json({ error: 'Invalid or expired recovery code.' });
    }

    if (user.reset_expires_at && new Date(user.reset_expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Recovery code has expired. Please request a new one.' });
    }

    const updated = {
      ...user,
      password_hash: hashPassword(newPassword),
      reset_token: null,
      reset_expires_at: null,
      updated_at: new Date().toISOString(),
    };
    await saveUser(updated);

    return res.json({
      ok: true,
      message: 'Password updated successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Failed to update password.' });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized or expired session.' });
  }

  return res.json({
    user: {
      id: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      campusId: payload.campusId,
    },
  });
});

export default router;
