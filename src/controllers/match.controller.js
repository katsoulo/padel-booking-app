import { request } from 'express';
import { createMatch, createMatchRequest, addPlayerToMatchRequest, removePlayerFromMatchRequest, removeAnonymousSlot, getOpenMatchRequests, joinMatchRequest, suggestPlayers, getMyJoinedMatchRequests, leaveMatchRequest, findSimilarOpenMatchRequest,removeGuestFromMatchRequest } from '../services/match.service.js';
import { handleControllerError } from '../utils/errorHandler.js';

//Χειριζεται POST /matches/register,καταγράφει νεο ματς και ενημερώνει ratings
async function registerMatch(req, res) {
    try {
        const { courtId, matchType, bookingId, team1Players, team2Players, team1Score, team2Score } = req.body;
        
        //Eλεγχος πριν φτάσουμε στη βάση
        if (
            !courtId || !matchType || !team1Players || !team2Players ||
            team1Score === undefined || team2Score === undefined
        ) {
            return res.status(400).json({ message: 'Λειπουν Υποχρεωτικά πεδία!'});
        } 
        
        //Eλεγχοςκάθε ομάδα να έχει ίδιο αριθμό παικτών(για τενις 1,για παντελ 2)
        //εξερτατε απο type γηπεδου,ελεγχεταισ στο service
        if (team1Players.length !==  team2Players.length ) {
            return res.status(400).json({ message: 'Oι ομάδες πρέπει να εχουν τον ίδιο αριθμό παικτών.' });
        }
        
    const result = await createMatch ({ courtId, matchType, bookingId, team1Players, team2Players, team1Score, team2Score});
    res.status(201).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την καταγραφή του ματς.');
    }
}

//Χειρίζετα Post/macthes/request-open δημιουργει νεο αιτημα για ματς
async function createMatchRequestHandler(req, res) {
    try {
        const creatorId = req.user.userId;
        const { courtId, requestedTime, playersNeeded, durationMinutes, isFriendlyMatchRequest, teammateIds, teammateGuestNames } = req.body;

    if (!courtId || !requestedTime || !playersNeeded || !durationMinutes) {
        return res.status(400).json({ message: 'Λείπουν υποχρεωτικά πεδία (courtId, requestedTime, playersNeeded, durationMinutes).' });
    }

    const matchRequest = await createMatchRequest({ creatorId, courtId, requestedTime, playersNeeded, durationMinutes,  isFriendlyMatchRequest, teammateIds: teammateIds || [], teammateGuestNames: teammateGuestNames || [],  });
    res.status(201).json(matchRequest);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα τη δημιουργία του αιτήματος');
    }
}

//Χειρίζεται GET/matches/open λιστα ολων των ανοιχτων αιτηματων
async function listOpenMatchRequestsHandler(req, res) {
    try {
        const requests = await getOpenMatchRequests();
        res.status(200).json(requests);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ανάκτηση ανοιχτλων αιτηματων');
    }
}

//Χειρίζεται Post/matches/open/:id/join ο παικτης μπαινει σε ανοιχο αιημα
async function joinMatchRequestHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const userId = req.user.userId;
        const { team, teammateIds, teammateGuestNames } = req.body;

        const ids = Array.isArray(teammateIds) ? teammateIds.map(Number) : [];
        if (ids.some((n) => !Number.isInteger(n))) {
            return res.status(400).json({ message: 'Μη έγκυρος συμπαίκτης' });
        }
        const guests = Array.isArray(teammateGuestNames) ? teammateGuestNames : [];

        const updated = await joinMatchRequest(matchRequestId, userId, team, ids, guests);
        res.status(200).json(updated);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατα την συμμετοχή στο ματσ');
    }
}

//Χειριζεται GET /matches/my-joined αιτηματα στα οποια συμμετεχει ο χρηστης
async function listMyJoinedMatchRequestsHandler(req, res) {
    try {
        const userId = req.user.userId;
        const requests = await getMyJoinedMatchRequests(userId);
        res.status(200).json(requests);
    } catch (err) {
        handleControllerError(err, res, "Σφάλμα κατα την ανάκτηση των ματς σου");
    }
    
} 

