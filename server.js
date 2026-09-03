const express = require('express');
const session = require('express-session');
const path = require('path');
const cron = require('node-cron');
const db = require('./config/db');
const engine = require('./services/riskEvaluationEngine');
const scheduler = require('./scheduler');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session middleware configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'aktc_fleetguard_secret_key_1298471923',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 2, // 2 Hours
    secure: false, // Set to true if deploying behind HTTPS
    httpOnly: true
  }
}));

// Set EJS templating view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Mount routes
// 1. Page routes
const pageAuthRouter = require('./routes/pages/auth');
const pageDashboardRouter = require('./routes/pages/dashboard');
const pageEntitiesRouter = require('./routes/pages/entities');
const pageSafetyOpsRouter = require('./routes/pages/safety_ops');
const pageAdminOpsRouter = require('./routes/pages/admin_ops');
app.use('/', pageAuthRouter);
app.use('/', pageDashboardRouter);
app.use('/', pageEntitiesRouter);
app.use('/safety-ops', pageSafetyOpsRouter);
app.use('/admin-ops', pageAdminOpsRouter);

// 2. API routes
const apiAuthRouter = require('./routes/api/auth');
const apiMaintRouter = require('./routes/api/maintenance');
const apiSafetyRouter = require('./routes/api/safety');
const apiReportsRouter = require('./routes/api/reports');
const apiEngineRouter = require('./routes/api/engine');
app.use('/api/auth', apiAuthRouter);
app.use('/api/maintenance', apiMaintRouter);
app.use('/api/safety', apiSafetyRouter);
app.use('/api/reports', apiReportsRouter);
app.use('/api/engine', apiEngineRouter);

// 404 Route handler for pages
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({ success: false, error: 'Resource not found.' });
  }
  res.status(404).send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Page Not Found</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
        .error-container { background: white; padding: 2.5rem; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center; max-width: 450px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
        h1 { color: #0f172a; font-size: 1.75rem; margin-top: 0; }
        p { color: #64748b; font-size: 0.95rem; line-height: 1.5; margin-bottom: 2rem; }
        .btn { background: #2563eb; color: white; padding: 0.75rem 1.5rem; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 0.9rem; }
        .btn:hover { background: #1d4ed8; }
      </style>
    </head>
    <body>
      <div class="error-container">
        <h1>404 - Page Not Found</h1>
        <p>The page you are trying to visit does not exist. It may have been moved or removed.</p>
        <a href="/dashboard" class="btn">Back to Dashboard</a>
      </div>
    </body>
    </html>
  `);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server exception:', err);
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(500).json({ success: false, error: 'Internal server error.' });
  }
  res.status(500).send('<h3>Internal Server Error. Please contact systems administrator.</h3>');
});

// Test DB Connection on launch and initialize calculations
async function startServer() {
  try {
    const conn = await db.getConnection();
    console.log('Successfully established connection to MySQL pool.');
    conn.release();

    // Trigger initial alerts verification and risk calculations on startup
    console.log('Initializing start-up fleet alerts verification...');
    await scheduler.runScheduledChecks();
    console.log('Calculating initial composite safety risk evaluations...');
    await engine.calculateRiskScores();
    console.log('Fleet evaluation engine ready.');

    // Configure cron schedule (Daily alert & risk scanning - Midnight 00:00)
    cron.schedule('0 0 * * *', async () => {
      console.log('Running scheduled daily maintenance alert verification...');
      try {
        await scheduler.runScheduledChecks();
        await engine.calculateRiskScores();
        console.log('Daily fleet safety scans completed.');
      } catch (cronErr) {
        console.error('Cron job error during scheduled scan:', cronErr);
      }
    });

    app.listen(PORT, () => {
      console.log(`AKTCFleetGuard server running on: http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('CRITICAL: Server initialization failed to connect to MySQL:', err);
    process.exit(1);
  }
}

startServer();
// Trigger nodemon restart
