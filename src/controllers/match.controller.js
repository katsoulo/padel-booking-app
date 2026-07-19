import { createMatch } from '../services/match.service.js';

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

export { registerMatch };