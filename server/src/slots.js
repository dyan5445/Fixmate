const { Booking } = require('./models');
const { fail } = require('./util');

const MAX_DAYS_AHEAD = 60;
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const slotKey = (providerId, date, hour) => `${providerId}|${date}|${hour}`;

// Hours the provider can still take on a date. Uses the server's local time zone.
async function openHours(provider, date, now = new Date()) {
  const day = new Date(`${date}T00:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || isoDate(day) !== date) {
    fail(400, 'Pick a valid date');
  }
  const p = provider.profile;
  const last = new Date(now);
  last.setDate(last.getDate() + MAX_DAYS_AHEAD);
  if (!p.available || !p.days.includes(day.getDay()) || day > last) return [];

  const hours = [];
  for (let h = p.startHour; h < p.endHour; h++) {
    if (new Date(`${date}T${pad(h)}:00`) > now) hours.push(h);
  }
  const taken = await Booking.find({ slot: { $in: hours.map((h) => slotKey(provider.id, date, h)) } }, 'hour');
  const busy = new Set(taken.map((b) => b.hour));
  return hours.filter((h) => !busy.has(h));
}

module.exports = { openHours, slotKey, isoDate };
