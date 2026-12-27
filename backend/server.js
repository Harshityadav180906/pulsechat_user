import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';

import connectDB from './config/db.js';
import { UPLOADS_ROOT, ensureUploadDirs } from './utils/storage.js';
import { FOLLOW_POLICY } from './utils/followHelper.js';
import { registerSocketHandlers } from './socket/index.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import messageRoutes from './routes/messages.js';
import statusRoutes from './routes/status.js';
import groupRoutes from './routes/groups.js';
import notificationRoutes from './routes/notifications.js';

const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = CLIENT_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);

ensureUploadDirs();

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'PATCH'],
  },
  maxHttpBufferSize: 1e6,
});

app.set('io', io);
registerSocketHandlers(io);

// Core middleware
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static media files (local dev uploads; swap storage.js for Cloudinary/S3 in production)
app.use('/uploads', express.static(UPLOADS_ROOT));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    followPolicy: FOLLOW_POLICY,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/status', statusRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error.',
  });
});

// Start server after DB connection
const start = async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    console.log(`Allowed client origin(s): ${allowedOrigins.join(', ')}`);
    console.log(`Follow policy: ${FOLLOW_POLICY}`);
  });
};

start();
