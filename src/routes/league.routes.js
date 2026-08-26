import express, { Router } from "express";
import { 
    registerLeague,
    listMyLeagues,
    listAllLeagues,
    joinLeagueHandler,
    getLeagueHandler,
    deleteLeagueHandler,
    getStandingsHandler,
    getTopScorersHandler,
    registerTeam,
    updateTeamHandler,
    withdrawTeamHandler,
    listTeams,
    registerMatch,
    listMatches,
    updateMatchHandler,
    deleteMatchHandler,
    registerMatchResultHandler,
} from '../controllers/league.controller.js';
import {requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { getStandings } from "../services/league.service.js";

const router = express.Router();

//Διαδρομες με βαση το '/leagues' στο index.js
//POST/leagues/register, GET/leagues/my-leagues,
router.post('/register', requireAuth, requireRole('OWNER'), registerLeague);
router.get('/my-leagues', requireAuth, requireRole('OWNER'), listMyLeagues);
router.get('/', listAllLeagues);
router.post('/:leagueId/join', requireAuth, joinLeagueHandler);
router.get('/:id', getLeagueHandler);
router.delete('/:id', requireAuth, requireRole('OWNER'), deleteLeagueHandler);
router.get('/:id/standings', getStandingsHandler);
router.get('/:id/top-scorers', getTopScorersHandler);

router.post('/:leagueId/teams', requireAuth, requireRole('OWNER'), registerTeam);
router.get('/:leagueId/teams', listTeams);
router.patch('/:leagueId/teams/:teamId', requireAuth, requireRole('OWNER'), updateTeamHandler);
router.delete('/:leagueId/teams/:teamId', requireAuth, requireRole('OWNER'), withdrawTeamHandler);

router.post('/:leagueId/matches', requireAuth, requireRole('OWNER'), registerMatch);
router.get('/:leagueId/matches', listMatches);
router.patch('/:leagueId/matches/:matchId', requireAuth, requireRole('OWNER'), updateMatchHandler);
router.delete('/:leagueId/matches/:matchId', requireAuth, requireRole('OWNER'), deleteMatchHandler);
router.patch('/:leagueId/matches/:matchId/result', requireAuth, requireRole('OWNER'), registerMatchResultHandler);

export default router;