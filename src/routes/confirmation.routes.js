import express from "express";
import { requestConfirmation, respondConfirmation } from "../controllers/confirmation.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = express.Router();

//τελικό URL: POST /bookings/:id/request-confirmation  (owner)
router.post('/:id/request-confirmation', requireAuth, requestConfirmation);

//τελικό URL: PATCH /bookings/:id/confirm  (player)
router.patch('/:id/confirm', requireAuth, respondConfirmation);

export default router;