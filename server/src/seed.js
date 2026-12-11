// Demo data. Runs at every start: fills an empty database, and brings an older one up to date.
// `npm run seed -- --reset` wipes it first.
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Category, Booking, Complaint } = require('./models');
const { slotKey, isoDate } = require('./slots');

const PASSWORD = 'Demo@1234';
const DOMAIN = '@demo.fixmate.test';

const CATEGORIES = [
  ['Plumbing', 'Leaks, taps, pipes and bathroom fittings'],
  ['Electrical', 'Wiring, switches, fans and lights'],
  ['Cleaning', 'Home deep cleaning, kitchen and bathroom'],
  ['AC repair', 'Servicing, gas refill and installation'],
  ['Carpentry', 'Furniture repair, doors and shelves'],
  ['Painting', 'Interior and exterior wall painting'],
];

const CITIES = ['Pune', 'Mumbai', 'Bangalore', 'Delhi', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad'];
const FIRST = ['Arjun', 'Priya', 'Sanjay', 'Fatima', 'Vikram', 'Lakshmi', 'Rahul', 'Anjali',
  'Suresh', 'Neha', 'Karthik', 'Pooja', 'Manoj', 'Sunita', 'Deepak', 'Kavya'];
const LAST = ['Sharma', 'Patil', 'Reddy', 'Iyer', 'Khan', 'Banerjee', 'Mehta', 'Nair', 'Singh', 'Das', 'Gowda'];
// One provider per service in every city: [service, starting price, description]
const TRADES = [
  ['Plumbing', 299, 'Leak repair, tap and pipe fitting, bathroom work.'],
  ['Electrical', 249, 'Wiring faults, switchboards, fans and light fitting.'],
  ['Cleaning', 899, 'Deep cleaning for flats, kitchens and bathrooms.'],
  ['AC repair', 549, 'AC servicing, gas refill and new installation.'],
  ['Carpentry', 399, 'Furniture repair, door fitting and custom shelves.'],
  ['Painting', 2199, 'Interior and exterior painting with wall putty.'],
];

// Existing databases: bookings no longer wait for acceptance, approved providers count as ID checked
async function upgrade() {
  await Booking.updateMany({ status: 'pending' }, { $set: { status: 'accepted' } });
  await User.updateMany(
    { role: 'provider', 'profile.status': 'approved', 'profile.idChecked': { $exists: false } },
    { $set: { 'profile.idChecked': true } },
  );
}

const provider = (cat, password, { name, email, city, phone, bio, experience, services, status = 'approved' }) =>
  User.create({
    name, email, city, phone, password, role: 'provider',
    profile: {
      bio, experience, status, idChecked: status === 'approved',
      services: services.filter(([n]) => cat[n]).map(([n, price]) => ({ category: cat[n], price })),
    },
  });

async function cityProviders(cat, password) {
  if (await User.exists({ email: { $regex: `${DOMAIN.replaceAll('.', '\\.')}$` } })) return;
  let n = 0;
  for (const city of CITIES) {
    for (const [service, price, bio] of TRADES) {
      if (!cat[service]) continue; // the admin renamed or never had this category
      const first = FIRST[n % FIRST.length];
      const last = LAST[n % LAST.length];
      await provider(cat, password, {
        name: `${first} ${last}`, city, bio, phone: `90000${String(10000 + n)}`,
        email: `${first}.${last}.${n}${DOMAIN}`.toLowerCase(),
        experience: 2 + ((n * 5) % 13),
        services: [[service, price + (n % 4) * 50]],
      });
      n++;
    }
  }
  console.log(`Added ${n} demo providers across ${CITIES.length} cities.`);
}

async function firstRun(password) {
  const categories = await Category.create(CATEGORIES.map(([name, description]) => ({ name, description })));
  const cat = Object.fromEntries(categories.map((c) => [c.name, c.id]));

  const person = (name, email, role, city, extra = {}) =>
    User.create({ name, email, role, city, password, phone: '9000000000', ...extra });
  await person('Admin', 'admin@fixmate.test', 'admin', 'Pune');
  const customer = await person('Asha Rao', 'customer@fixmate.test', 'customer', 'Pune', {
    address: 'Flat 12, Sample Residency, Kothrud',
  });

  const pro = (name, email, city, bio, experience, services, status) =>
    provider(cat, password, { name, email, city, bio, experience, services, status, phone: '9000000000' });
  const ravi = await pro('Ravi Kumar', 'ravi@fixmate.test', 'Pune',
    'Plumber and fitter. I bring my own tools and clean up after the job.', 8, [['Plumbing', 349], ['Carpentry', 449]]);
  await pro('Meena Joshi', 'meena@fixmate.test', 'Pune',
    'Home deep cleaning with a two-person team.', 5, [['Cleaning', 999]]);
  await pro('Imran Shaikh', 'imran@fixmate.test', 'Mumbai',
    'Licensed electrician. Fans, wiring faults and AC servicing.', 11, [['Electrical', 299], ['AC repair', 599]]);
  await pro('Joseph Dsouza', 'joseph@fixmate.test', 'Pune',
    'Wall painting and waterproofing.', 6, [['Painting', 2499]], 'pending');

  const past = new Date();
  past.setDate(past.getDate() - 7);
  const date = isoDate(past);
  await Booking.create({
    customer: customer.id, provider: ravi.id, category: cat.Plumbing, price: 349,
    date, hour: 11, address: customer.address, notes: 'Kitchen tap is leaking',
    status: 'completed', slot: slotKey(ravi.id, date, 11),
    history: ['accepted', 'in_progress', 'completed'].map((status) => ({ status, at: past })),
    review: { rating: 5, comment: 'Fixed the leak quickly and explained what was wrong.', at: past },
  });
  await User.updateOne({ _id: ravi.id }, { 'profile.ratingAvg': 5, 'profile.ratingCount': 1 });

  console.log(`Seeded. Password for the demo accounts: ${PASSWORD}`);
  console.log('admin@fixmate.test, customer@fixmate.test');
}

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  const models = [User, Category, Booking, Complaint];
  if (process.argv.includes('--reset')) await Promise.all(models.map((m) => m.deleteMany({})));
  await Promise.all(models.map((m) => m.init()));
  const password = await bcrypt.hash(PASSWORD, 10);

  if (!(await User.countDocuments())) await firstRun(password);
  else await upgrade();

  // Demo providers only go into a demo database
  if (await User.exists({ email: 'admin@fixmate.test' })) {
    const cat = Object.fromEntries((await Category.find()).map((c) => [c.name, c.id]));
    await cityProviders(cat, password);
  }
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
