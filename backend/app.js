
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import { seedDemoUser } from './services/seedDemoUser.js';
import { recoverInterruptedJobs } from './services/processing/processingWorker.js';
import UserSession from './models/UserSession.js';
import authRoutes from './routes/authRoutes.js';
import recordingsRoutes from './routes/recordingsRoutes.js';
import chatRoutes from './routes/chatRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from the single root .env file
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();

// Trust SnapDeploy reverse proxy
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;

app.use(helmet());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Health-check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'MinuteMind API',
    timestamp: new Date().toISOString(),
  });
});

// Authentication, Recordings, and MindChat routes
app.use('/api/auth', authRoutes);
app.use('/api/recordings', recordingsRoutes);
app.use('/api/chat', chatRoutes);

// Safe global error handler
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    const maxMb = Math.max(10, Number(process.env.MAX_UPLOAD_MB) || 250);
    return res.status(413).json({
      message: `Uploaded file exceeds the ${maxMb} MB limit.`,
    });
  }

  if (err?.message && err.message.includes('Unsupported file type')) {
    return res.status(400).json({
      message: err.message,
    });
  }

  console.error('Unhandled server error:', err?.message || err);

  return res.status(500).json({
    message: 'An unexpected server error occurred',
  });
});

async function startServer() {
  try {
    await connectDB();

    if (process.env.NODE_ENV !== 'production') {
      await UserSession.deleteMany({});
      console.log('Development sessions cleared on startup');
    }

    await seedDemoUser();
    await recoverInterruptedJobs();

    const server = app.listen(PORT, () => {
      console.log(`MinuteMind backend running on port ${PORT}`);
    });

    const shutdown = () => {
      server.close(() => process.exit(0));
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
