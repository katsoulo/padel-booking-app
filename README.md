# Padel & 5x5 Booking Platform – Backend

REST API για κρατήσεις γηπέδων padel και 5x5, ανοιχτούς αγώνες, πρωταθλήματα και βαθμολογία παικτών (Elo).

**Frontend:** https://github.com/katsoulo/padel-frontend

## Features

- Εγγραφή και σύνδεση με **JWT** και **bcrypt**, με ρόλους χρηστών (παίκτης / ιδιοκτήτης γηπέδου)
- Κρατήσεις γηπέδων και δυνατότητα του ιδιοκτήτη να κάνει ένα γήπεδο μη διαθέσιμο για χρονικό διάστημα
- Αιτήματα για ανοιχτούς αγώνες, με συμμετοχή, αποχώρηση και προτάσεις παικτών
- **Elo rating** παικτών μετά από κάθε αγώνα και leaderboard
- Πρωταθλήματα με ομάδες, αγώνες, βαθμολογία και σκόρερ
- Ειδοποιήσεις και **αυτόματες υπενθυμίσεις** (cron job κάθε 15 λεπτά)
- Επιβεβαίωση παρουσίας παικτών (owner → player)
- Upload φωτογραφίας προφίλ (Multer)
- Ασφάλεια: Helmet, CORS allowlist, rate limiting, validation με express-validator

## Tech stack

Node.js · Express 5 · PostgreSQL · Prisma 7 · JWT · bcrypt · Multer · node-cron · Helmet · express-rate-limit · express-validator

## Δομή

```
index.js            Είσοδος της εφαρμογής (middleware, routes, cron job)
prisma/             schema.prisma (14 μοντέλα) και migrations
src/routes/         Ορισμός endpoints
src/controllers/    Διαχείριση request/response
src/services/       Επιχειρησιακή λογική
src/middleware/     Authentication και upload
src/utils/          Elo υπολογισμός, error handler
```

Κύρια endpoints: `/auth`, `/users`, `/courts`, `/bookings`, `/matches`, `/notifications`, `/leagues`.

## Εγκατάσταση

Απαιτείται Node.js 20+ και μια βάση PostgreSQL.

1. Κλωνοποίηση και εξαρτήσεις:
   ```bash
   git clone https://github.com/katsoulo/padel-booking-app.git
   cd padel-booking-app
   npm install
   ```
2. Δημιούργησε αρχείο `.env` (δες το `.env.example`):
   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME
   JWT_SECRET=βάλε-ένα-μεγάλο-τυχαίο-κείμενο
   JWT_EXPIRES_IN=7d
   PORT=3000
   ```
3. Δημιούργησε τους πίνακες:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
4. Ξεκίνησε τον server:
   ```bash
   npm run dev
   ```
   Ο server τρέχει στο `http://localhost:3000`.

Σημείωση: το `npm run dev` φορτώνει το `.env` αυτόματα (`nodemon --env-file=.env`). Για παραγωγή: `node --env-file=.env index.js`.

## CORS

Στο `index.js` επιτρέπονται το `http://localhost:5173` και το deployed frontend. Αν τρέχεις το frontend αλλού, πρόσθεσε το origin στη λίστα `allowedOrigins`.

## Τι μου έμαθε / επόμενα βήματα

- Σχεδίαση σχεσιακής βάσης με Prisma (14 μοντέλα, σχέσεις και migrations)
- Αρχιτεκτονική σε layers (routes → controllers → services)
- Πιθανές βελτιώσεις: αυτοματοποιημένα tests και τεκμηρίωση API (π.χ. OpenAPI)
