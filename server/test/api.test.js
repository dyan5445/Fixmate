// End-to-end API test. Uses a throwaway MongoDB (downloaded on first run),
// or set TEST_MONGO_URI to an EMPTY database, which this test will wipe.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET = 'test-only-secret';
const app = require('../src/app');
const { User, Category, Booking, Complaint } = require('../src/models');
const { isoDate } = require('../src/slots');
const { unmet } = require('../src/criteria');

let memory;
let server;
let base;

before(async () => {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri);
  for (const m of [User, Category, Booking, Complaint]) {
    await m.deleteMany({});
    await m.init();
  }
  await User.create({
    name: 'Admin', email: 'admin@t.test', role: 'admin', password: await bcrypt.hash('Passw0rd!', 4),
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
}, { timeout: 180000 });

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await memory?.stop();
});

async function call(method, url, { token, body, expect = 200 } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, expect, `${method} ${url} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

const signup = (name, role) => call('POST', '/auth/register', {
  expect: 201,
  body: { name, email: `${name}@t.test`, password: 'Passw0rd!', phone: '9000000000', city: 'Pune', role },
});

test('acceptance rules', () => {
  const good = {
    phone: '9876543210', city: 'Pune',
    profile: {
      experience: 2, bio: 'x'.repeat(30), services: [{ price: 99 }], days: [1, 2, 3], startHour: 9, endHour: 13, idChecked: true,
    },
  };
  assert.deepEqual(unmet(good), []);
  const bad = {
    phone: '12345', city: '',
    profile: { experience: 1, bio: 'short', services: [{ price: 98 }], days: [1, 2], startHour: 9, endHour: 12, idChecked: false },
  };
  assert.equal(unmet(bad).length, 8);
});

test('full booking journey for customer and admin', async () => {
  const admin = (await call('POST', '/auth/login', { body: { email: 'admin@t.test', password: 'Passw0rd!' } })).token;
  const customer = (await signup('cust', 'customer')).token;
  const other = (await signup('other', 'customer')).token;

  // Security basics: nobody can sign up as anything but a customer
  assert.equal((await signup('sneaky', 'admin')).user.role, 'customer');
  assert.equal((await signup('wannabe', 'provider')).user.role, 'customer');
  await call('POST', '/auth/login', { body: { email: { $ne: null }, password: 'x' }, expect: 400 });
  await call('POST', '/auth/login', { body: { email: 'cust@t.test', password: 'wrong-one' }, expect: 401 });
  await call('GET', '/admin/stats', { token: customer, expect: 403 });
  await call('POST', '/admin/providers', { token: customer, body: {}, expect: 403 });
  await call('GET', '/bookings', { expect: 401 });

  // Admin adds a provider; approval follows the rules
  const category = await call('POST', '/admin/categories', { token: admin, body: { name: 'Plumbing' }, expect: 201 });
  const details = {
    name: 'Pro', email: 'pro@t.test', phone: '9000000000', city: 'Pune', bio: 'Plumber with ten years of fitting work.',
    experience: 4, services: [{ category: category._id, price: 400 }],
    days: [0, 1, 2, 3, 4, 5, 6], startHour: 9, endHour: 18, available: true, idChecked: false,
  };
  const added = await call('POST', '/admin/providers', { token: admin, body: details, expect: 201 });
  const providerId = added.id;
  assert.equal(added.status, 'pending');
  assert.equal((await call('GET', '/providers')).length, 0, 'unapproved providers stay hidden');
  await call('PATCH', `/admin/providers/${providerId}/status`, { token: admin, body: { status: 'approved' }, expect: 409 });
  const saved = await call('PUT', `/admin/providers/${providerId}`, { token: admin, body: { ...details, idChecked: true } });
  assert.equal(saved.status, 'approved');
  await call('POST', '/admin/providers', { token: admin, body: details, expect: 409 });

  // Search and filters
  assert.deepEqual(await call('GET', '/cities'), ['Pune']);
  assert.equal((await call('GET', `/providers?category=${category._id}&city=pune&q=plumb`)).length, 1);
  assert.equal((await call('GET', '/providers?maxPrice=100')).length, 0);
  const pub = await call('GET', `/providers/${providerId}`);
  assert.equal(pub.email, undefined);
  assert.equal(pub.phone, undefined);

  // Booking is confirmed at once, with no double booking even when two requests arrive together
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = isoDate(tomorrow);
  const body = { providerId, categoryId: category._id, date, hour: 10, address: '1 Test Road' };
  const race = await Promise.all([customer, other].map((token) => fetch(`${base}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })));
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const winner = race[0].status === 201 ? customer : other;
  const loser = winner === customer ? other : customer;
  const id = (await race.find((r) => r.status === 201).json())._id;

  const booked = await call('GET', `/bookings/${id}`, { token: winner });
  assert.equal(booked.status, 'accepted');
  assert.equal(booked.provider.phone, '9000000000');
  assert.equal((await call('GET', `/bookings/${id}`, { token: admin })).address, '1 Test Road');
  assert.ok(!(await call('GET', `/providers/${providerId}/slots?date=${date}`)).includes(10));
  await call('GET', `/providers/${providerId}/slots?date=2026-02-30`, { expect: 400 });
  await call('POST', '/bookings', { token: loser, body: { ...body, date: '2020-01-01' }, expect: 409 });
  await call('POST', '/bookings', { token: admin, body: { ...body, hour: 12 }, expect: 403 });
  await call('GET', `/bookings/${id}`, { token: loser, expect: 404 });

  // Reschedule, chat, progress
  assert.equal((await call('PATCH', `/bookings/${id}/reschedule`, { token: winner, body: { date, hour: 11 } })).status, 'accepted');
  assert.ok((await call('GET', `/providers/${providerId}/slots?date=${date}`)).includes(10), 'old slot freed');
  await call('PATCH', `/bookings/${id}/status`, { token: winner, body: { status: 'in_progress' }, expect: 403 });
  await call('PATCH', `/bookings/${id}/status`, { token: admin, body: { status: 'completed' }, expect: 409 });
  await call('PATCH', `/bookings/${id}/status`, { token: admin, body: { status: 'toString' }, expect: 400 });
  const chat = await call('POST', `/bookings/${id}/messages`, { token: admin, body: { text: 'On the way' }, expect: 201 });
  assert.equal(chat.messages.length, 1);
  await call('POST', `/bookings/${id}/review`, { token: winner, body: { rating: 5 }, expect: 409 });
  await call('PATCH', `/bookings/${id}/status`, { token: admin, body: { status: 'in_progress' } });
  await call('PATCH', `/bookings/${id}/cancel`, { token: winner, expect: 409 });
  await call('PATCH', `/bookings/${id}/status`, { token: admin, body: { status: 'completed' } });

  // Review once, complaint, admin resolves
  await call('POST', `/bookings/${id}/review`, { token: winner, body: { rating: 4, comment: 'Good' }, expect: 201 });
  await call('POST', `/bookings/${id}/review`, { token: winner, body: { rating: 1 }, expect: 409 });
  assert.equal((await call('GET', `/providers/${providerId}`)).rating, 4);
  await call('POST', `/bookings/${id}/complaints`, { token: winner, body: { subject: 'Late', message: 'Came late' }, expect: 201 });
  const [complaint] = await call('GET', '/admin/complaints', { token: admin });
  await call('PATCH', `/admin/complaints/${complaint._id}`, { token: admin, body: { response: 'Noted' } });
  assert.equal((await call('GET', `/bookings/${id}/complaints`, { token: winner }))[0].status, 'resolved');

  // Cancel frees the slot
  const second = await call('POST', '/bookings', { token: loser, body: { ...body, hour: 14 }, expect: 201 });
  await call('PATCH', `/bookings/${second._id}/cancel`, { token: loser });
  assert.ok((await call('GET', `/providers/${providerId}/slots?date=${date}`)).includes(14));

  const stats = await call('GET', '/admin/stats', { token: admin });
  assert.equal(stats.completedValue, 400);
  assert.equal(stats.byStatus.cancelled, 1);
  assert.equal((await call('GET', '/admin/bookings?status=completed', { token: admin })).length, 1);
  const [row] = await call('GET', '/admin/providers', { token: admin });
  assert.equal(row.password, undefined);
  assert.equal(row.earned, 400);

  // Removing: refused with bookings, allowed without. Blocking hides at once.
  await call('DELETE', `/admin/providers/${providerId}`, { token: admin, expect: 409 });
  const spare = await call('POST', '/admin/providers', { token: admin, body: { ...details, email: 's@t.test' }, expect: 201 });
  await call('DELETE', `/admin/providers/${spare.id}`, { token: admin });
  await call('PATCH', `/admin/users/${providerId}/blocked`, { token: admin, body: { blocked: true } });
  assert.equal((await call('GET', '/providers')).length, 0);
});
