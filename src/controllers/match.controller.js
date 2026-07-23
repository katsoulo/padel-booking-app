import { createMatch, requestMatch } from '../services/match.service.js';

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
    
    


export { registerMatch, requestMatchHandler };