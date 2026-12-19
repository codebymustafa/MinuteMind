import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

export function verifyOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
  const origin = req.get('origin');
  if (origin && origin !== allowedOrigin) {
    return res.status(403).json({ message: 'Forbidden origin' });
  }
  return next();
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many authentication attempts. Please try again later.',
  },
});

export function getSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  // Browser-session cookie: no maxAge or expires so it does not persist across browser restarts
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  };
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.mm_token;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: 'Server configuration error' });
    }

    const decoded = jwt.verify(token, secret);
    if (!decoded.userId || !decoded.sessionId) {
      return res.status(401).json({ message: 'Invalid session token' });
    }

    const session = await UserSession.findOne({
      sessionId: decoded.sessionId,
      user: decoded.userId,
    });

    if (!session) {
      res.clearCookie('mm_token', getSessionCookieOptions());
      return res.status(401).json({ message: 'Session expired or logged out' });
    }

    const now = Date.now();
    const isAbsoluteExpired = now > new Date(session.expiresAt).getTime();
    const isInactiveExpired =
      now - new Date(session.lastActivity).getTime() > INACTIVITY_TIMEOUT_MS;

    if (isAbsoluteExpired || isInactiveExpired) {
      await UserSession.deleteOne({ _id: session._id });
      res.clearCookie('mm_token', getSessionCookieOptions());
      return res.status(401).json({ message: 'Session expired due to inactivity' });
    }

    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      await UserSession.deleteOne({ _id: session._id });
      res.clearCookie('mm_token', getSessionCookieOptions());
      return res.status(401).json({ message: 'Session is no longer valid' });
    }

    session.lastActivity = new Date(now);
    await session.save();

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      isDemo: Boolean(user.isDemo),
    };
    req.sessionId = decoded.sessionId;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
}
