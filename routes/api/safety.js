const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated, hasRole } = require('../../middleware/auth');
const engine = require('../../services/riskEvaluationEngine');

// Create vehicle safety inspection (Safety Officer only)
router.post('/inspections', isAuthenticated, hasRole(['safety_officer']), async (req, res) => {
  const { vehicle_id, checklist_result, overall_result, inspected_at } = req.body;
  
  if (!vehicle_id || !checklist_result || !overall_result || !inspected_at) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }
  
  try {
    const checklistStr = typeof checklist_result === 'string' ? checklist_result : JSON.stringify(checklist_result);
    
    await db.query(
      `INSERT INTO safety_inspections (vehicle_id, inspector_id, checklist_result, overall_result, inspected_at)
       VALUES (?, ?, ?, ?, ?)`,
      [vehicle_id, req.session.user.id, checklistStr, overall_result, inspected_at]
    );
    
    await engine.calculateRiskScores();
    
    return res.json({ success: true, message: 'Safety inspection recorded.' });
  } catch (err) {
    console.error('Error logging safety inspection:', err);
    return res.status(500).json({ success: false, error: 'Internal Database Error.' });
  }
});

// Update driver compliance (Safety Officer only)
router.post('/compliance', isAuthenticated, hasRole(['safety_officer']), async (req, res) => {
  const { driver_id, license_expiry, training_completed, compliance_expiry } = req.body;
  
  if (!driver_id || !license_expiry || !compliance_expiry) {
    return res.status(400).json({ success: false, error: 'Driver ID, license expiry, and compliance expiry are required.' });
  }
  
  try {
    const trainingVal = training_completed == '1' || training_completed === true || training_completed === 1 ? 1 : 0;
    
    await db.query(
      `UPDATE drivers 
       SET license_expiry = ?, training_completed = ?, compliance_expiry = ? 
       WHERE id = ?`,
      [license_expiry, trainingVal, compliance_expiry, driver_id]
    );
    
    await engine.calculateRiskScores();
    
    return res.json({ success: true, message: 'Driver compliance profile updated.' });
  } catch (err) {
    console.error('Error updating compliance:', err);
    return res.status(500).json({ success: false, error: 'Internal Database Error.' });
  }
});

// Log new incident (Safety Officer only)
router.post('/incidents', isAuthenticated, hasRole(['safety_officer']), async (req, res) => {
  const { vehicle_id, driver_id, description, severity, occurred_at } = req.body;
  
  if (!vehicle_id || !driver_id || !description || !severity || !occurred_at) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }
  
  try {
    await db.query(
      `INSERT INTO incidents (vehicle_id, driver_id, description, severity, occurred_at)
       VALUES (?, ?, ?, ?, ?)`,
      [vehicle_id, driver_id, description, severity, occurred_at]
    );
    
    await engine.calculateRiskScores();
    
    return res.json({ success: true, message: 'Incident logged and driver/vehicle risk re-evaluated.' });
  } catch (err) {
    console.error('Error logging incident:', err);
    return res.status(500).json({ success: false, error: 'Internal Database Error.' });
  }
});

module.exports = router;
