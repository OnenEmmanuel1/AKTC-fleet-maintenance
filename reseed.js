const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function reseed() {
  const pool = mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: '',
    database: 'aktc_fleet_db',
    multipleStatements: true
  });
  
  try {
    const schema = fs.readFileSync(path.join(__dirname, 'db/schema.sql'), 'utf8');
    const seed = fs.readFileSync(path.join(__dirname, 'db/seed.sql'), 'utf8');
    
    console.log('Dropping risk_scores to recreate...');
    await pool.query('DROP TABLE IF EXISTS risk_scores;');
    
    console.log('Applying schema...');
    // Split schema into statements and execute
    const statements = schema.split(';').map(s => s.trim()).filter(s => s.length > 0);
    for (const stmt of statements) {
       await pool.query(stmt);
    }
    
    console.log('Applying seed...');
    // Split seed into statements
    const seeds = seed.split(';').map(s => s.trim()).filter(s => s.length > 0);
    for (const s of seeds) {
       // Since the rows are already there for other tables, let's just clear risk_scores and insert risk_scores
       if (s.toLowerCase().includes('insert into `risk_scores`')) {
         await pool.query(s);
       }
    }
    
    console.log('Database re-seeded successfully.');
  } catch (err) {
    console.error('Error reseeding DB:', err);
  } finally {
    pool.end();
  }
}

reseed();
