import express from 'express';
import {
  getRecordings,
  getRecordingById,
  createRecording,
  renameRecording,
  deleteRecording,
  downloadOriginalFile,
  downloadReportPdf,
  getRecordingProgress,
  retryRecording,
  cancelRecording,
} from '../controllers/recordingsController.js';
import { requireAuth, verifyOrigin } from '../middleware/authMiddleware.js';
import { uploadMedia } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.use(verifyOrigin);

router.get('/', getRecordings);
router.get('/:id', getRecordingById);
router.get('/:id/progress', getRecordingProgress);
router.get('/:id/download', downloadOriginalFile);
router.get('/:id/report/pdf', downloadReportPdf);
router.post('/', uploadMedia.single('media'), createRecording);
router.post('/:id/retry', retryRecording);
router.post('/:id/cancel', cancelRecording);
router.patch('/:id', renameRecording);
router.delete('/:id', deleteRecording);

export default router;
