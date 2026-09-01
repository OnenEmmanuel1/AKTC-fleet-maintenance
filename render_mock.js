const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

const mockData = {
  user: {
    name: 'Mfon Udoh',
    role: 'management'
  },
  stats: {
    high_risk_vehicles: 2,
    high_risk_drivers: 1,
    overdue_count: 3,
    total_incidents: 5
  },
  vehicles: [
    { plate_number: 'AKTC-01A', model: 'Volvo FH16', risk_category: 'low', risk_score: 5, assigned_route: 'Route A' },
    { plate_number: 'AKTC-02B', model: 'Mercedes Actros 03', risk_category: 'medium', risk_score: 55, assigned_route: 'Route B' },
    { plate_number: 'AKTC-03C', model: 'Scania R500', risk_category: 'low', risk_score: 12, assigned_route: 'Route C' },
    { plate_number: 'AKTC-04D', model: 'MAN TGX 18.510', risk_category: 'high', risk_score: 100, assigned_route: 'Route D' },
    { plate_number: 'AKTC-05E', model: 'DAF XF 530', risk_category: 'low', risk_score: 39, assigned_route: 'Route E' },
    { plate_number: 'AKTC-06F', model: 'Iveco S-Way', risk_category: 'medium', risk_score: 66, assigned_route: 'Route F' }
  ],
  drivers: [
    { name: 'Marcus Klein', assigned_route: 'Route A' },
    { name: 'Sofia Alvarez', assigned_route: 'Route B' },
    { name: 'Daniel Novak', assigned_route: 'Route C' },
    { name: 'Luca Romano', assigned_route: 'Route D' },
    { name: 'Anna Schmidt', assigned_route: 'Route E' },
    { name: 'Tomasz Lewan', assigned_route: 'Route F' }
  ]
};

const viewPath = path.join(__dirname, 'views', 'dashboards', 'management.ejs');

ejs.renderFile(viewPath, mockData, (err, str) => {
  if (err) {
    console.error("Error rendering EJS:", err);
    process.exit(1);
  }
  fs.writeFileSync(path.join(__dirname, 'public', 'dashboard_mock.html'), str);
  console.log("Mock dashboard generated at public/dashboard_mock.html");
});
