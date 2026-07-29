const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST !== undefined ? process.env.DB_HOST : '127.0.0.1',
  user: process.env.DB_USER !== undefined ? process.env.DB_USER : 'aktc_user',
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : 'aktc_secure_password',
  database: process.env.DB_NAME !== undefined ? process.env.DB_NAME : 'aktc_fleet_db',
  port: parseInt(process.env.DB_PORT || '3306'),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
