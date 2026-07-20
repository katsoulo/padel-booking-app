import express from "express";
import {registerBooking, listBookings, listMyCourtBookings, cancelBookingHandler, cancelMyBookingHandler} from "../controllers/booking.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = express.Router();

//οι διαδρομές είναι με βάση το '/bookings' στο index.js
//πληρες url: POST/bookings/register, GET/bookings/list
router.post('/register',requireAuth ,registerBooking);
router.get('/list', listBookings);
router.get('/my-court-bookings', requireAuth, requireRole('OWNER'), listMyCourtBookings);
router.patch('/:id/cancel', requireAuth, requireRole('OWNER'), cancelBookingHandler);
router.patch('/:id/cancel-my-booking', requireAuth, cancelMyBookingHandler);

export default router;