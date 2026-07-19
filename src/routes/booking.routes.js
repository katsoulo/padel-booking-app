import express from "express";
import {registerBooking, listBookings} from "../controllers/booking.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = express.Router();

//οι διαδρομές είναι με βάση το '/bookings' στο index.js
//πληρες url: POST/bookings/register, GET/bookings/list
router.post('/register',requireAuth ,registerBooking);
router.get('/list', listBookings);

export default router;