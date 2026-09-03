const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../../middleware/auth');
const engine = require('../../services/riskEvaluationEngine');
const scheduler = require('../../scheduler');

router.post('/recalculate', isAuthenticated, async (req, res) => {
  try {
    // 1. Re-evaluate maintenance alerts
    await scheduler.runScheduledChecks();
    
    // 2. Recalculate composite risk scores
    await engine.calculateRiskScores();
    
    return res.json({ success: true, message: 'Alerts and Risk Scores recalculated successfully.' });
  } catch (err) {
    console.error('Recalculation error:', err);
    return res.status(500).json({ success: false, error: 'Engine failed to recalculate. Check logs.' });
  }
});

module.exports = router;
