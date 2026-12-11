const mongoose = require('mongoose');
const app = require('./app');

const { MONGO_URI, JWT_SECRET, PORT = 4000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) {
  console.error('Set MONGO_URI and JWT_SECRET. Copy .env.example to .env and edit it.');
  process.exit(1);
}

mongoose.connect(MONGO_URI)
  .then(() => app.listen(PORT, (err) => {
    if (err) {
      console.error(`Could not start the API on port ${PORT}:`, err.message);
      process.exit(1);
    }
    console.log(`FixMate API on http://localhost:${PORT}`);
  }))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