//Χειριζεται POST/matches/open/:id/add-player ο OWNER προσθετει χειροκινητα εναν παικτη
async function addPlayerToMatchRequestHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const ownerId = req.user.userId;
        const { userId, team, teammateIds, teammateGuestNames } = req.body;

        if (!userId) {
            return res.status(400).json({message: 'Λείπει το πειδιο userId'});
        }

        const updated = await addPlayerToMatchRequest(matchRequestId, ownerId, userId, team, teammateIds, teammateGuestNames);
        res.status(200).json(updated);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την προσθήκη παίκτη');
    }
    
}

//Χειριζεται DELETE/matches/open/:id/players/:userId ο OWNER αφαιρει εναν παικτη
async function removePlayerFromMatchRequestHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const userId = parseInt(req.params.userId);
        const ownerId = req.user.userId;

        const updated = await removePlayerFromMatchRequest(matchRequestId, ownerId, userId);
        res.status(200).json(updated);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την αφαίρεση παίκτη');
    }
}

//Χειριζεται PATCH /matches/open/:id/remove-anonymous-slot - ο OWNER αφαιρει μια ανωνυμη θεση
async function removeAnonymousSlotHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const ownerId = req.user.userId;

        const updated = await removeAnonymousSlot(matchRequestId, ownerId);
        res.status(200).json(updated);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την αφαίρεση ανώνυμης θέσης');
    }
}

//Χειρiζεται POST/matches/open/:id/leave ο παικτης αποχωρει απο ματς στο οποιο ειχε μπει
async function leaveMatchRequestHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const userId = req.user.userId;

        const result = await leaveMatchRequest(matchRequestId, userId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατα την αποχώρηση');
    }
}

//Χειρίζετα GET/macthes/suggest-player προτεινει παικτες με παρομοι elo rating(+-100)
async function suggestPlayersHandler(req, res) {
    try {
        const targetRating = parseInt( req.query.rating );
        const excludeUserId = req.user.userId; //μην προτειενεις τον ιδιο τον χρηστη
        
        if (!targetRating) {
            return res.status(400).json({ message:'To πεδιο rating ειναι υποχρεωτικό'});
        }

        const suggestions = await suggestPlayers( targetRating, excludeUserId);
        res.status(200).json(suggestions);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατά την αναζήτηση παικτων');
    }
}


//Χειριζεται GET /matches/open/suggestions βρισκει παρομοια ανοιχτα αιτηματα
//πριν ο χρηστης δημιουργησει το δικο του, ωστε να μπει σε υπαρχον ματς αν ταιριαζει
async function suggestSimilarOpenMatchesHandler(req, res) {
    try {
        const userId = req.user.userId;
        const { courtId, requestedTime, teammateCount, isFriendly } = req.query;

        if (!courtId || !requestedTime) {
            return res.status(400).json({ message: 'Λείπουν courtId ή requestedTime' });
        }

        const suggestions = await findSimilarOpenMatchRequest({
            courtId: parseInt(courtId),
            requestedTime,
            exludeUserId: userId,
            partySize: 1 + (parseInt(teammateCount) || 0),
            isFriendly: isFriendly === undefined ? undefined : isFriendly === 'true',
        });
        res.status(200).json(suggestions);
    } catch (err) {
        handleControllerError(err, res, ' Σφάλμα κατα την αναζήτηση παρόμοιων ματς');
    }
}

//Χειρίζεται DELETE /matches/open/:id/guests/:participantId - ο OWNER αφαιρεί έναν guest
async function removeGuestHandler(req, res) {
    try {
        const matchRequestId = parseInt(req.params.id);
        const participantId = parseInt(req.params.participantId);
        const ownerId = req.user.userId;

        const result = await removeGuestFromMatchRequest(matchRequestId, participantId, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την αφαίρεση guest');
    }
}


export { registerMatch, createMatchRequestHandler, listOpenMatchRequestsHandler, joinMatchRequestHandler, addPlayerToMatchRequestHandler, removePlayerFromMatchRequestHandler, removeAnonymousSlotHandler, listMyJoinedMatchRequestsHandler,suggestPlayersHandler, leaveMatchRequestHandler, suggestSimilarOpenMatchesHandler, removeGuestHandler };