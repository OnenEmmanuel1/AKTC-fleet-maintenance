document.addEventListener('DOMContentLoaded', () => {
  // Global Alert Helper
  function showAlert(containerId, message, type = 'danger') {
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = `
        <div class="aktc-alert aktc-alert-${type}">
          ${message}
        </div>
      `;
    }
  }

  // --- LOGIN FUNCTIONALITY ---
  const loginForm = document.getElementById('aktc-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const submitBtn = loginForm.querySelector('button[type="submit"]');

      submitBtn.disabled = true;
      submitBtn.innerText = 'Verifying...';

      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await response.json();

        if (data.success) {
          window.location.href = data.redirect;
        } else {
          showAlert('login-alert-container', data.error || 'Invalid username or password.');
          submitBtn.disabled = false;
          submitBtn.innerText = 'Log In';
        }
      } catch (err) {
        console.error('Login error:', err);
        showAlert('login-alert-container', 'Network error. Please try again.');
        submitBtn.disabled = false;
        submitBtn.innerText = 'Log In';
      }
    });
  }

  // --- MANUAL RISK RECALCULATION ---
  const recalcBtn = document.getElementById('aktc-recalc-btn');
  if (recalcBtn) {
    recalcBtn.addEventListener('click', async () => {
      const originalText = recalcBtn.innerText;
      recalcBtn.disabled = true;
      recalcBtn.innerText = 'Recalculating...';

      try {
        const response = await fetch('/api/engine/recalculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        if (data.success) {
          alert('System recalculation completed successfully.');
          window.location.reload();
        } else {
          alert('Recalculation failed: ' + data.error);
          recalcBtn.disabled = false;
          recalcBtn.innerText = originalText;
        }
      } catch (err) {
        console.error(err);
        alert('Network error occurred during recalculation.');
        recalcBtn.disabled = false;
        recalcBtn.innerText = originalText;
      }
    });
  }

  // --- RECORD MAINTENANCE FORM ---
  const maintForm = document.getElementById('aktc-maint-form');
  if (maintForm) {
    maintForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_id = document.getElementById('maint-vehicle').value;
      const service_type = document.getElementById('maint-type').value;
      const cost = document.getElementById('maint-cost').value;
      const serviced_at = document.getElementById('maint-date').value;
      const next_due_at = document.getElementById('maint-next-due').value;

      try {
        const response = await fetch('/api/maintenance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vehicle_id, service_type, cost, serviced_at, next_due_at })
        });
        const data = await response.json();

        if (data.success) {
          showAlert('maint-alert-container', data.message, 'success');
          maintForm.reset();
          setTimeout(() => { window.location.reload(); }, 1500);
        } else {
          showAlert('maint-alert-container', data.error);
        }
      } catch (err) {
        console.error(err);
        showAlert('maint-alert-container', 'Connection failed.');
      }
    });
  }

  // --- RECORD INSPECTION FORM ---
  const inspectForm = document.getElementById('aktc-inspect-form');
  if (inspectForm) {
    // Automatically flag overall result as fail if any checkpoint fails
    const checkpoints = inspectForm.querySelectorAll('.aktc-checkpoint-select');
    const overallSelect = document.getElementById('inspect-overall');
    
    checkpoints.forEach(cp => {
      cp.addEventListener('change', () => {
        let anyFail = false;
        checkpoints.forEach(c => {
          if (c.value === 'fail') anyFail = true;
        });
        if (anyFail) {
          overallSelect.value = 'fail';
        } else {
          overallSelect.value = 'pass';
        }
      });
    });

    inspectForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_id = document.getElementById('inspect-vehicle').value;
      const inspected_at = document.getElementById('inspect-date').value;
      const overall_result = overallSelect.value;
      
      const checklist_result = {
        brakes: document.getElementById('chk-brakes').value,
        tires: document.getElementById('chk-tires').value,
        lights: document.getElementById('chk-lights').value,
        steering: document.getElementById('chk-steering').value,
        fluids: document.getElementById('chk-fluids').value
      };

      try {
        const response = await fetch('/api/safety/inspections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vehicle_id, checklist_result, overall_result, inspected_at })
        });
        const data = await response.json();

        if (data.success) {
          showAlert('inspect-alert-container', data.message, 'success');
          inspectForm.reset();
          setTimeout(() => { window.location.reload(); }, 1500);
        } else {
          showAlert('inspect-alert-container', data.error);
        }
      } catch (err) {
        console.error(err);
        showAlert('inspect-alert-container', 'Connection error.');
      }
    });
  }

  // --- RECORD INCIDENT FORM ---
  const incidentForm = document.getElementById('aktc-incident-form');
  if (incidentForm) {
    incidentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_id = document.getElementById('inc-vehicle').value;
      const driver_id = document.getElementById('inc-driver').value;
      const description = document.getElementById('inc-desc').value;
      const severity = document.getElementById('inc-severity').value;
      const occurred_at = document.getElementById('inc-date').value;

      try {
        const response = await fetch('/api/safety/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vehicle_id, driver_id, description, severity, occurred_at })
        });
        const data = await response.json();

        if (data.success) {
          showAlert('incident-alert-container', data.message, 'success');
          incidentForm.reset();
          setTimeout(() => { window.location.reload(); }, 1500);
        } else {
          showAlert('incident-alert-container', data.error);
        }
      } catch (err) {
        console.error(err);
        showAlert('incident-alert-container', 'Incident logging failed.');
      }
    });
  }

  // --- UPDATE DRIVER COMPLIANCE FORM ---
  const complForm = document.getElementById('aktc-compliance-form');
  if (complForm) {
    complForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const driver_id = document.getElementById('compl-driver').value;
      const license_expiry = document.getElementById('compl-license-expiry').value;
      const training_completed = document.getElementById('compl-training').value;
      const compliance_expiry = document.getElementById('compl-compliance-expiry').value;

      try {
        const response = await fetch('/api/safety/compliance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ driver_id, license_expiry, training_completed, compliance_expiry })
        });
        const data = await response.json();

        if (data.success) {
          showAlert('compliance-alert-container', data.message, 'success');
          complForm.reset();
          setTimeout(() => { window.location.reload(); }, 1500);
        } else {
          showAlert('compliance-alert-container', data.error);
        }
      } catch (err) {
        console.error(err);
        showAlert('compliance-alert-container', 'Compliance update failed.');
      }
    });
  }

  // --- ANALYTICAL REPORTS INTERACTIVITY & CSV EXPORT ---
  const reportScopeSelect = document.getElementById('report-scope');
  if (reportScopeSelect) {
    const filterWrappers = {
      vehicle: document.getElementById('filter-vehicle-wrapper'),
      driver: document.getElementById('filter-driver-wrapper'),
      route: document.getElementById('filter-route-wrapper'),
      time_period: document.getElementById('filter-date-wrapper'),
      risk_category: document.getElementById('filter-risk-wrapper')
    };

    function toggleFilters(activeScope) {
      Object.keys(filterWrappers).forEach(key => {
        if (filterWrappers[key]) {
          if (key === activeScope || (activeScope === 'time_period' && key === 'time_period')) {
            filterWrappers[key].style.display = 'block';
          } else {
            filterWrappers[key].style.display = 'none';
          }
        }
      });
      // Always show risk category select option on other scopes if desired, or keep it strict
      // To keep it simple, only show the exact active scope wrapper.
    }

    reportScopeSelect.addEventListener('change', (e) => {
      toggleFilters(e.target.value);
    });

    // Run once on load to initialize default view
    toggleFilters(reportScopeSelect.value);

    // Report Submit handler
    const reportForm = document.getElementById('aktc-report-form');
    const reportResultsTable = document.getElementById('aktc-report-results');
    const reportHeaders = document.getElementById('aktc-report-headers');
    const reportBody = document.getElementById('aktc-report-body');
    const csvExportBtn = document.getElementById('aktc-csv-export-btn');

    let currentReportScope = '';
    let currentReportData = [];

    reportForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const scope = reportScopeSelect.value;
      const vehicle_id = document.getElementById('report-vehicle')?.value || '';
      const driver_id = document.getElementById('report-driver')?.value || '';
      const route_name = document.getElementById('report-route')?.value || '';
      const start_date = document.getElementById('report-start-date')?.value || '';
      const end_date = document.getElementById('report-end-date')?.value || '';
      const risk_category = document.getElementById('report-risk')?.value || '';

      const submitBtn = reportForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.innerText = 'Compiling...';

      try {
        const response = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scope, vehicle_id, driver_id, route_name, start_date, end_date, risk_category
          })
        });
        const result = await response.json();
        submitBtn.disabled = false;
        submitBtn.innerText = 'Generate Report';

        if (result.success && result.data && result.data.length > 0) {
          currentReportScope = result.scope;
          currentReportData = result.data;
          
          reportResultsTable.style.display = 'block';
          csvExportBtn.style.display = 'inline-flex';
          
          // Clear previous
          reportHeaders.innerHTML = '';
          reportBody.innerHTML = '';

          if (currentReportScope === 'driver') {
            // Build driver table
            reportHeaders.innerHTML = `
              <th>Driver ID</th>
              <th>Name</th>
              <th>License No.</th>
              <th>License Expiry</th>
              <th>Compliance Expiry</th>
              <th>Risk Score</th>
              <th>Risk Category</th>
              <th>Incidents</th>
            `;

            result.data.forEach(row => {
              reportBody.innerHTML += `
                <tr>
                  <td>${row.driver_id}</td>
                  <td><strong>${row.driver_name}</strong></td>
                  <td>${row.license_number}</td>
                  <td>${row.license_expiry}</td>
                  <td>${row.compliance_expiry}</td>
                  <td>${row.risk_score}</td>
                  <td>
                    <span class="aktc-badge aktc-badge-${row.risk_category}">${row.risk_category}</span>
                  </td>
                  <td>${row.total_incidents}</td>
                </tr>
              `;
            });
          } else {
            // Build vehicle/route/etc table
            reportHeaders.innerHTML = `
              <th>Vehicle ID</th>
              <th>Plate No.</th>
              <th>Model</th>
              <th>Assigned Route</th>
              <th>Risk Score</th>
              <th>Risk Category</th>
              <th>Maint. Cost (₦)</th>
              <th>Maint. Count</th>
              <th>Inspections (Pass/Fail)</th>
              <th>Incidents</th>
            `;

            result.data.forEach(row => {
              reportBody.innerHTML += `
                <tr>
                  <td>${row.vehicle_id}</td>
                  <td><strong>${row.plate_number}</strong></td>
                  <td>${row.model}</td>
                  <td>${row.assigned_route}</td>
                  <td>${row.risk_score}</td>
                  <td>
                    <span class="aktc-badge aktc-badge-${row.risk_category}">${row.risk_category}</span>
                  </td>
                  <td>${parseFloat(row.total_maintenance_cost).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td>${row.total_maintenance_count}</td>
                  <td>
                    <span style="color: var(--aktc-success); font-weight:600">${row.passed_inspections}</span> / 
                    <span style="color: var(--aktc-danger); font-weight:600">${row.failed_inspections}</span>
                  </td>
                  <td>${row.total_incidents}</td>
                </tr>
              `;
            });
          }
        } else {
          // No records found or success = false
          reportResultsTable.style.display = 'none';
          csvExportBtn.style.display = 'none';
          alert(result.error || 'No fleet data matches the selected scope criteria.');
        }
      } catch (err) {
        console.error(err);
        submitBtn.disabled = false;
        submitBtn.innerText = 'Generate Report';
        alert('Network failure generating reports.');
      }
    });

    // Client-side CSV generation
    csvExportBtn.addEventListener('click', () => {
      if (currentReportData.length === 0) return;
      
      let csvContent = "data:text/csv;charset=utf-8,";
      
      // Get headers text
      const headerCols = Array.from(reportHeaders.querySelectorAll('th')).map(th => `"${th.innerText.replace(/"/g, '""')}"`);
      csvContent += headerCols.join(",") + "\r\n";
      
      // Get body text row by row
      const rows = reportBody.querySelectorAll('tr');
      rows.forEach(tr => {
        const rowCols = Array.from(tr.querySelectorAll('td')).map(td => {
          let text = td.innerText.trim();
          // Remove internal newlines or tabs
          text = text.replace(/\r?\n|\r/g, " ");
          return `"${text.replace(/"/g, '""')}"`;
        });
        csvContent += rowCols.join(",") + "\r\n";
      });
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `aktc_fleet_report_${currentReportScope || 'export'}_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }
});
