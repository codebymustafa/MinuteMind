import express from 'express';
import { sendChatMessage, getChatHistory } from '../controllers/chatController.js';
import { requireAuth, verifyOrigin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.use(verifyOrigin);

router.post('/message', sendChatMessage);
router.get('/history', getChatHistory);

export default router;
