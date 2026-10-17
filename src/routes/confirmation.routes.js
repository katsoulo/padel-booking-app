import express from "express";
import { requestConfirmation, respondConfirmation, setConfirmationManually, acknowledgeDeclinesHandler } from "../controllers/confirmation.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";


const router = express.Router();

//τελικό URL: POST /bookings/:id/request-confirmation  (owner)
router.post('/:id/request-confirmation', requireAuth, requestConfirmation);

//τελικό URL: PATCH /bookings/:id/confirm  (player)
router.patch('/:id/confirm', requireAuth, respondConfirmation);

//τελικό URL: PATCH /bookings/:id/confirmations/:userId  (owner)
router.patch('/:id/confirmations/:userId', requireAuth, requireRole('OWNER'), setConfirmationManually);

//τελικό URL: POST /bookings/confirmations/acknowledge  (owner, "Ενημερώθηκα" στις απουσίες)
router.post('/confirmations/acknowledge', requireAuth, requireRole('OWNER'), acknowledgeDeclinesHandler);

export default router;