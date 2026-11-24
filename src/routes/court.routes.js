import express from 'express';
import { registerCourt, listCourts, listMyCourts, getCourtAvailabilityHandler, updateCourtHandler, deleteCourtHandler, createCourtBlockHandler, listCourtBlocksHandler, deleteCourtBlockHandler } from '../controllers/court.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

//οι διαδρομές είναι με βάση το '/courts' στο index.js
//πληρες url: POST/courts/register, GET/courts/list
router.post('/register',requireAuth ,requireRole('OWNER'), registerCourt);
router.get('/list', listCourts);
router.get('/my-courts', requireAuth, requireRole( 'OWNER' ), listMyCourts);
router.get('/:id/availability', getCourtAvailabilityHandler);
router.post('/:id/blocks', requireAuth, requireRole('OWNER'), createCourtBlockHandler);
router.get('/:id/blocks', requireAuth, requireRole('OWNER'), listCourtBlocksHandler);
router.delete('/:id/blocks/:blockId', requireAuth, requireRole('OWNER'), deleteCourtBlockHandler);
router.patch('/:id', requireAuth, requireRole('OWNER'), updateCourtHandler);
router.delete('/:id', requireAuth, requireRole('OWNER'), deleteCourtHandler);

export default router;