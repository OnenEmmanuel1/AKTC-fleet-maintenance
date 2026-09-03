const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { isAuthenticated, hasRole } = require('../../middleware/auth');

router.post('/', isAuthenticated, hasRole(['management']), async (req, res) => {
  const { scope, vehicle_id, driver_id, route_name, start_date, end_date, risk_category } = req.body;
  
  if (!scope) {
    return res.status(400).json({ success: false, error: 'Report scope is required.' });
  }
  
  try {
    let query = '';
    let params = [];
    
    if (scope === 'driver') {
      query = `
        SELECT 
          d.id AS driver_id, 
          u.name AS driver_name, 
          d.license_number, 
          DATE_FORMAT(d.license_expiry, '%Y-%m-%d') as license_expiry, 
          DATE_FORMAT(d.compliance_expiry, '%Y-%m-%d') as compliance_expiry, 
          COALESCE(rs.score, 0) AS risk_score, 
          COALESCE(rs.riskCategory, 'low') AS risk_category,
          COUNT(DISTINCT inc.id) AS total_incidents
        FROM drivers d
        JOIN users u ON u.id = d.user_id
        LEFT JOIN (
          SELECT driverId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY driverId ORDER BY calculatedAt DESC) as rn
          FROM risk_scores WHERE driverId IS NOT NULL
        ) rs ON rs.driverId = d.id AND rs.rn = 1
        LEFT JOIN incidents inc ON inc.driver_id = d.id
      `;
      
      let conditions = [];
      if (driver_id) {
        conditions.push('d.id = ?');
        params.push(driver_id);
      }
      if (risk_category) {
        conditions.push('rs.riskCategory = ?');
        params.push(risk_category);
      }
      
      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      
      query += ' GROUP BY d.id, u.name, d.license_number, d.license_expiry, d.compliance_expiry, rs.score, rs.riskCategory';
      
    } else {
      // Vehicle, Route, Time Period, or Risk Category scope for vehicles
      // Let's filter dates inside joins if time_period is selected to reflect only the window's numbers
      let dateFilterMaint = '';
      let dateFilterInspect = '';
      let dateFilterIncident = '';
      
      if (scope === 'time_period' && start_date && end_date) {
        dateFilterMaint = 'AND mr.serviced_at BETWEEN ? AND ?';
        dateFilterInspect = 'AND si.inspected_at BETWEEN ? AND ?';
        dateFilterIncident = 'AND inc.occurred_at BETWEEN ? AND ?';
        
        // Push dates into parameters array in order of their occurrence in query joins
        params.push(start_date, end_date); // for mr
        params.push(start_date, end_date); // for si
        params.push(start_date, end_date); // for inc
      }
      
      query = `
        SELECT 
          v.id AS vehicle_id, 
          v.plate_number, 
          v.model, 
          v.assigned_route, 
          COALESCE(rs.score, 0) AS risk_score, 
          COALESCE(rs.riskCategory, 'low') AS risk_category,
          COALESCE(SUM(mr.cost), 0) AS total_maintenance_cost,
          COUNT(DISTINCT mr.id) AS total_maintenance_count,
          COUNT(DISTINCT CASE WHEN si.overall_result = 'pass' THEN si.id END) AS passed_inspections,
          COUNT(DISTINCT CASE WHEN si.overall_result = 'fail' THEN si.id END) AS failed_inspections,
          COUNT(DISTINCT inc.id) AS total_incidents
        FROM vehicles v
        LEFT JOIN (
          SELECT vehicleId, score, riskCategory, ROW_NUMBER() OVER(PARTITION BY vehicleId ORDER BY calculatedAt DESC) as rn
          FROM risk_scores WHERE vehicleId IS NOT NULL
        ) rs ON rs.vehicleId = v.id AND rs.rn = 1
        LEFT JOIN maintenance_records mr ON mr.vehicle_id = v.id ${dateFilterMaint}
        LEFT JOIN safety_inspections si ON si.vehicle_id = v.id ${dateFilterInspect}
        LEFT JOIN incidents inc ON inc.vehicle_id = v.id ${dateFilterIncident}
      `;
      
      let conditions = [];
      if (scope === 'vehicle' && vehicle_id) {
        conditions.push('v.id = ?');
        params.push(vehicle_id);
      } else if (scope === 'route' && route_name) {
        conditions.push('v.assigned_route = ?');
        params.push(route_name);
      } else if (scope === 'risk_category' && risk_category) {
        conditions.push('rs.riskCategory = ?');
        params.push(risk_category);
      }
      
      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      
      query += ' GROUP BY v.id, v.plate_number, v.model, v.assigned_route, rs.score, rs.riskCategory';
    }
    
    const [rows] = await db.query(query, params);
    return res.json({ success: true, scope, data: rows });
  } catch (err) {
    console.error('Error generating report:', err);
    return res.status(500).json({ success: false, error: 'Error compiling report data from database.' });
  }
});

module.exports = router;
