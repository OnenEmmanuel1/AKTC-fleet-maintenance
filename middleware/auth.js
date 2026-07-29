/**
 * Authentication and Role-Based Access Control Middleware
 */

function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(401).json({ success: false, error: 'Unauthorized. Please log in.' });
  }
  res.redirect('/login');
}

function hasRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      if (req.originalUrl.startsWith('/api/')) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please log in.' });
      }
      return res.redirect('/login');
    }
    
    const userRole = req.session.user.role;
    if (allowedRoles.includes(userRole)) {
      return next();
    }
    
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ success: false, error: 'Forbidden. Access denied.' });
    }
    
    // Redirect to their dashboard or render error page
    res.status(403).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Access Denied</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
          .aktc-error-container { background: white; padding: 2.5rem; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center; max-width: 450px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
          h1 { color: #f43f5e; font-size: 1.75rem; margin-top: 0; }
          p { color: #64748b; font-size: 0.95rem; line-height: 1.5; margin-bottom: 2rem; }
          .aktc-btn { background: #0f172a; color: white; padding: 0.75rem 1.5rem; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 0.9rem; }
          .aktc-btn:hover { background: #1e293b; }
        </style>
      </head>
      <body>
        <div class="aktc-error-container">
          <h1>Access Denied</h1>
          <p>You do not have the required permissions to access this module. Please return to your designated dashboard.</p>
          <a href="/dashboard" class="aktc-btn">Back to Dashboard</a>
        </div>
      </body>
      </html>
    `);
  };
}

module.exports = {
  isAuthenticated,
  hasRole
};
