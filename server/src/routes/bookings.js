const router = require('express').Router();
const { User, Category, Booking, Complaint } = require('../models');
const { fail, text, number, auth } = require('../util');
const { openHours, slotKey } = require('../slots');

const CONTACT_VISIBLE = ['accepted', 'in_progress', 'completed'];
// Bookings are confirmed at once; the admin records how the job goes
const MOVES = { in_progress: 'accepted', completed: 'in_progress' };
const OPEN = ['accepted']; // can still be cancelled or rescheduled

const populate = (query) => query
  .populate('customer', 'name phone')
  .populate('provider', 'name phone')
  .populate('category', 'name');

function view(booking, user) {
  const b = booking.toObject({ versionKey: false });
  delete b.slot;
  // A customer sees the provider's number only while the booking stands
  if (user.role !== 'admin' && !CONTACT_VISIBLE.includes(b.status) && b.provider) delete b.provider.phone;
  return b;
}

// The admin can open every booking, a customer only their own
const mine = (req) => (req.user.role === 'admin' ? {} : { customer: req.user.id });

async function findMine(req) {
  return (await populate(Booking.findOne({ _id: req.params.id, ...mine(req) }))) || fail(404, 'Booking not found');
}

// Changes a booking only if it is still in an expected status, so two clicks cannot both win.
async function transition(req, from, set, status) {
  const updated = await populate(Booking.findOneAndUpdate(
    { _id: req.params.id, ...mine(req), status: { $in: from } },
    { $set: { ...set, status }, $push: { history: { status, at: new Date() } } },
    { returnDocument: 'after' },
  ));
  return updated || fail(409, 'This booking has changed. Refresh and try again.');
}

const slotTaken = (err) => {
  if (err.code === 11000) fail(409, 'That time was just booked. Pick another.');
  throw err;
};

async function checkSlot(providerId, body) {
  const provider = await User.findOne({ _id: providerId, role: 'provider', blocked: false, 'profile.status': 'approved' });
  if (!provider) fail(404, 'This provider is not taking bookings');
  const date = text(body.date, 'Date', { max: 10 });
  const hour = number(body.hour, 'Time', 0, 23);
  if (!(await openHours(provider, date)).includes(hour)) fail(409, 'That time is not available. Pick another.');
  return { provider, date, hour };
}

router.use(auth('customer', 'admin'));

router.get('/', async (req, res) => {
  const bookings = await populate(Booking.find(mine(req)).sort('-createdAt'));
  res.json(bookings.map((b) => view(b, req.user)));
});

router.get('/:id', async (req, res) => {
  res.json(view(await findMine(req), req.user));
});

router.post('/', auth('customer'), async (req, res) => {
  const { provider, date, hour } = await checkSlot(text(req.body.providerId, 'Provider'), req.body);
  const categoryId = text(req.body.categoryId, 'Service');
  const service = provider.profile.services.find((s) => String(s.category) === categoryId);
  if (!service || !(await Category.exists({ _id: categoryId, active: true }))) {
    fail(400, 'This provider does not offer that service');
  }
  const booking = await Booking.create({
    customer: req.user.id,
    provider: provider.id,
    category: categoryId,
    price: service.price,
    date,
    hour,
    address: text(req.body.address, 'Address', { max: 300 }),
    notes: text(req.body.notes, 'Notes', { max: 500, optional: true }),
    slot: slotKey(provider.id, date, hour),
    status: 'accepted',
    history: [{ status: 'accepted' }],
  }).catch(slotTaken);
  res.status(201).json({ _id: booking.id });
});

router.patch('/:id/cancel', auth('customer'), async (req, res) => {
  const booking = await transition(req, OPEN, { slot: req.params.id }, 'cancelled');
  res.json(view(booking, req.user));
});

router.patch('/:id/reschedule', auth('customer'), async (req, res) => {
  const current = await findMine(req);
  if (!OPEN.includes(current.status)) fail(409, 'This booking can no longer be rescheduled');
  const { provider, date, hour } = await checkSlot(current.provider?.id, req.body);
  const booking = await transition(req, OPEN, { date, hour, slot: slotKey(provider.id, date, hour) }, 'accepted')
    .catch(slotTaken);
  res.json(view(booking, req.user));
});

router.patch('/:id/status', auth('admin'), async (req, res) => {
  const status = text(req.body.status, 'Status');
  if (!Object.hasOwn(MOVES, status)) fail(400, 'Unknown status');
  res.json(view(await transition(req, [MOVES[status]], {}, status), req.user));
});

router.post('/:id/messages', async (req, res) => {
  const message = { sender: req.user.id, text: text(req.body.text, 'Message', { max: 1000 }), at: new Date() };
  const booking = await populate(Booking.findOneAndUpdate(
    { _id: req.params.id, ...mine(req) },
    { $push: { messages: message } },
    { returnDocument: 'after' },
  ));
  if (!booking) fail(404, 'Booking not found');
  res.status(201).json(view(booking, req.user));
});

router.post('/:id/review', auth('customer'), async (req, res) => {
  const review = {
    rating: number(req.body.rating, 'Rating', 1, 5),
    comment: text(req.body.comment, 'Review', { max: 500, optional: true }),
    at: new Date(),
  };
  const booking = await populate(Booking.findOneAndUpdate(
    { _id: req.params.id, ...mine(req), status: 'completed', 'review.rating': { $exists: false } },
    { $set: { review } },
    { returnDocument: 'after' },
  ));
  if (!booking) fail(409, 'You can review a completed job once');

  const all = await Booking.find({ provider: booking.provider._id, 'review.rating': { $gte: 1 } }, 'review.rating');
  const avg = all.reduce((sum, b) => sum + b.review.rating, 0) / all.length;
  await User.updateOne(
    { _id: booking.provider._id },
    { 'profile.ratingAvg': Math.round(avg * 10) / 10, 'profile.ratingCount': all.length },
  );
  res.status(201).json(view(booking, req.user));
});

router.post('/:id/complaints', auth('customer'), async (req, res) => {
  const booking = await findMine(req);
  await Complaint.create({
    booking: booking.id,
    by: req.user.id,
    subject: text(req.body.subject, 'Subject', { max: 100 }),
    message: text(req.body.message, 'Details', { max: 1000 }),
  });
  res.status(201).json({ ok: true });
});

router.get('/:id/complaints', async (req, res) => {
  const booking = await findMine(req);
  res.json(await Complaint.find({ booking: booking.id, by: req.user.id }).sort('-createdAt'));
});

module.exports = router;
