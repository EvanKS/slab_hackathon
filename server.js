import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { 
  auditSubscription as auditYoutube, 
  startCancellation as startCancelYoutube, 
  resumeCancellation as resumeCancelYoutube 
} from './backend/youtube/youtube_agent.js';
import { 
  auditSubscription as auditHotstar, 
  startCancellation as startCancelHotstar, 
  resumeCancellation as resumeCancelHotstar 
} from './backend/hotstar/hotstar_agent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Parse incoming JSON requests
app.use(express.json());

// Enable CORS for all origins
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Serve frontend static files
app.use(express.static(join(__dirname, 'frontend')));

// Request logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ==========================================
// YouTube Endpoints
// ==========================================

app.get('/audit', (req, res) => {
  try {
    const result = auditYoutube();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /audit:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred during YouTube subscription audit.'
    });
  }
});

app.post('/start-cancel', (req, res) => {
  try {
    const result = startCancelYoutube();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /start-cancel:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while starting YouTube cancellation.'
    });
  }
});

app.post('/resume', (req, res) => {
  try {
    const { decision } = req.body || {};

    if (!decision) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required field "decision" in request body. Expected "keep_subscription", "accept_offer", or "confirm_cancel".'
      });
    }

    const validDecisions = ['keep_subscription', 'accept_offer', 'confirm_cancel'];
    if (!validDecisions.includes(decision)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid decision "${decision}". Valid options are: "keep_subscription", "accept_offer", "confirm_cancel".`
      });
    }

    const result = resumeCancelYoutube(decision);
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /resume:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while resuming YouTube cancellation.'
    });
  }
});

// ==========================================
// JioHotstar / Hotstar Endpoints
// ==========================================

app.get(['/hotstar/audit', '/jiohotstar/audit'], (req, res) => {
  try {
    const result = auditHotstar();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /hotstar/audit:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred during JioHotstar subscription audit.'
    });
  }
});

app.post(['/hotstar/start-cancel', '/jiohotstar/start-cancel'], (req, res) => {
  try {
    const result = startCancelHotstar();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /hotstar/start-cancel:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while starting JioHotstar cancellation.'
    });
  }
});

app.post(['/hotstar/resume', '/jiohotstar/resume'], (req, res) => {
  try {
    const { decision } = req.body || {};

    if (!decision) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required field "decision" in request body. Expected "keep_subscription", "accept_offer", or "confirm_cancel".'
      });
    }

    const validDecisions = ['keep_subscription', 'accept_offer', 'confirm_cancel'];
    if (!validDecisions.includes(decision)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid decision "${decision}". Valid options are: "keep_subscription", "accept_offer", "confirm_cancel".`
      });
    }

    const result = resumeCancelHotstar(decision);
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /hotstar/resume:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while resuming JioHotstar cancellation.'
    });
  }
});

// Fallback to index.html for SPA routes
app.use((req, res) => {
  res.sendFile(join(__dirname, 'frontend', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    status: 'error',
    message: err.message || 'Internal server error.'
  });
});

// Start listening
app.listen(PORT, () => {
  console.log(`SubSense Dashboard & Agent Server running at http://localhost:${PORT}`);
  console.log(`- Web UI: http://localhost:${PORT}`);
  console.log(`- YouTube Endpoints: /audit, /start-cancel, /resume`);
  console.log(`- JioHotstar Endpoints: /hotstar/audit, /hotstar/start-cancel, /hotstar/resume`);
});
