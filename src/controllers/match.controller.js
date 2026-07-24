import { createMatch, requestMatch, suggestPlayers } from '../services/match.service.js';

//Χειριζεται POST /matches/register,καταγράφει νεο ματς και ενημερώνει ratings
async function registerMatch(req, res) {
    try {
        const { team1PlayerIds, team2PlayerIds, team1Score, team2Score } = req.body;
        
        //Eλεγχος πριν φτάσουμε στη βάση
        if (
            !team1PlayerIds || !team2PlayerIds ||
            team1Score === undefined || team2Score === undefined
        ) {
            return res.status(400).json({ message: 'Λειπουν Υποχρεωτικά πεδία!'});
        } 
        
        //Eλεγχοςκάθε ομάδα να έχει 2 παίκτες
        if (team1PlayerIds.length !== 2 || team2PlayerIds.length !== 2) {
            return res.status(400).json({ message: 'Κάθε ομάδα πρέπει να εχει 2 παίκτες.' });
        }
        
    const result = await createMatch ({ team1PlayerIds, team2PlayerIds, team1Score, team2Score});
    res.status(201).json(result);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status: 500;
        const msg = err && err.message ? err.message: 'Σφαλμα κατα την καταγραφή του ματς.';
        res.status(status).json({ message: msg});
    }
}

//Χειρίζετα Post/macthes/request o παικτης ζητα να του βρούμε αντίπαλο
async function requestMatchHandler(req, res) {
    try {
        const playerId = req.user.userId;
        const { courtId, requestedTime, playersNeeded } = req.body;

        if(!courtId || !requestedTime || !playersNeeded ) {
            return res.status(400).json({message: 'Λείπουν υποχρεωτικά πεδία (courtId, requestedTime, playersNeeded).' });
        }
        
        const result = await requestMatch({ playerId, courtId, requestedTime, playersNeeded});
        res.status(201).json(result);
    } catch (err) {
        console.error(err);
        const status = err && err.status ? err.status : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα κατά την αποστολή του αιτηαματος'
        res.status(status).json({ message: msg});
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
        console.error(err);
        res.status(500).json({ message: 'Σφαλμα κατά την αναζήτηση παικτων' });
    }
}



export { registerMatch, requestMatchHandler, suggestPlayersHandler };