import { createBooking, getAllBookings, getBookingByOwner, cancelBooking, cancelBookingAsPlayer } from '../services/booking.service.js';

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

//Χειριζεται GET/bookings/my-court-bookings επιστρέφει τις κρατήσεις μόνο στα γήπεδα του owner
async function listMyCourtBookings(req, res) {
    try {
        const ownerId = req.user.userId;  //απο JWT token
        const bookings = await getBookingByOwner(ownerId);
        res.status(200).json(bookings);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφαλμα στην ανάκτησ κρατήσεων.';
        res.status(status).json({ message: msg});
    }
}

//Χειριζεται PATCH/bookings/:id/cancel ακυρώνει μια κράτηση 
async function cancelBookingHandler(req, res) {
    try {
        const bookingId = parseInt(req.params.id); //το id ερχεται σαν string και το μετατρεπουμε σε αριθμο
        const ownerId = req.user.userId; //απο JWT token

        const updateBooking = await cancelBooking(bookingId, ownerId);
        res.status(200).json(updateBooking);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message :'Σφαλμα στην ακύρωση της κράτησης!';
        res.status(status).json({message: msg}); 
    }
    
}

//Χειριζεται PATCH/bookings/:id/cancel-my-booking ο player ακυρώνει τη δική του κράτηση
async function cancelMyBookingHandler(req, res) {
    try {
        const bookingId = parseInt(req.params.id);
        const playerId = req.user.userId;

        const updatedBooking = await cancelBookingAsPlayer (bookingId, playerId);
        res.status(200).json(updatedBooking);
    } catch(err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφαλμα στην ακύρωση της κράτησης';
        res.status(status).json ({ message: msg});
    }
    
}

export { registerBooking, listBookings, listMyCourtBookings, cancelBookingHandler, cancelMyBookingHandler };
