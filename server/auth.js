const crypto = require('crypto');

const ADMIN_PASSWORD = 'slack-newsletter';
const activeTokens = new Set();

function login(password) {
  if (password !== ADMIN_PASSWORD) return null;
  const token = crypto.randomBytes(32).toString('hex');
  activeTokens.add(token);
  return token;
}

function logout(token) {
  activeTokens.delete(token);
}

function isValidToken(token) {
  return activeTokens.has(token);
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice(7);
  if (!isValidToken(token)) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  next();
}

module.exports = { login, logout, requireAdmin };
