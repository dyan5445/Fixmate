const router = require('express').Router();
const { User, Category, Booking, Complaint } = require('../models');
const { fail, text, auth } = require('../util');

router.use(auth('admin'));
router.use('/providers', require('./provider'));

router.get('/stats', async (req, res) => {
  // shortcut: counts in memory, switch to aggregation pipelines when bookings reach tens of thousands
  const [users, bookings, categories, openComplaints] = await Promise.all([
    User.find({}, 'role profile.status'),
    Booking.find({}, 'status price category date'),
    Category.find(),
    Complaint.countDocuments({ status: 'open' }),
  ]);
  const count = (list, key) => list.reduce((acc, item) => {
    const k = key(item);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const names = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const done = bookings.filter((b) => b.status === 'completed');
  const monthly = done.reduce((acc, b) => {
    const month = b.date.slice(0, 7);
    acc[month] = (acc[month] || 0) + b.price;
    return acc;
  }, {});

  res.json({
    customers: users.filter((u) => u.role === 'customer').length,
    providers: users.filter((u) => u.profile?.status === 'approved').length,
    pendingProviders: users.filter((u) => u.profile?.status === 'pending').length,
    bookings: bookings.length,
    openComplaints,
    completedValue: done.reduce((sum, b) => sum + b.price, 0),
    byStatus: count(bookings, (b) => b.status),
    byCategory: Object.entries(count(bookings, (b) => names[String(b.category)] || 'Other'))
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total),
    monthly: Object.entries(monthly).sort().map(([month, value]) => ({ month, value })),
  });
});

router.get('/users', async (req, res) => {
  res.json(await User.find({ role: 'customer' }).sort('-createdAt'));
});

router.patch('/users/:id/blocked', async (req, res) => {
  if (typeof req.body.blocked !== 'boolean') fail(400, 'blocked must be true or false');
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: { $ne: 'admin' } },
    { blocked: req.body.blocked },
    { returnDocument: 'after' },
  );
  if (!user) fail(404, 'User not found');
  res.json({ ok: true });
});

const categoryFields = (body) => ({
  name: text(body.name, 'Name', { max: 40 }),
  description: text(body.description, 'Description', { max: 200, optional: true }),
});

router.get('/categories', async (req, res) => res.json(await Category.find().sort('name')));

router.post('/categories', async (req, res) => {
  res.status(201).json(await Category.create(categoryFields(req.body)));
});

// Categories are hidden rather than deleted so old bookings keep their service name
router.put('/categories/:id', async (req, res) => {
  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { ...categoryFields(req.body), active: req.body.active !== false },
    { returnDocument: 'after' },
  );
  if (!category) fail(404, 'Category not found');
  res.json(category);
});

router.get('/bookings', async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  res.json(await Booking.find(filter, '-messages -slot').sort('-createdAt')
    .populate('customer', 'name phone').populate('provider', 'name phone').populate('category', 'name'));
});

router.get('/complaints', async (req, res) => {
  res.json(await Complaint.find().sort('-createdAt').populate('by', 'name role email').populate({
    path: 'booking',
    select: 'date hour status category customer provider',
    populate: [
      { path: 'category', select: 'name' },
      { path: 'customer', select: 'name' },
      { path: 'provider', select: 'name' },
    ],
  }));
});

router.patch('/complaints/:id', async (req, res) => {
  const complaint = await Complaint.findByIdAndUpdate(
    req.params.id,
    { status: 'resolved', response: text(req.body.response, 'Response', { max: 1000 }) },
    { returnDocument: 'after' },
  );
  if (!complaint) fail(404, 'Complaint not found');
  res.json({ ok: true });
});

module.exports = router;
