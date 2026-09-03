const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated } = require('../../middleware/auth');

router.get('/vehicles', isAuthenticated, async (req, res) => {
  try {
    const [vehicles] = await db.query(`
      SELECT v.*, r.score as risk_score, r.riskCategory as risk_category 
      FROM vehicles v 
      LEFT JOIN (
        SELECT vehicleId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY vehicleId ORDER BY calculatedAt DESC) as rn
        FROM risk_scores WHERE vehicleId IS NOT NULL
      ) r ON r.vehicleId = v.id AND r.rn = 1
      ORDER BY v.plate_number
    `);
    res.render('dashboards/vehicles_list', { user: req.session.user, title: 'Vehicles', data: vehicles });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/drivers', isAuthenticated, async (req, res) => {
  try {
    const [drivers] = await db.query(`
      SELECT d.*, u.name, u.email, r.score as risk_score, r.riskCategory as risk_category 
      FROM drivers d 
      JOIN users u ON u.id = d.user_id 
      LEFT JOIN (
        SELECT driverId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY driverId ORDER BY calculatedAt DESC) as rn
        FROM risk_scores WHERE driverId IS NOT NULL
      ) r ON r.driverId = d.id AND r.rn = 1
      ORDER BY u.name
    `);
    res.render('dashboards/drivers_list', { user: req.session.user, title: 'Drivers', data: drivers });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/maintenance', isAuthenticated, async (req, res) => {
  try {
    const [records] = await db.query(`
      SELECT m.*, v.plate_number, v.model 
      FROM maintenance_records m 
      JOIN vehicles v ON v.id = m.vehicle_id 
      ORDER BY m.serviced_at DESC
    `);
    res.render('dashboards/maintenance_list', { user: req.session.user, title: 'Maintenance Records', data: records });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/safety', isAuthenticated, async (req, res) => {
  try {
    const [inspections] = await db.query(`
      SELECT s.*, v.plate_number, v.model, u.name as inspector_name 
      FROM safety_inspections s 
      JOIN vehicles v ON v.id = s.vehicle_id 
      JOIN users u ON u.id = s.inspector_id 
      ORDER BY s.inspected_at DESC
    `);
    res.render('dashboards/safety_list', { user: req.session.user, title: 'Safety Inspections', data: inspections });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/incidents', isAuthenticated, async (req, res) => {
  try {
    const [incidents] = await db.query(`
      SELECT i.*, v.plate_number, u.name as driver_name 
      FROM incidents i 
      JOIN vehicles v ON v.id = i.vehicle_id 
      JOIN drivers d ON d.id = i.driver_id 
      JOIN users u ON u.id = d.user_id 
      ORDER BY i.occurred_at DESC
    `);
    res.render('dashboards/incidents_list', { user: req.session.user, title: 'Incident Reports', data: incidents });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/risk', isAuthenticated, async (req, res) => {
  try {
    const [risks] = await db.query(`
      SELECT r.*, v.plate_number, u.name as driver_name 
      FROM risk_scores r
      LEFT JOIN vehicles v ON r.vehicleId = v.id
      LEFT JOIN drivers d ON r.driverId = d.id
      LEFT JOIN users u ON d.user_id = u.id
      ORDER BY r.calculatedAt DESC
    `);
    res.render('dashboards/risk_list', { user: req.session.user, title: 'Risk History', data: risks });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
