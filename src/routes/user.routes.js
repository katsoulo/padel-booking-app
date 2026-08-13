import express from 'express';
import { getUsers,getMyMatches, getLeaderboardHandler, getMyStats, getUserByIdHandler, getUserStatsByIdHandler, getUserMatchesByIdHandler, searchUsersHandler } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
const router = express.Router();

//οι διαδρομές είναι με βάση το '/users' στο index.js
//πληρες url: GET/users/, GET /users/me/matches
router.get('/',getUsers);
router.get('/me/matches', requireAuth, getMyMatches);
router.get('/me/stats', requireAuth, getMyStats);
router.get('/leaderboard', getLeaderboardHandler);
router.get('/search', requireAuth, searchUsersHandler);
router.get('/:id', requireAuth, getUserByIdHandler);
router.get('/:id/stats', requireAuth, getUserStatsByIdHandler);
router.get('/:id/matches', requireAuth, getUserMatchesByIdHandler);

export default router;