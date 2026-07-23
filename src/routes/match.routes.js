import express from 'express';
import { registerMatch, requestMatchHandler } from '../controllers/match.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

//Tο path συνδυαζεται με το '/matches' prefix από το index.js
//Τελικό URL:POST /matches/register
router.post('/register', requireAuth, registerMatch);
router.post('/request', requireAuth, requestMatchHandler);

export default router;