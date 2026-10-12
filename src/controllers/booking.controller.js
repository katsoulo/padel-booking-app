import { createBooking, createBookingByOwner, getAllBookings, getBookingByOwner, cancelBooking, cancelBookingAsPlayer, getRecentBookingsForOwner, deleteBooking, deleteBookingAsPlayer, requestAttendanceConfirmation, respondToConfirmation, rescheduleBooking } from '../services/booking.service.js';
import { handleControllerError } from '../utils/errorHandler.js';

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
        handleControllerError(err, res, 'Σφαλμα στην δημιουργια της κρατησης');
    }
}

//Χειρίζεται POST /bookings/create-by-owner..Owner δημιουργεί κράτηση πχ απο τηλεφωνο registered player ή guest
async function registerBookingByOwner(req, res) {
    try {
        const { courtId, playerId, guestName, guestPhone, startTime, endTime, openMatch, playersNeeded, isFriendlyMatchRequest,teammateIds, teammateGuestNames } = req.body;
        const ownerId = req.user.userId;

        if (!courtId || !startTime || !endTime) {
            return res.status(400).json({ message: 'Λείπουν υποχρεωτικά πεδία' });
        }

        const booking = await createBookingByOwner({
            courtId,
            playerId: playerId || null,
            guestName,
            guestPhone,
            startTime,
            endTime,
            ownerId,
            openMatch,
            playersNeeded,
            isFriendlyMatchRequest,
            teammateIds,
            teammateGuestNames,
        });
        res.status(201).json(booking);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα στην καταχώρηση της κράτησης');
    }
}

//Χειρίζεται GET /bookings..Λιστα ολων των κρατησεων
async function listBookings(req, res) {
    try {
        const bookings = await getAllBookings();
        res.status(200).json(bookings);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα στη λιστα κρατησεων');
    }
}

//Χειριζεται GET/bookings/my-court-bookings επιστρέφει τις κρατήσεις μόνο στα γήπεδα του owner
async function listMyCourtBookings(req, res) {
    try {
        const ownerId = req.user.userId;  //απο JWT token
        const bookings = await getBookingByOwner(ownerId);
        res.status(200).json(bookings);
    } catch (err) {
        handleControllerError(err,res, 'Σφαλμα στην ανάκτησ κρατήσεων.');
    }
}
//Χειριζεται GET/bookings/recent-for-owner προσφατα ματσ(<=48ωρρων) για πιο ευκοολη καταγραφη
async function listRecentBookingsForOwner(req, res) {
    try {
        const ownerId = req.user.userId;
        const bookings = await getRecentBookingsForOwner(ownerId);
        res.status(200).json(bookings); 
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ανάκτηση προσφατων ματς');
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
        handleControllerError(err, res, 'Σφαλμα στην ακύρωση της κράτησης!'); 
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
        handleControllerError(err, res, 'Σφαλμα στην ακύρωση της κράτησης');
    }
    
}

//Χειριζεται DELETE/bookings/:id διαγράφει οριστικα μια ακυρωμενη κράτηση απο το ιστορικό
async function deleteBookingHandler(req, res) {
    try {
        const bookingId = parseInt(req.params.id);
        const ownerId = req.user.userId;

        const result = await deleteBooking(bookingId, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά τη διαγραφή της κράτησης');
    }
}

//Χειριζεται DELETE/bookings/:id/my-booking ο player διαγράφει οριστικά μια ολοκληρωμένη δική του κράτηση
async function deleteMyBookingHandler(req, res) {
    try {
        const bookingId = parseInt(req.params.id);
        const playerId = req.user.userId;

        const result = await deleteBookingAsPlayer(bookingId, playerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά τη διαγραφή της κράτησης');
    }
}

async function requestConfirmationHandler(req, res) {
    try {
        const ownerId = req.user.userId;
        const result = await requestAttendanceConfirmation(Number(req.params.id), ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά το αίτημα επιβεβαίωσης');
    }
}

async function respondConfirmationHandler(req, res) {
    try {
        const userId = req.user.userId;
        const { status } = req.body;
        const result = await respondToConfirmation(Number(req.params.id), userId, status);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την απάντηση επιβεβαίωσης');
    }
}

//Χειρίζεται PATCH /bookings/:id/reschedule: ο owner αλλάζει την ώρα μιας κράτησης
async function rescheduleBookingHandler(req, res) {
    try {
        const bookingId = parseInt(req.params.id);
        const ownerId = req.user.userId;
        const { startTime, endTime } = req.body;

        if (!startTime || !endTime) {
            return res.status(400).json({ message: 'Λείπουν υποχρεωτικά πεδία' });
        }

        const result = await rescheduleBooking(bookingId, ownerId, startTime, endTime);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την αλλαγή ώρας');
    }
}


export { registerBooking, registerBookingByOwner, listBookings, listMyCourtBookings, listRecentBookingsForOwner, cancelBookingHandler, cancelMyBookingHandler, deleteBookingHandler,deleteMyBookingHandler,requestConfirmationHandler, respondConfirmationHandler, rescheduleBookingHandler };
