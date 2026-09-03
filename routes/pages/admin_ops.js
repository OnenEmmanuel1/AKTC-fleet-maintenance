const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated, hasRole } = require('../../middleware/auth');

const checkRole = hasRole(['management']);

router.get('/add-vehicle', isAuthenticated, checkRole, (req, res) => {
  res.render('dashboards/admin_form_vehicle', { user: req.session.user, title: 'Register Vehicle' });
});

router.get('/add-driver', isAuthenticated, checkRole, async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT u.id, u.name, u.email
      FROM users u
      LEFT JOIN drivers d ON u.id = d.user_id
      WHERE u.role = 'driver' AND d.id IS NULL
      ORDER BY u.name
    `);
    const [vehicles] = await db.query(`
      SELECT id, plate_number, model
      FROM vehicles
      ORDER BY plate_number
    `);
    res.render('dashboards/admin_form_driver', { user: req.session.user, users, vehicles, title: 'Register Driver' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
