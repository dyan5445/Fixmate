const router = require('express').Router();
const { User, Category, Booking } = require('../models');
const { fail } = require('../util');
const { openHours } = require('../slots');

const listed = { role: 'provider', blocked: false, 'profile.status': 'approved' };

// Public view of a provider: no email or phone, only active services.
function card(u) {
  const p = u.profile;
  return {
    id: u.id,
    name: u.name,
    city: u.city,
    bio: p.bio,
    experience: p.experience,
    days: p.days,
    startHour: p.startHour,
    endHour: p.endHour,
    available: p.available,
    rating: p.ratingAvg,
    reviews: p.ratingCount,
    services: p.services
      .filter((s) => s.category?.active)
      .map((s) => ({ categoryId: s.category.id, name: s.category.name, price: s.price })),
  };
}

const findProvider = async (id) =>
  (await User.findOne({ _id: id, ...listed }).populate('profile.services.category')) || fail(404, 'Provider not found');

router.get('/categories', async (req, res) => {
  res.json(await Category.find({ active: true }).sort('name'));
});

router.get('/cities', async (req, res) => {
  const users = await User.find(listed, 'city');
  res.json([...new Set(users.map((u) => u.city).filter(Boolean))].sort());
});

router.get('/providers', async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const city = String(req.query.city || '').trim().toLowerCase();
  const category = String(req.query.category || '');
  const maxPrice = Number(req.query.maxPrice) || Infinity;
  const minRating = Number(req.query.minRating) || 0;

  // shortcut: filters in memory, move into the database query beyond a few thousand providers
  const users = await User.find(listed).populate('profile.services.category');
  const results = users.map(card).flatMap((p) => {
    const services = category ? p.services.filter((s) => s.categoryId === category) : p.services;
    if (!services.length) return [];
    const fromPrice = Math.min(...services.map((s) => s.price));
    const haystack = [p.name, p.bio, ...p.services.map((s) => s.name)].join(' ').toLowerCase();
    if (q && !haystack.includes(q)) return [];
    if (city && !(p.city || '').toLowerCase().includes(city)) return [];
    if (fromPrice > maxPrice || p.rating < minRating) return [];
    return [{ ...p, fromPrice }];
  });

  const sorters = {
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    price: (a, b) => a.fromPrice - b.fromPrice,
    experience: (a, b) => b.experience - a.experience,
  };
  res.json(results.sort(sorters[req.query.sort] || sorters.rating));
});

router.get('/providers/:id', async (req, res) => {
  const user = await findProvider(req.params.id);
  const reviewed = await Booking.find({ provider: user.id, 'review.rating': { $gte: 1 } })
    .sort('-updatedAt').limit(20).populate('customer', 'name').populate('category', 'name');
  res.json({
    ...card(user),
    recentReviews: reviewed.map((b) => ({
      id: b.id,
      rating: b.review.rating,
      comment: b.review.comment,
      at: b.review.at,
      by: b.customer?.name.split(' ')[0] || 'Customer',
      service: b.category?.name,
    })),
  });
});

router.get('/providers/:id/slots', async (req, res) => {
  const user = await findProvider(req.params.id);
  res.json(await openHours(user, String(req.query.date || '')));
});

module.exports = router;
