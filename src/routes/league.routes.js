import express, { Router } from "express";
import { 
    registerLeague,
    listMyLeagues,
    getLeagueHandler,
    getStandingsHandler,
    getTopScorersHandler,
    registerTeam,
    listTeams,
    registerMatch,
    listMatches,
    registerMatchResultHandler
} from '../controllers/league.controller.js';
import {requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { getStandings } from "../services/league.service.js";

const router = express.Router();

//Διαδρομες με βαση το '/leagues' στο index.js
//POST/leagues/register, GET/leagues/my-leagues,
router.post('/register', requireAuth, requireRole('OWNER'), registerLeague);
router.get('/my-leagues', requireAuth, requireRole('OWNER'), listMyLeagues);
router.get('/:id', getLeagueHandler);
router.get('/id/standings', getStandingsHandler);
router.get('/:id/top-scorers', getTopScorersHandler);

router.post('/:leagueId/teams', requireAuth, requireRole('OWNER'), registerTeam);
router.get('/:id/leagueId/teams', listTeams);

router.post('/:leagueId/matches', requireAuth, requireRole('OWNER'), registerMatch);
router.get('/:leagueId/matches', listMatches);
router.patch('/:leagueId/matches/:matchId/result', requireAuth, requireRole('OWNER'), registerMatchResultHandler);

export default router;