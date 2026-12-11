// Admin management of providers, mounted at /api/admin/providers (admin check is done there)
const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { User, Category, Booking } = require('../models');
const { fail, text, number } = require('../util');
const { unmet } = require('../criteria');

const find = async (id) => (await User.findOne({ _id: id, role: 'provider' })) || fail(404, 'Provider not found');

async function fields(body) {
  const { services, days } = body;
  if (!Array.isArray(services) || !services.length) fail(400, 'Select at least one service');
  if (!Array.isArray(days) || !days.length) fail(400, 'Select at least one working day');

  const cleaned = services.map((s) => ({
    category: text(s?.category, 'Service'),
    price: number(s?.price, 'Price', 1, 1000000),
  }));
  const ids = [...new Set(cleaned.map((s) => s.category))];
  if (ids.length !== cleaned.length || (await Category.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    fail(400, 'One of the selected services is not valid');
  }
  const startHour = number(body.startHour, 'Start time', 0, 23);
  const endHour = number(body.endHour, 'End time', 1, 24);
  if (endHour <= startHour) fail(400, 'End time must be after start time');
  const email = text(body.email, 'Email').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address');

  return {
    user: {
      email,
      name: text(body.name, 'Name', { max: 60 }),
      phone: text(body.phone, 'Phone', { max: 20 }),
      city: text(body.city, 'City', { max: 60 }),
    },
    profile: {
      bio: text(body.bio, 'Description', { max: 600 }),
      experience: number(body.experience, 'Years of experience', 0, 60),
      services: cleaned,
      days: [...new Set(days.map((d) => number(d, 'Day', 0, 6)))].sort(),
      startHour,
      endHour,
      available: body.available !== false,
      idChecked: body.idChecked === true,
    },
  };
}

// A provider who meets every rule is approved on saving, otherwise held as pending
async function save(provider, body) {
  const { user, profile } = await fields(body);
  if (await User.exists({ email: user.email, _id: { $ne: provider._id } })) fail(409, 'That email is already in use');
  provider.set(user);
  for (const [key, value] of Object.entries(profile)) provider.set(`profile.${key}`, value);
  provider.profile.status = unmet(provider).length ? 'pending' : 'approved';
  await provider.save();
  return { id: provider.id, status: provider.profile.status, unmet: unmet(provider) };
}

router.get('/', async (req, res) => {
  const [providers, done] = await Promise.all([
    User.find({ role: 'provider' }).sort('-createdAt').populate('profile.services.category', 'name'),
    Booking.find({ status: 'completed' }, 'provider price'),
  ]);
  res.json(providers.map((u) => {
    const jobs = done.filter((b) => String(b.provider) === u.id);
    return {
      ...u.toObject({ versionKey: false, depopulate: false }),
      password: undefined,
      unmet: unmet(u),
      jobsDone: jobs.length,
      earned: jobs.reduce((sum, b) => sum + b.price, 0),
    };
  }));
});

router.get('/:id', async (req, res) => res.json(await find(req.params.id)));

router.post('/', async (req, res) => {
  // Providers never log in, so they get a password nobody knows
  const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  const provider = new User({ role: 'provider', password, profile: {} });
  res.status(201).json(await save(provider, req.body));
});

router.put('/:id', async (req, res) => res.json(await save(await find(req.params.id), req.body)));

router.patch('/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) fail(400, 'Status must be approved or rejected');
  const provider = await find(req.params.id);
  const missing = unmet(provider);
  if (status === 'approved' && missing.length) fail(409, `Cannot approve yet. Missing: ${missing.join(', ')}`);
  provider.profile.status = status;
  await provider.save();
  res.json({ ok: true });
});

// Providers with bookings are kept so the history stays readable
router.delete('/:id', async (req, res) => {
  const provider = await find(req.params.id);
  if (await Booking.exists({ provider: provider.id })) fail(409, 'This provider has bookings. Block them instead.');
  await provider.deleteOne();
  res.json({ ok: true });
});

module.exports = router;
