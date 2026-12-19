import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';
import { getSessionCookieOptions } from '../middleware/authMiddleware.js';

const ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours

async function createSessionAndToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  const sessionId = crypto.randomBytes(24).toString('hex');
  const now = Date.now();

  await UserSession.create({
    user: userId,
    sessionId,
    lastActivity: new Date(now),
    expiresAt: new Date(now + ABSOLUTE_TIMEOUT_MS),
  });

  return jwt.sign({ userId, sessionId }, secret, { expiresIn: '8h' });
}

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    isDemo: Boolean(user.isDemo),
  };
}

export async function signup(req, res) {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res
        .status(409)
        .json({ message: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      isDemo: false,
    });

    const token = await createSessionAndToken(user._id.toString());
    res.cookie('mm_token', token, getSessionCookieOptions());
    return res.status(201).json({ user: formatUser(user) });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Invalid registration details' });
    }
    return res.status(500).json({ message: 'Unable to complete registration' });
  }
}

export async function login(req, res) {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = await createSessionAndToken(user._id.toString());
    res.cookie('mm_token', token, getSessionCookieOptions());
    return res.status(200).json({ user: formatUser(user) });
  } catch {
    return res.status(500).json({ message: 'Unable to log in' });
  }
}

export async function logout(req, res) {
  try {
    const token = req.cookies?.mm_token;
    if (token && process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.sessionId) {
          await UserSession.deleteOne({ sessionId: decoded.sessionId });
        }
      } catch {
        // Token already invalid/expired; still clear cookie
      }
    }
  } finally {
    res.clearCookie('mm_token', getSessionCookieOptions());
  }
  return res.status(200).json({ message: 'Logged out successfully' });
}

export function getCurrentUser(req, res) {
  return res.status(200).json({ user: req.user });
}
