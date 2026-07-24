import express from 'express';
import { getUsers,getMyMatches, getLeaderboardHandler, getMyStats } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
const router = express.Router();

//οι διαδρομές είναι με βάση το '/users' στο index.js
//πληρες url: GET/users/, GET /users/me/matches
router.get('/',getUsers);
router.get('/me/matches', requireAuth, getMyMatches);
router.get('/leaderboard', getLeaderboardHandler);
router.get('/me/stats', requireAuth, getMyStats);

export default router;