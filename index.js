import express from 'express';
import helmet from 'helmet';
import userRoutes from './src/routes/user.routes.js';
import authRoutes from './src/routes/auth.routes.js';
import courtRoutes from './src/routes/court.routes.js';
import bookingRoutes from './src/routes/booking.routes.js';
import matchRoutes from './src/routes/match.routes.js';
import notificationRoutes from './src/routes/notification.routes.js';
import leagueRoutes from './src/routes/league.routes.js';
import cors from 'cors';
import cron from 'node-cron';
import path from 'path';
import { sendUpcomingReminders } from './src/services/booking.service.js';
import confirmationRoutes from './src/routes/confirmation.routes.js';

const app = express();
const PORT = process.env.PORT || 3000;

//Helmet προσθέτει αυτόματα HTTP security headers (προστασία από κοινές επιθέσεις)
app.use(helmet());

const allowedOrigins = ['http://localhost:5173', 'https://padel-frontend-nine.vercel.app'];

// Regex που επιτρέπει οποιαδήποτε IP μέσα στο τοπικό δίκτυο 192.168.x.x στο port 5173,
// ώστε να μη χρειάζεται να ενημερώνουμε χειροκίνητα το CORS κάθε φορά που αλλάζει
// το IP του δικτύου (π.χ. σε άλλο Wi-Fi ή μετά από restart router)
const localNetworkRegex = /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:5173$/;

app.use(cors({
  origin: (origin, callback) => {
    // Requests χωρίς origin (π.χ. Postman) τα επιτρέπουμε
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || localNetworkRegex.test(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));


//ενδιαμεσο λογισμικό (middleware) που μετατρέπει τα εισερχόμενα δεδομένα JSON σε αντικείμενα JavaScript
app.use(express.json());

//επιβεβαιωση ότι ο server λειτουργεί κανονικα
app.get('/', (req, res) => {
  res.send('Το Padel & 5x5 API μας λειτουργεί κανονικά! ');
});

//τεστ,για debugging, επιβεβαιωση οτι ο nodemon αναγνωρίζει τις αλλαγες στον κώδικα και επανεκκινεί τον server
app.get('/ping', (req, res) => {
  res.send('pong');
});


//καθορισμός των paths για τους χρήστες, την αυθεντικοποίηση, τα γήπεδα και τις κρατήσεις
app.use('/users', userRoutes);
app.use('/auth', authRoutes);
app.use('/courts', courtRoutes);
app.use('/bookings', bookingRoutes);
app.use('/bookings', confirmationRoutes);
app.use('/matches', matchRoutes);
app.use('/notifications', notificationRoutes);
app.use('/leagues', leagueRoutes);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  setHeaders: (res) => {
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  },
}));

app.listen(PORT, () => {
  console.log(`Ο διακομιστής τρέχει στη θύρα ${PORT}`);
});

//Ελεγχει για επερχχόμενες κρατησεις καθε 15 λεπτα και στελνει υπενθυμισεις
cron.schedule('*/15 * * * *', () => {
  sendUpcomingReminders().catch((err) => console.error('Σφαλμα υπενθυμισεων: ', err));
});

//λυση για να κραταει το server ανοιχτό καθως έκανε "clean exit" μετά την εκκίνηση
setInterval(() => {}, 1 << 30);