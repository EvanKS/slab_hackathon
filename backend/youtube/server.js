import express from 'express';
import { 
  auditSubscription, 
  startCancellation, 
  resumeCancellation 
} from './agents/youtube_agent.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Parse incoming JSON requests
app.use(express.json());

// Request logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * GET /audit
 * Navigates to the YouTube Premium page and returns plan name, price, and renewal date.
 */
app.get('/audit', (req, res) => {
  try {
    const result = auditSubscription();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /audit:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred during subscription audit.'
    });
  }
});

/**
 * POST /start-cancel
 * Clicks through to the cancel flow, submits cancellation reason, and checks for retention offers.
 */
app.post('/start-cancel', (req, res) => {
  try {
    const result = startCancellation();
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /start-cancel:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while starting cancellation.'
    });
  }
});

/**
 * POST /resume
 * Accepts a JSON body with { "decision": "keep_subscription" | "accept_offer" | "confirm_cancel" }
 * and executes that specific action.
 */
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

    const result = resumeCancellation(decision);
    res.status(200).json(result);
  } catch (error) {
    console.error('Error in /resume:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while resuming cancellation.'
    });
  }
});

// Global 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Endpoint ${req.method} ${req.url} not found.`
  });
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
  console.log(`SubSense YouTube Agent server running at http://localhost:${PORT}`);
});
