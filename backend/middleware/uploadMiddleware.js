import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_MIME_PREFIXES = ['video/', 'audio/'];
const ALLOWED_DOC_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.ppt',
  '.pptx',
  '.txt',
  '.rtf',
  '.md',
  '.odt',
  '.ods',
  '.odp',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeExt = path
      .extname(file.originalname || '')
      .replace(/[^a-zA-Z0-9.]/g, '')
      .toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `mm-${unique}${safeExt}`);
  },
});

const maxUploadMb = Math.max(10, Number(process.env.MAX_UPLOAD_MB) || 250);

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: maxUploadMb * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (
      ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p)) ||
      ALLOWED_DOC_EXTENSIONS.has(ext)
    ) {
      cb(null, true);
    } else {
      cb(
        new Error(
          'Unsupported file type. Please upload a supported video, audio, or document file.'
        )
      );
    }
  },
});
