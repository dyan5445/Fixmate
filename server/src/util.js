const jwt = require('jsonwebtoken');
const { User } = require('./models');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => { throw new HttpError(status, message); };

// Rejects non-strings, so objects like {"$ne": null} never reach a query.
function text(value, label, { max = 200, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return '';
    fail(400, `${label} is required`);
  }
  if (typeof value !== 'string') fail(400, `${label} must be text`);
  const v = value.trim();
  if (!v && !optional) fail(400, `${label} is required`);
  if (v.length > max) fail(400, `${label} must be ${max} characters or fewer`);
  return v;
}

function number(value, label, min, max) {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be a whole number from ${min} to ${max}`);
  return n;
}

const sign = (user) => jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Loads the user on every request so blocking someone takes effect immediately.
const auth = (...roles) => async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    fail(401, 'Please log in');
  }
  const user = await User.findById(payload.id);
  if (!user || user.role === 'provider') fail(401, 'Please log in');
  if (user.blocked) fail(403, 'This account has been blocked. Contact support.');
  if (roles.length && !roles.includes(user.role)) fail(403, 'You do not have access to this');
  req.user = user;
  next();
};

module.exports = { fail, text, number, sign, auth };
