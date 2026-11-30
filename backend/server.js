const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const dashboardRoutes = require('./routes/dashboard');
const announcementsRoutes = require('./routes/announcements');
const eventsRoutes = require('./routes/events');
const lostFoundRoutes = require('./routes/lostFound');
const issuesRoutes = require('./routes/issues');
const aiRoutes = require('./routes/ai');

const app = express();
const PORT = Number(process.env.PORT) || 5001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Clear, concise request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (req.originalUrl.startsWith('/api')) {
      const ms = Date.now() - start;
      console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
    }
  });
  next();
});

function getDbStateLabel() {
  const uri = process.env.MONGO_URI ? process.env.MONGO_URI.trim() : '';
  if (!uri || uri.includes('<username>') || uri.includes('<cluster-url>')) {
    return 'not_configured';
  }
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'disconnected';
}

// Health check endpoint (always available even if DB is disconnected)
app.get('/api/health', (req, res) => {
  const dbStatus = getDbStateLabel();
  const aiConfigured = aiRoutes.isGeminiConfigured();

  res.status(200).json({
    status: 'ok',
    service: 'CampusPulse API',
    port: PORT,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      connected: dbStatus === 'connected',
      name: dbStatus === 'connected' ? mongoose.connection.name : null,
    },
    ai: {
      configured: aiConfigured,
      model: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    },
  });
});

// API Routes
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/lost-found', lostFoundRoutes);
app.use('/api/issues', issuesRoutes);
app.use('/api/ai', aiRoutes);

// API 404 handler
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Serve frontend static assets from ../frontend
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages[0] || 'Validation failed.', details: messages });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format.' });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  res.status(err.status || 500).json({
    error: err.message || 'An unexpected internal server error occurred.',
  });
});

async function connectDatabase() {
  const uri = process.env.MONGO_URI ? process.env.MONGO_URI.trim() : '';
  if (!uri || uri.includes('<username>') || uri.includes('<cluster-url>')) {
    console.warn(
      '[DB] MONGO_URI is not configured in backend/.env. Server running without database connection.'
    );
    return;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
    });
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  } catch (err) {
    console.error('[DB] Initial MongoDB connection failed:', err.message);
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[DB] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[DB] MongoDB reconnected.');
});

const server = app.listen(PORT, () => {
  console.log(`[Server] CampusPulse backend listening on http://localhost:${PORT}`);
  console.log(
    `[AI] Gemini AI Summarizer: ${
      aiRoutes.isGeminiConfigured() ? 'Configured' : 'Not configured (GEMINI_API_KEY missing)'
    }`
  );
  connectDatabase();
});

process.on('SIGINT', async () => {
  console.log('\n[Server] Shutting down gracefully...');
  await mongoose.connection.close().catch(() => {});
  server.close(() => process.exit(0));
});
