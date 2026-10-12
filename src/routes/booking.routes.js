import express from "express";
import {registerBooking, registerBookingByOwner, listBookings, listMyCourtBookings, cancelBookingHandler, cancelMyBookingHandler, listRecentBookingsForOwner, deleteBookingHandler, deleteMyBookingHandler, requestConfirmationHandler, respondConfirmationHandler, rescheduleBookingHandler} from "../controllers/booking.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = express.Router();

//οι διαδρομές είναι με βάση το '/bookings' στο index.js
//πληρες url: POST/bookings/register, GET/bookings/list
router.post('/register',requireAuth ,registerBooking);
router.post('/create-by-owner', requireAuth, requireRole('OWNER'), registerBookingByOwner);
router.get('/list', listBookings);
router.get('/my-court-bookings', requireAuth, requireRole('OWNER'), listMyCourtBookings);
router.patch('/:id/cancel', requireAuth, requireRole('OWNER'), cancelBookingHandler);
router.patch('/:id/cancel-my-booking', requireAuth, cancelMyBookingHandler);
router.get('/recent-for-owner', requireAuth, requireRole('OWNER'), listRecentBookingsForOwner);
router.delete('/:id', requireAuth, requireRole('OWNER'), deleteBookingHandler);
router.delete('/:id/my-booking', requireAuth, deleteMyBookingHandler);
router.patch('/:id/reschedule', requireAuth, requireRole('OWNER'), rescheduleBookingHandler);

//πληρες url: POST /bookings/:id/request-confirmation (owner ζητάει επιβεβαίωση)
router.post('/:id/request-confirmation', requireAuth, requireRole('OWNER'), requestConfirmationHandler);
//πληρες url: PATCH /bookings/:id/confirm (παίκτης απαντάει)
router.patch('/:id/confirm', requireAuth, respondConfirmationHandler);

export default router;