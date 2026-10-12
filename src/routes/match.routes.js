import express from 'express';
import { registerMatch, createMatchRequestHandler, listOpenMatchRequestsHandler,addPlayerToMatchRequestHandler, removePlayerFromMatchRequestHandler, removeAnonymousSlotHandler, joinMatchRequestHandler, suggestPlayersHandler, listMyJoinedMatchRequestsHandler, leaveMatchRequestHandler, suggestSimilarOpenMatchesHandler, removeGuestHandler } from '../controllers/match.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

//Tο path συνδυαζεται με το '/matches' prefix από το index.js
//Τελικό URL:POST /matches/register
router.post('/register', requireAuth, requireRole('OWNER'), registerMatch);
router.post('/request-open', requireAuth, createMatchRequestHandler);
router.get('/open', requireAuth, listOpenMatchRequestsHandler);
router.get('/open/suggestions', requireAuth, suggestSimilarOpenMatchesHandler);
router.post('/open/:id/join', requireAuth, joinMatchRequestHandler);
router.get('/suggest-players', requireAuth, suggestPlayersHandler);
router.post('/open/:id/add-player', requireAuth, requireRole('OWNER'), addPlayerToMatchRequestHandler);
router.delete('/open/:id/players/:userId', requireAuth, requireRole('OWNER'), removePlayerFromMatchRequestHandler);
router.patch('/open/:id/remove-anonymous-slot', requireAuth, requireRole('OWNER'), removeAnonymousSlotHandler);
router.get('/my-joined', requireAuth, listMyJoinedMatchRequestsHandler);
router.post('/open/:id/leave', requireAuth, leaveMatchRequestHandler);
router.delete('/open/:id/guests/:participantId', requireAuth, requireRole('OWNER'), removeGuestHandler);

export default router;