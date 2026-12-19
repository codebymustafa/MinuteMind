import express from 'express';
import {
  signup,
  login,
  logout,
  getCurrentUser,
} from '../controllers/authController.js';
import { authLimiter, requireAuth, verifyOrigin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyOrigin);
router.post('/signup', authLimiter, signup);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.get('/me', requireAuth, getCurrentUser);

export default router;
