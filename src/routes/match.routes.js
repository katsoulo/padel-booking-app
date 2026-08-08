import express from 'express';
import { registerMatch, createMatchRequestHandler, listOpenMatchRequestsHandler, joinMatchRequestHandler, suggestPlayersHandler } from '../controllers/match.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

//Tο path συνδυαζεται με το '/matches' prefix από το index.js
//Τελικό URL:POST /matches/register
router.post('/request-open', requireAuth, createMatchRequestHandler);
router.get('/open', requireAuth, listOpenMatchRequestsHandler);
router.post('/open/:id/join', requireAuth, joinMatchRequestHandler);
router.get('/suggest-players', requireAuth, suggestPlayersHandler);

export default router;