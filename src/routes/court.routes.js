import express from 'express';
import { registerCourt, listCourts, listMyCourts, getCourtAvailabilityHandler, updateCourtHandler, deleteCourtHandler} from '../controllers/court.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

//οι διαδρομές είναι με βάση το '/courts' στο index.js
//πληρες url: POST/courts/register, GET/courts/list
router.post('/register',requireAuth ,requireRole('OWNER'), registerCourt);
router.get('/list', listCourts);
router.get('/my-courts', requireAuth, requireRole( 'OWNER' ), listMyCourts);
router.get('/:id/availability', getCourtAvailabilityHandler);
router.patch('/:id', requireAuth, requireRole('OWNER'), updateCourtHandler);
router.delete('/:id', requireAuth, requireRole('OWNER'), deleteCourtHandler);

export default router;