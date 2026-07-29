const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../../config/db');

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }
  
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      console.warn(`Failed login attempt: Unknown email '${email}'`);
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }
    
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      console.warn(`Failed login attempt: Incorrect password for '${email}'`);
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }
    
    // Set user session
    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };
    
    return res.json({ success: true, redirect: '/dashboard' });
  } catch (err) {
    console.error('Login API error:', err);
    return res.status(500).json({ success: false, error: 'Internal Server Error.' });
  }
});

module.exports = router;
