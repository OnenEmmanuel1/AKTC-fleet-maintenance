const pool = require('../config/db');

/**
 * Recalculate maintenance alerts.
 * Checks all vehicles daily or on-demand:
 * - If next_due_at is overdue, logs an overdue alert.
 * - If next_due_at is within WARNING_DAYS (default 7), logs an upcoming alert.
 * - If it has a newer maintenance log or its due date is in the future, marks any older active alerts as 'cleared'.
 */
async function checkMaintenanceAlerts() {
  const warningDays = parseInt(process.env.MAINTENANCE_WARNING_DAYS || '7');
  const now = new Date();
  
  // Format dates for comparison in local timezone format (YYYY-MM-DD)
  const currentDateStr = now.toISOString().slice(0, 10);
  const upcomingLimitDate = new Date();
  upcomingLimitDate.setDate(upcomingLimitDate.getDate() + warningDays);
  const upcomingLimitDateStr = upcomingLimitDate.toISOString().slice(0, 10);
  
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    
    // Fetch all vehicles
    const [vehicles] = await conn.query('SELECT * FROM vehicles');
    
    for (const vehicle of vehicles) {
      // Find the latest maintenance record for this vehicle
      const [records] = await conn.query(
        'SELECT * FROM maintenance_records WHERE vehicle_id = ? ORDER BY next_due_at DESC, serviced_at DESC LIMIT 1',
        [vehicle.id]
      );
      
      const latestRecord = records[0];
      
      // Determine what alert we need
      let expectedStatus = null;
      let description = '';
      
      if (latestRecord) {
        // Adjust for timezone differences to get the simple YYYY-MM-DD date string
        const nextDueStr = new Date(latestRecord.next_due_at).toISOString().slice(0, 10);
        
        if (nextDueStr < currentDateStr) {
          expectedStatus = 'overdue';
          description = `Maintenance was due on ${nextDueStr} (${latestRecord.service_type})`;
        } else if (nextDueStr <= upcomingLimitDateStr) {
          expectedStatus = 'upcoming';
          description = `Maintenance due soon on ${nextDueStr} (${latestRecord.service_type})`;
        }
      }
      
      // Fetch any active (upcoming/overdue) alerts for this vehicle
      const [activeAlerts] = await conn.query(
        "SELECT * FROM maintenance_alerts WHERE vehicle_id = ? AND status IN ('upcoming', 'overdue')",
        [vehicle.id]
      );
      
      if (expectedStatus) {
        // Check if an alert already exists with the same status
        const matchingAlert = activeAlerts.find(a => a.status === expectedStatus);
        
        if (!matchingAlert) {
          // If there is an active alert but with a different status, update it
          if (activeAlerts.length > 0) {
            await conn.query(
              'UPDATE maintenance_alerts SET status = ?, description = ? WHERE id = ?',
              [expectedStatus, description, activeAlerts[0].id]
            );
          } else {
            // Insert a new alert
            await conn.query(
              'INSERT INTO maintenance_alerts (vehicle_id, status, description) VALUES (?, ?, ?)',
              [vehicle.id, expectedStatus, description]
            );
          }
        }
      } else {
        // No alert expected. If there are active alerts, mark them as 'cleared'
        if (activeAlerts.length > 0) {
          await conn.query(
            "UPDATE maintenance_alerts SET status = 'cleared' WHERE vehicle_id = ? AND status IN ('upcoming', 'overdue')",
            [vehicle.id]
          );
        }
      }
    }
    
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    console.error('Error running checkMaintenanceAlerts:', err);
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Calculates risk scores for all vehicles and drivers, and persists them.
 */
async function calculateRiskScores() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    
    // Fetch all vehicles
    const [vehicles] = await conn.query('SELECT * FROM vehicles');
    
    for (const vehicle of vehicles) {
      let score = 0;
      
      // A. Safety Inspection (last one failed: +40 pts)
      const [inspections] = await conn.query(
        'SELECT * FROM safety_inspections WHERE vehicle_id = ? ORDER BY inspected_at DESC LIMIT 1',
        [vehicle.id]
      );
      if (inspections.length > 0 && inspections[0].overall_result === 'fail') {
        score += 40;
      }
      
      // B. Alerts (overdue: +30 pts per alert, cap at 60. upcoming: +10 pts, cap at 20)
      const [alerts] = await conn.query(
        "SELECT status, COUNT(*) as count FROM maintenance_alerts WHERE vehicle_id = ? AND status IN ('upcoming', 'overdue') GROUP BY status",
        [vehicle.id]
      );
      let overduePoints = 0;
      let upcomingPoints = 0;
      for (const alertRow of alerts) {
        if (alertRow.status === 'overdue') {
          overduePoints = Math.min(60, alertRow.count * 30);
        } else if (alertRow.status === 'upcoming') {
          upcomingPoints = Math.min(20, alertRow.count * 10);
        }
      }
      score += overduePoints + upcomingPoints;
      
      // C. Maintenance History (no service in 180 days, or no service at all: +15 pts)
      const [maintRecords] = await conn.query(
        'SELECT * FROM maintenance_records WHERE vehicle_id = ? ORDER BY serviced_at DESC LIMIT 1',
        [vehicle.id]
      );
      if (maintRecords.length === 0) {
        score += 15;
      } else {
        const latestServiceDate = new Date(maintRecords[0].serviced_at);
        const daysSinceLastService = (new Date() - latestServiceDate) / (1000 * 60 * 60 * 24);
        if (daysSinceLastService > 180) {
          score += 15;
        }
      }
      
      // D. Incidents in last 12 months (+10 minor, +25 medium, +45 major, cap at 60)
      const [incidents] = await conn.query(
        "SELECT severity, COUNT(*) as count FROM incidents WHERE vehicle_id = ? AND occurred_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR) GROUP BY severity",
        [vehicle.id]
      );
      let incidentPoints = 0;
      for (const incidentRow of incidents) {
        if (incidentRow.severity === 'minor') {
          incidentPoints += incidentRow.count * 10;
        } else if (incidentRow.severity === 'medium') {
          incidentPoints += incidentRow.count * 25;
        } else if (incidentRow.severity === 'major') {
          incidentPoints += incidentRow.count * 45;
        }
      }
      score += Math.min(60, incidentPoints);
      
      // Cap at 100
      score = Math.min(100, score);
      
      // Categorize
      let category = 'low';
      if (score >= 60) {
        category = 'high';
      } else if (score >= 30) {
        category = 'medium';
      }
      
      // Save risk score
      await conn.query(
        `INSERT INTO risk_scores (entity_type, entity_id, score, risk_category)
         VALUES ('vehicle', ?, ?, ?)
         ON DUPLICATE KEY UPDATE score = VALUES(score), risk_category = VALUES(risk_category)`,
        [vehicle.id, score, category]
      );
    }
    
    // Fetch all drivers
    const [drivers] = await conn.query('SELECT * FROM drivers');
    
    for (const driver of drivers) {
      let score = 0;
      
      // A. Compliance items
      // License Expiry: past: +40 pts, within 30 days: +20 pts
      const licenseExpiry = new Date(driver.license_expiry);
      const daysToLicenseExpiry = (licenseExpiry - new Date()) / (1000 * 60 * 60 * 24);
      if (daysToLicenseExpiry < 0) {
        score += 40;
      } else if (daysToLicenseExpiry <= 30) {
        score += 20;
      }
      
      // Training Completed: incomplete: +20 pts
      if (!driver.training_completed) {
        score += 20;
      }
      
      // Compliance Expiry: past: +20 pts, within 30 days: +10 pts
      const complianceExpiry = new Date(driver.compliance_expiry);
      const daysToComplianceExpiry = (complianceExpiry - new Date()) / (1000 * 60 * 60 * 24);
      if (daysToComplianceExpiry < 0) {
        score += 20;
      } else if (daysToComplianceExpiry <= 30) {
        score += 10;
      }
      
      // B. Incidents in last 12 months (+15 minor, +30 medium, +50 major, cap at 60)
      const [driverIncidents] = await conn.query(
        "SELECT severity, COUNT(*) as count FROM incidents WHERE driver_id = ? AND occurred_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR) GROUP BY severity",
        [driver.id]
      );
      let incidentPoints = 0;
      for (const incRow of driverIncidents) {
        if (incRow.severity === 'minor') {
          incidentPoints += incRow.count * 15;
        } else if (incRow.severity === 'medium') {
          incidentPoints += incRow.count * 30;
        } else if (incRow.severity === 'major') {
          incidentPoints += incRow.count * 50;
        }
      }
      score += Math.min(60, incidentPoints);
      
      // C. Assigned Vehicle Risk: If vehicle has 'high' risk or 'fail' inspection, add 20 pts
      if (driver.assigned_vehicle_id) {
        const [vehRisk] = await conn.query(
          "SELECT * FROM risk_scores WHERE entity_type = 'vehicle' AND entity_id = ?",
          [driver.assigned_vehicle_id]
        );
        if (vehRisk.length > 0 && (vehRisk[0].risk_category === 'high' || vehRisk[0].score >= 60)) {
          score += 20;
        }
      }
      
      // Cap at 100
      score = Math.min(100, score);
      
      // Categorize
      let category = 'low';
      if (score >= 60) {
        category = 'high';
      } else if (score >= 30) {
        category = 'medium';
      }
      
      // Save risk score
      await conn.query(
        `INSERT INTO risk_scores (entity_type, entity_id, score, risk_category)
         VALUES ('driver', ?, ?, ?)
         ON DUPLICATE KEY UPDATE score = VALUES(score), risk_category = VALUES(risk_category)`,
        [driver.id, score, category]
      );
    }
    
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    console.error('Error running calculateRiskScores:', err);
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  checkMaintenanceAlerts,
  calculateRiskScores
};
