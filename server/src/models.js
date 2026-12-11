const { Schema, model } = require('mongoose');

const id = (ref) => ({ type: Schema.Types.ObjectId, ref, required: true });

const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
  phone: String,
  city: String,
  address: String,
  blocked: { type: Boolean, default: false },
  // Only providers have this
  profile: {
    type: new Schema({
      bio: { type: String, default: '' },
      experience: { type: Number, default: 0 },
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      idChecked: { type: Boolean, default: false }, // admin has seen an ID proof; no ID numbers are stored
      services: [{ _id: false, category: id('Category'), price: { type: Number, required: true } }],
      days: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0 = Sunday
      startHour: { type: Number, default: 9 },
      endHour: { type: Number, default: 18 },
      available: { type: Boolean, default: true },
      ratingAvg: { type: Number, default: 0 },
      ratingCount: { type: Number, default: 0 },
    }, { _id: false }),
  },
}, { timestamps: true }));

const Category = model('Category', new Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  active: { type: Boolean, default: true },
}));

const Booking = model('Booking', new Schema({
  customer: id('User'),
  provider: id('User'),
  category: id('Category'),
  price: { type: Number, required: true }, // price at the time of booking
  date: { type: String, required: true }, // YYYY-MM-DD
  hour: { type: Number, required: true },
  address: { type: String, required: true },
  notes: { type: String, default: '' },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'in_progress', 'completed', 'rejected', 'cancelled'],
    default: 'pending',
  },
  // Unique key that stops double booking. Cancelled/rejected jobs swap it for their own id.
  slot: { type: String, required: true, unique: true },
  history: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],
  messages: [{ sender: id('User'), text: String, at: { type: Date, default: Date.now } }],
  review: { rating: Number, comment: String, at: Date },
}, { timestamps: true }));

const Complaint = model('Complaint', new Schema({
  booking: id('Booking'),
  by: id('User'),
  subject: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  response: { type: String, default: '' },
}, { timestamps: true }));

module.exports = { User, Category, Booking, Complaint };
