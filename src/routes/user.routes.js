import express from 'express';
import { getUsers,getMyMatches } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
const router = express.Router();

//οι διαδρομές είναι με βάση το '/users' στο index.js
//πληρες url: GET/users/, GET /users/me/matches
router.get('/',getUsers);
router.get('/me/matches', requireAuth, getMyMatches);

export default router;