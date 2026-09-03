const pool = require('../config/db');

// Configurable weights as per the spec
const VEHICLE_WEIGHTS = {
  maintenance: 0.35,
  inspection: 0.25,
  incident: 0.40
};

const DRIVER_WEIGHTS = {
  compliance: 0.30,
  incident: 0.45,
  license: 0.25
};

function determineCategory(score) {
  if (score < 40) return 'Low';
  if (score < 70) return 'Medium';
  return 'High';
}

async function calculateRiskScores() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    
    const [vehicles] = await conn.query('SELECT * FROM vehicles');
    const [drivers] = await conn.query('SELECT * FROM drivers');
    
    // 1. Calculate Vehicle Risk Scores
    for (const vehicle of vehicles) {
      // Maintenance Factor (0-100)
      let maintenanceFactor = 0;
      const [maintRecords] = await conn.query(
        'SELECT * FROM maintenance_records WHERE vehicle_id = ? ORDER BY serviced_at DESC',
        [vehicle.id]
      );
      const [alerts] = await conn.query(
        "SELECT status, COUNT(*) as count FROM maintenance_alerts WHERE vehicle_id = ? AND status IN ('overdue', 'upcoming') GROUP BY status",
        [vehicle.id]
      );
      
      let overdueCount = 0;
      let upcomingCount = 0;
      for (const a of alerts) {
        if (a.status === 'overdue') overdueCount += a.count;
        if (a.status === 'upcoming') upcomingCount += a.count;
      }
      
      // Assume manufacturer recommended interval is 90 days for normalization
      let daysBetweenAvg = 90; 
      if (maintRecords.length >= 2) {
        let totalDays = 0;
        for (let i = 0; i < maintRecords.length - 1; i++) {
          const d1 = new Date(maintRecords[i].serviced_at);
          const d2 = new Date(maintRecords[i+1].serviced_at);
          totalDays += (d1 - d2) / (1000 * 60 * 60 * 24);
        }
        daysBetweenAvg = totalDays / (maintRecords.length - 1);
      } else if (maintRecords.length === 1) {
        const d1 = new Date();
        const d2 = new Date(maintRecords[0].serviced_at);
        daysBetweenAvg = (d1 - d2) / (1000 * 60 * 60 * 24);
      } else {
        daysBetweenAvg = 180; // No service records
      }
      
      let maintScore = (overdueCount * 30) + (upcomingCount * 10);
      if (daysBetweenAvg > 90) {
        maintScore += Math.min(40, (daysBetweenAvg - 90) * 0.5); // Add penalty for long intervals
      }
      maintenanceFactor = Math.min(100, Math.max(0, maintScore));
      
      // Inspection Compliance Factor (0-100)
      let inspectionComplianceFactor = 0;
      const [inspections] = await conn.query(
        "SELECT * FROM safety_inspections WHERE vehicle_id = ? AND inspected_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR)",
        [vehicle.id]
      );
      
      if (inspections.length > 0) {
        let passed = 0;
        for (const ins of inspections) {
          if (ins.overall_result === 'pass') passed++;
        }
        const failRate = 1 - (passed / inspections.length);
        inspectionComplianceFactor = failRate * 100;
      } else {
        inspectionComplianceFactor = 50; // Neutral/moderate risk if no inspections
      }

      // Incident Factor (0-100)
      let incidentFactor = 0;
      const [incidents] = await conn.query(
        "SELECT severity, COUNT(*) as count FROM incidents WHERE vehicle_id = ? AND occurred_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR) GROUP BY severity",
        [vehicle.id]
      );
      
      let incidentPoints = 0;
      for (const inc of incidents) {
        if (inc.severity === 'minor') incidentPoints += inc.count * 15;
        if (inc.severity === 'medium') incidentPoints += inc.count * 35;
        if (inc.severity === 'major') incidentPoints += inc.count * 70;
      }
      incidentFactor = Math.min(100, incidentPoints);
      
      const finalVehicleScore = (maintenanceFactor * VEHICLE_WEIGHTS.maintenance) + 
                                (inspectionComplianceFactor * VEHICLE_WEIGHTS.inspection) + 
                                (incidentFactor * VEHICLE_WEIGHTS.incident);
                                
      const category = determineCategory(finalVehicleScore);
      
      // Insert new row to retain history
      await conn.query(
        `INSERT INTO risk_scores (vehicleId, driverId, score, riskCategory) VALUES (?, NULL, ?, ?)`,
        [vehicle.id, finalVehicleScore, category]
      );
    }
    
    // 2. Calculate Driver Risk Scores
    for (const driver of drivers) {
      // Compliance Factor (0-100)
      let complianceFactor = driver.training_completed ? 0 : 50; // Base penalty if no training
      
      const compExpiry = new Date(driver.compliance_expiry);
      const daysToCompExpiry = (compExpiry - new Date()) / (1000 * 60 * 60 * 24);
      if (daysToCompExpiry < 0) complianceFactor += 50;
      else if (daysToCompExpiry <= 30) complianceFactor += 20;
      
      complianceFactor = Math.min(100, complianceFactor);
      
      // Incident Factor (0-100)
      let incidentFactor = 0;
      const [incidents] = await conn.query(
        "SELECT severity, COUNT(*) as count FROM incidents WHERE driver_id = ? AND occurred_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR) GROUP BY severity",
        [driver.id]
      );
      
      let incidentPoints = 0;
      for (const inc of incidents) {
        if (inc.severity === 'minor') incidentPoints += inc.count * 20;
        if (inc.severity === 'medium') incidentPoints += inc.count * 40;
        if (inc.severity === 'major') incidentPoints += inc.count * 80;
      }
      incidentFactor = Math.min(100, incidentPoints);
      
      // License Validity Factor (0-100)
      let licenseValidityFactor = 0;
      const licExpiry = new Date(driver.license_expiry);
      const daysToLicExpiry = (licExpiry - new Date()) / (1000 * 60 * 60 * 24);
      
      if (daysToLicExpiry < 0) {
        licenseValidityFactor = 100; // Expired
      } else if (daysToLicExpiry <= 30) {
        licenseValidityFactor = 50; // Expiring soon
      } else {
        licenseValidityFactor = 0; // Valid
      }
      
      const finalDriverScore = (complianceFactor * DRIVER_WEIGHTS.compliance) + 
                               (incidentFactor * DRIVER_WEIGHTS.incident) + 
                               (licenseValidityFactor * DRIVER_WEIGHTS.license);
                               
      const category = determineCategory(finalDriverScore);
      
      // Insert new row to retain history
      await conn.query(
        `INSERT INTO risk_scores (vehicleId, driverId, score, riskCategory) VALUES (NULL, ?, ?, ?)`,
        [driver.id, finalDriverScore, category]
      );
    }
    
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    console.error('Error calculating risk scores:', err);
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  calculateRiskScores
};
