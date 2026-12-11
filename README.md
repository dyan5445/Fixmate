# FixMate: Smart Local Service Booking & Management Platform

React, React Router, Tailwind CSS, Axios, Recharts, Lucide · Node.js, Express · MongoDB · JWT

## Run it

You need **Node.js 22.9 or newer**. Nothing else.

**Windows:** double-click `start.bat`.
**Any system:** `npm run dev` in this folder.

The starter installs packages if needed, creates `server/.env`, starts MongoDB
(downloaded on first run, data kept in `~/fixmate-db`), adds demo data to an empty
database and opens http://localhost:5173. Keep the window open; Ctrl+C stops it.

To use your own MongoDB or Atlas, set `MONGO_URI` in `server/.env`.

Single server for deployment: set `server/.env`, then `npm run setup && npm run build && npm start`.

## Demo accounts (password `Demo@1234`)

| Role | Email |
|---|---|
| Customer | customer@fixmate.test |
| Admin | admin@fixmate.test |

Remove the demo accounts before putting this online. The demo database also gets
providers in Pune, Mumbai, Bangalore, Delhi, Hyderabad, Chennai, Kolkata and Ahmedabad.

## How it works

1. The admin adds and manages providers. Providers do not sign up or log in.
2. A provider is approved when they have: a 10-digit mobile number, a city, 2+ years of experience,
   a description of 30+ characters, services priced ₹99 to ₹50,000, 3+ working days,
   4+ hours a day and an ID proof checked by the admin (`server/src/criteria.js`).
3. A customer picks a free one-hour slot and the booking is confirmed at once. Two people cannot take the same slot.
4. The admin sees the booking details and records progress: Booked → In progress → Completed (or Cancelled).
5. The customer sees the provider's phone number and can message FixMate (the admin) on the booking.
6. After completion the customer can rate once, and can file a complaint.

## Folders

```
server/src/models.js    database schemas (User, Category, Booking, Complaint)
server/src/routes/      API: auth, public, bookings, admin, provider (admin's provider management)
server/src/slots.js     availability rules
server/test/            end-to-end API test (`npm test`)
client/src/pages/       screens for customer and admin
```

`npm test` downloads a temporary MongoDB the first time it runs.

## Not included

Online payments (customers pay the provider directly, "earned" is the value of completed jobs),
email/SMS notifications, password reset, photo uploads. Chat and status refresh every 5 seconds.
