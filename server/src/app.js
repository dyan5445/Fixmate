const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/public'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// After `npm run build`, the same server also serves the website
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*page}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message;
  if (err.name === 'CastError') [status, message] = [404, 'Not found'];
  else if (err.name === 'ValidationError') status = 400;
  else if (err.code === 11000) [status, message] = [409, 'That already exists'];
  if (status === 500) {
    console.error(err);
    message = 'Something went wrong on our side. Try again.';
  }
  res.status(status).json({ error: message });
});

module.exports = app;
