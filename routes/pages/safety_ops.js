const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated, hasRole } = require('../../middleware/auth');

const checkRole = hasRole(['safety_officer', 'management']);

router.get('/record-inspection', isAuthenticated, checkRole, async (req, res) => {
  try {
    const [vehicles] = await db.query('SELECT id, plate_number, model FROM vehicles ORDER BY plate_number');
    res.render('dashboards/safety_form_inspection', { user: req.session.user, vehicles, title: 'Record Inspection' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/update-compliance', isAuthenticated, checkRole, async (req, res) => {
  try {
    const [driverCompliance] = await db.query(`
      SELECT d.*, u.name, u.email 
      FROM drivers d 
      JOIN users u ON u.id = d.user_id 
      ORDER BY u.name
    `);
    res.render('dashboards/safety_form_compliance', { user: req.session.user, driverCompliance, title: 'Update Compliance' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

router.get('/log-incident', isAuthenticated, checkRole, async (req, res) => {
  try {
    const [vehicles] = await db.query('SELECT id, plate_number, model FROM vehicles ORDER BY plate_number');
    const [drivers] = await db.query(`
      SELECT d.id, u.name, d.license_number 
      FROM drivers d 
      JOIN users u ON u.id = d.user_id 
      ORDER BY u.name
    `);
    res.render('dashboards/safety_form_incident', { user: req.session.user, vehicles, drivers, title: 'Log Incident' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
