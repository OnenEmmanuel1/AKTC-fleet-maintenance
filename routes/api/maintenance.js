const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated, hasRole } = require('../../middleware/auth');
const engine = require('../../services/riskEvaluationEngine');
const scheduler = require('../../scheduler');

// Log new maintenance record (Maintenance Officer only)
router.post('/', isAuthenticated, hasRole(['maintenance_officer']), async (req, res) => {
  const { vehicle_id, service_type, cost, serviced_at, next_due_at } = req.body;
  
  if (!vehicle_id || !service_type || !cost || !serviced_at || !next_due_at) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }
  
  try {
    // 1. Insert record
    await db.query(
      `INSERT INTO maintenance_records (vehicle_id, service_type, cost, serviced_at, next_due_at)
       VALUES (?, ?, ?, ?, ?)`,
      [vehicle_id, service_type, parseFloat(cost), serviced_at, next_due_at]
    );
    
    // 2. Re-evaluate alerts
    await scheduler.runScheduledChecks();
    
    // 3. Recalculate risk scores
    await engine.calculateRiskScores();
    
    return res.json({ success: true, message: 'Maintenance record saved and system alerts updated.' });
  } catch (err) {
    console.error('Error logging maintenance record:', err);
    return res.status(500).json({ success: false, error: 'Internal Database Error.' });
  }
});

// Get active alerts (Maintenance Officer + Management)
router.get('/alerts', isAuthenticated, hasRole(['maintenance_officer', 'management']), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.*, v.plate_number, v.model 
      FROM maintenance_alerts a 
      JOIN vehicles v ON v.id = a.vehicle_id 
      WHERE a.status IN ('upcoming', 'overdue') 
      ORDER BY a.created_at DESC
    `);
    return res.json({ success: true, alerts: rows });
  } catch (err) {
    console.error('Error fetching alerts:', err);
    return res.status(500).json({ success: false, error: 'Internal Database Error.' });
  }
});

module.exports = router;
