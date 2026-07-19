import { createBooking, getAllBookings } from '../services/booking.service.js';

//Χειριζεται POST /bookings/register..Δημιουργια νεας κρατησης

async function registerBooking(req, res) {
    try {
        const { courtId, startTime, endTime } = req.body;
        const playerId = req.user.userId; // δεν μπορεί ο client να "πλαστογραφήσει" ποιος κάνει την κράτηση

        //Ελεγχος για επιβεβαιωση πριν απο βαση
        if (!playerId || !courtId || !startTime || !endTime) {
            return res.status(400).json({ message: 'Λειπουν υποχρεωτικ πεδια' });
        }

        const booking = await createBooking({ courtId, playerId, startTime, endTime });
        res.status(201).json(booking);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message :  'Σφαλμα στην δημιουργια της κρατησης';
        res.status(status).json({ message:msg });
    }
}

//Χειρίζεται GET /bookings..Λιστα ολων των κρατησεων
async function listBookings(req, res) {
    try {
        const bookings = await getAllBookings();
        res.status(200).json(bookings);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφαλμα στη λιστα κρατησεων';
        res.status(status).json({ message:msg });
    }
}

export { registerBooking, listBookings };
