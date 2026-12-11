const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const { User } = require('../models');
const { fail, text, sign, auth } = require('../util');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: { error: 'Too many attempts. Try again in a few minutes.' },
});

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role,
  phone: u.phone, city: u.city, address: u.address,
});

router.post('/register', limiter, async (req, res) => {
  const email = text(req.body.email, 'Email').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address');
  const password = text(req.body.password, 'Password', { max: 72 });
  if (password.length < 8) fail(400, 'Password must be at least 8 characters');
  if (await User.exists({ email })) fail(409, 'An account with this email already exists');

  const user = await User.create({
    email,
    role: 'customer', // providers are added by the admin, admins by the seed
    password: await bcrypt.hash(password, 10),
    name: text(req.body.name, 'Name', { max: 60 }),
    phone: text(req.body.phone, 'Phone', { max: 20 }),
    city: text(req.body.city, 'City', { max: 60 }),
  });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', limiter, async (req, res) => {
  const email = text(req.body.email, 'Email').toLowerCase();
  const password = text(req.body.password, 'Password', { max: 72 });
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) fail(401, 'Email or password is incorrect');
  if (user.role === 'provider') fail(403, 'Providers are managed by FixMate and do not log in');
  if (user.blocked) fail(403, 'This account has been blocked. Contact support.');
  res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', auth(), (req, res) => res.json(publicUser(req.user)));

router.patch('/me', auth(), async (req, res) => {
  req.user.set({
    name: text(req.body.name, 'Name', { max: 60 }),
    phone: text(req.body.phone, 'Phone', { max: 20 }),
    city: text(req.body.city, 'City', { max: 60 }),
    address: text(req.body.address, 'Address', { max: 300, optional: true }),
  });
  await req.user.save();
  res.json(publicUser(req.user));
});

module.exports = router;
