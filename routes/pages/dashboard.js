const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated } = require('../../middleware/auth');

// Root redirect
router.get('/', (req, res) => {
  res.redirect('/dashboard');
});

// Dashboard dispatcher
router.get('/dashboard', isAuthenticated, async (req, res) => {
  const user = req.session.user;
  
  try {
    if (user.role === 'management') {
      // 1. Vehicles list with risk scores
      const [vehicles] = await db.query(`
        SELECT v.*, r.score as risk_score, r.riskCategory as risk_category 
        FROM vehicles v 
        LEFT JOIN (
          SELECT vehicleId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY vehicleId ORDER BY calculatedAt DESC) as rn
          FROM risk_scores WHERE vehicleId IS NOT NULL
        ) r ON r.vehicleId = v.id AND r.rn = 1
        ORDER BY COALESCE(r.score, 0) DESC
      `);
      
      // 2. Drivers list with risk scores
      const [drivers] = await db.query(`
        SELECT d.*, u.name, u.email, r.score as risk_score, r.riskCategory as risk_category 
        FROM drivers d 
        JOIN users u ON u.id = d.user_id 
        LEFT JOIN (
          SELECT driverId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY driverId ORDER BY calculatedAt DESC) as rn
          FROM risk_scores WHERE driverId IS NOT NULL
        ) r ON r.driverId = d.id AND r.rn = 1
        ORDER BY COALESCE(r.score, 0) DESC
      `);
      
      // 3. System statistics
      const [[{ overdue_count }]] = await db.query(
        "SELECT COUNT(*) as overdue_count FROM maintenance_alerts WHERE status = 'overdue'"
      );
      const [[{ upcoming_count }]] = await db.query(
        "SELECT COUNT(*) as upcoming_count FROM maintenance_alerts WHERE status = 'upcoming'"
      );
      const [[{ high_risk_vehicles }]] = await db.query(
        "SELECT COUNT(*) as high_risk_vehicles FROM (SELECT riskCategory, ROW_NUMBER() OVER(PARTITION BY vehicleId ORDER BY calculatedAt DESC) as rn FROM risk_scores WHERE vehicleId IS NOT NULL) r WHERE r.rn = 1 AND r.riskCategory = 'High'"
      );
      const [[{ high_risk_drivers }]] = await db.query(
        "SELECT COUNT(*) as high_risk_drivers FROM (SELECT riskCategory, ROW_NUMBER() OVER(PARTITION BY driverId ORDER BY calculatedAt DESC) as rn FROM risk_scores WHERE driverId IS NOT NULL) r WHERE r.rn = 1 AND r.riskCategory = 'High'"
      );
      const [[{ total_incidents }]] = await db.query(
        "SELECT COUNT(*) as total_incidents FROM incidents"
      );
      
      // 4. Chart Data (Monthly Maintenance Cost mapped to Revenue chart)
      const [chartData] = await db.query(`
        SELECT 
          DATE_FORMAT(serviced_at, '%b') as month,
          SUM(cost) as amount
        FROM maintenance_records
        GROUP BY MONTH(serviced_at), DATE_FORMAT(serviced_at, '%b')
        ORDER BY MONTH(serviced_at)
      `);
      
      // 5. Recent Activity Table
      const [recentActivity] = await db.query(`
        SELECT 
          'Maintenance' as type, 
          DATE_FORMAT(mr.serviced_at, '%b %d, %Y') as date, 
          v.plate_number as vehicle,
          mr.service_type as description, 
          mr.cost as amount, 
          CASE WHEN mr.serviced_at > CURDATE() THEN 'Pending' ELSE 'Confirmed' END as status
        FROM maintenance_records mr
        JOIN vehicles v ON v.id = mr.vehicle_id
        ORDER BY mr.serviced_at DESC LIMIT 5
      `);
      
      return res.render('dashboards/management', {
        user,
        vehicles,
        drivers,
        chartData,
        recentActivity,
        stats: {
          overdue_count,
          upcoming_count,
          high_risk_vehicles,
          high_risk_drivers,
          total_incidents
        }
      });
      
    } else if (user.role === 'maintenance_officer') {
      // 1. Active maintenance alerts
      const [alerts] = await db.query(`
        SELECT a.*, v.plate_number, v.model 
        FROM maintenance_alerts a 
        JOIN vehicles v ON v.id = a.vehicle_id 
        WHERE a.status IN ('upcoming', 'overdue') 
        ORDER BY a.status = 'overdue' DESC, a.created_at DESC
      `);
      
      // 2. All vehicles (for recording maintenance form dropdown)
      const [vehicles] = await db.query('SELECT id, plate_number, model FROM vehicles ORDER BY plate_number');
      
      // 3. Recent maintenance records
      const [records] = await db.query(`
        SELECT m.*, v.plate_number, v.model 
        FROM maintenance_records m 
        JOIN vehicles v ON v.id = m.vehicle_id 
        ORDER BY m.serviced_at DESC 
        LIMIT 20
      `);
      
      return res.render('dashboards/maintenance', {
        user,
        alerts,
        vehicles,
        records
      });
      
    } else if (user.role === 'safety_officer') {
      // 1. All vehicles (dropdowns)
      const [vehicles] = await db.query('SELECT id, plate_number, model FROM vehicles ORDER BY plate_number');
      
      // 2. All drivers (dropdowns)
      const [drivers] = await db.query(`
        SELECT d.id, u.name, d.license_number 
        FROM drivers d 
        JOIN users u ON u.id = d.user_id 
        ORDER BY u.name
      `);
      
      // 3. Recent safety inspections
      const [inspections] = await db.query(`
        SELECT s.*, v.plate_number, v.model, u.name as inspector_name 
        FROM safety_inspections s 
        JOIN vehicles v ON v.id = s.vehicle_id 
        JOIN users u ON u.id = s.inspector_id 
        ORDER BY s.inspected_at DESC 
        LIMIT 20
      `);
      
      // 4. Recent incidents
      const [incidents] = await db.query(`
        SELECT i.*, v.plate_number, u.name as driver_name 
        FROM incidents i 
        JOIN vehicles v ON v.id = i.vehicle_id 
        JOIN drivers d ON d.id = i.driver_id 
        JOIN users u ON u.id = d.user_id 
        ORDER BY i.occurred_at DESC 
        LIMIT 20
      `);
      
      // 5. Drivers list for compliance view
      const [driverCompliance] = await db.query(`
        SELECT d.*, u.name, u.email 
        FROM drivers d 
        JOIN users u ON u.id = d.user_id 
        ORDER BY u.name
      `);
      
      return res.render('dashboards/safety', {
        user,
        vehicles,
        drivers,
        inspections,
        incidents,
        driverCompliance
      });
      
    } else if (user.role === 'driver') {
      // 1. Fetch driver specific profile details
      const [driverRows] = await db.query(`
        SELECT d.*, u.name, u.email, r.score as risk_score, r.riskCategory as risk_category 
        FROM drivers d 
        JOIN users u ON u.id = d.user_id 
        LEFT JOIN (
          SELECT driverId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY driverId ORDER BY calculatedAt DESC) as rn
          FROM risk_scores WHERE driverId IS NOT NULL
        ) r ON r.driverId = d.id AND r.rn = 1
        WHERE u.id = ?
      `, [user.id]);
      
      if (driverRows.length === 0) {
        return res.status(404).send('Driver profile not found.');
      }
      const driver = driverRows[0];
      
      // 2. Fetch assigned vehicle detail
      let vehicle = null;
      if (driver.assigned_vehicle_id) {
        const [vehicleRows] = await db.query(`
          SELECT v.*, r.score as risk_score, r.riskCategory as risk_category 
          FROM vehicles v 
          LEFT JOIN (
            SELECT vehicleId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY vehicleId ORDER BY calculatedAt DESC) as rn
            FROM risk_scores WHERE vehicleId IS NOT NULL
          ) r ON r.vehicleId = v.id AND r.rn = 1
          WHERE v.id = ?
        `, [driver.assigned_vehicle_id]);
        if (vehicleRows.length > 0) {
          vehicle = vehicleRows[0];
        }
      }
      
      // 3. Fetch driver's own incident history
      const [incidents] = await db.query(`
        SELECT i.*, v.plate_number, v.model 
        FROM incidents i 
        JOIN vehicles v ON v.id = i.vehicle_id 
        WHERE i.driver_id = ? 
        ORDER BY i.occurred_at DESC
      `, [driver.id]);
      
      return res.render('dashboards/driver', {
        user,
        driver,
        vehicle,
        incidents
      });
    }
    
    // Catch all
    res.redirect('/login');
  } catch (err) {
    console.error('Error loading dashboard page:', err);
    res.status(500).send('Internal Server Error. Please contact admin.');
  }
});

module.exports = router;
