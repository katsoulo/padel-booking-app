import {
    createLeague,
    getLeaguesByOwner,
    getLeagueById,
    createLeagueTeam,
    getTeamsByLeague,
    createLeagueMatch,
    getMatchesByLeague,
    registerMatchResult,
    getStandings,
    getTopScorers
} from '../services/league.service.js';

//Χειρίζεται POST/leagues/register, δημιουργία νέου πρωταθλήματος
async function registerLeague(req, res) {
    try {
        const { name } = req.body;
        const ownerId = req.user.userId; //δεν μπορεί να πλαστογραφηθει ποιος είναι ο ιδιοκτήτης

        if (!name) {
            return res.status(400).json({ message: ' Το πεδίο name είναι υποχρεωτικό'});

        }

        const league = await createLeague ({ name, ownerId});
        res.status(201).json(league);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφαλμα κατά την δημιουργία πρωταθλήματος';
        res.status(status).json({ message: msg });
    }
    
}

//Χειρίζεται GET/leagues/my-leagues,πρωταθληματ συνδεμενου owner
async function listMyLeagues(req, res) {
    try {
        const ownerId = req.user.userId;
        const leagues = await getLeaguesByOwner( ownerId );
        res.status(200).json(leagues);
    } catch (err) {
        console.error (err);
        res.status(500).json ({ message: 'Σφαλμα κατά την ανάκτηση πρωταθλημάτων'});
    }
    
}

//Χειρίζεται GET/leagues/:id,πλήρη στοιχεία πρωταθληματος(δημοσιο) 
async function getLeagueHandler(req, res) {
    try {
        const leagueId = parseInt(req.params.id);
        const league = await getLeagueById(leagueId);

        if (!league) {
            return res.status(404).json({ message: 'Το πρωτάθλημα δεν βρέθηκε'});

        }

        return res.status(200).json(league);
    } catch (err) {
        console.error(err);
        res.status(500).json ({ message: 'Σφάλμα κατα την ανάκτηση πρωταθλήματος'});
    }
    
}

//Χειρίζεται GET /leagues/:id/standings, δυναμική βαθμολογία (δημόσιο)
async function getStandingsHandler(req, res) {
    try {
        const leagueId = parseInt(req.params.id);
        const standings = await getStandings(leagueId);
        res.status(200).json(standings);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Σφάλμα κατά τον υπολογισμό βαθμολογίας.' });
    }
}

//Χειριζεται GET/leagues/:id/top-scorers, πινακας σκορερ(δημοσιο)
async function getTopScorersHandler(req, res) {
    try {
        const leagueId = parseInt(req.params.id);
        const topScorers = await getTopScorers(leagueId);
        res.status(200).json(topScorers);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Σφάλμα κατά την ανάκτηση σκόρερ.'});
    }
    
}

//Χειρίζεται POST/leagues/:leagueId/teams, προσθήκη ομάδας σε πρωτάθλημα
async function registerTeam(req, res) {
    try {
        const leagueId = parseInt(req.params.leagueId);
        const ownerId = req.user.userId;
        const { name } = req.body;

        if(!name) {
            return res.status(400).json({ message: 'Το πεδίο name είναι υποχρεωτικό'});
        }

        const team = await createLeagueTeam({ leagueId, ownerId, name });
        res.status(201).json(team);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message :'Σφάλμα κατά την προσθήκη ομάδας.';
        res.status(status).json({ message: msg});
    }
    
}

//Χειρίζεται GET /leagues/:leagueId/teams, λίστα ομάδων πρωταθλήματος (δημόσιο)
async function listTeams(req, res) {
    try {
        const leagueId = parseInt(req.params.leagueId);
        const teams = await getTeamsByLeague(leagueId);
        res.status(200).json(teams);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Σφάλμα κατά την ανάκτηση ομάδων.' });
    }
}

//Χειρίζεται GET/leagues/:leagueId/teams, λίστα ομάδων πρωταθλήματος (δημόσιο)
async function registerMatch(req, res) {
    try {
        const leagueId = parseInt(req.params.leagueId);
        const ownerId = req.user.userId;
        const { team1Id, team2Id, scheduledAt} = req.body;

        if(!team1Id || !team2Id || !scheduledAt) {
            return res.status(400).json({ message: 'Λείπουν υποχρεωτικά πεδία (team1Id, team2Id, scheduledAt).'});

        }

        const match = await createLeagueMatch({ leagueId, ownerId, team1Id, team2Id, scheduledAt});
        res.status(201).json(match);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message :'Σφάλμα κατά την δημιουργία αγωνων.';
        res.status(status).json({ message: msg});
    }
    
}

//Χειρίζεται GET/leagues/:leagueId/matches, όλοι οι αγώνες πρωταθλήματος (δημόσιο)
async function listMatches(req, res) {
    try {
        const leagueId = parseInt(req.params,leagueId);
        const matches = await MatchesByLeague(leagueId);
        res.status(200).json(matches);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Σφάλμα κατά την ανάκτηση αγώνων.'});
    }
    
}

//Χειρίζεται PATCH/leagues/:leagueId/matches/:matchId/result
//Ο owner καταχωρεί αποτέλεσμα και σκορερ (που πήρε απο τον διαιτητή)
async function registerMatchResultHandler(req, res) {
    try {
        const leagueId = parseInt(req.params.leagueId);
        const matchId =  parseInt(req.params.matchId);
        const ownerId = req.user.userId;
        const { team1Score, team2Score, goals }= req.body;

        if ( team1Score === undefined || team2Score === undefined ) {
            return res.status(400).json({message: 'Λείπουν τα πεδία team1Score, team2Score.' });
        }

        const result = await registerMatchResult ({ leagueId, matchId, ownerId, team1Score, team2Score, goals });
        res.status(200).json(result);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα κατά την καταχώρηση αποτελέσματος.';
        res.status(status).json({ message:msg});
    }
    
}

export{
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
};