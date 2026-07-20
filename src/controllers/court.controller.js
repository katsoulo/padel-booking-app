import { createCourt, getAllCourts, getCourtsByOwner} from '../services/court.service.js';

// POST /courts/register..δημιουργία γηπέδου
async function registerCourt(req, res) {
    try{ 
        const { name, type, pricePerHour } = req.body;
        const ownerId = req.user.userId; // δεν μπορεί ο client να "πλαστογραφήσει" ποιος είναι ο ιδιοκτήτης

        // Έλεγχος για υποχρεωτικά πεδία πριν φτασουν στη βάση δεδομένων
        if (!name || !type || !pricePerHour || !ownerId) {
            return res.status(400).json({ message: 'Λείπουν αναγκαστικά πεδία' });
        }
    

        const court = await createCourt({ name, type, pricePerHour, ownerId });
        res.status(201).json(court);
    } catch (err) {
        console.error(err);
        const status = err && err.statusCode ? err.statusCode : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα  στην δημιουργία γηπεδου.';
        res.status(status).json({ message: msg });
    }
}

// GET /courts/list..λίστα με ολα τα γηπέδα
async function listCourts(req, res) {
    try {
        const courts = await getAllCourts();
        res.status(200).json(courts);
    } catch (err) {
        console.error(err);
        const status = err && err.statusCode ? err.statusCode : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα στην ανακτηση των γηπέδων.';
        res.status(status).json({ message: msg });
    }
}

//Χειριζεται GET/courts/my-courts επιστρέφει μόνο τα γήπεδα του συνδεδεμένου owner
async function listMyCourts(req, res) {
    try {
        const ownerId = req.user.userId; //απο JWT token
        const courts = await getCourtsByOwner( ownerId);
        res.status(200).json (courts);
    } catch (err) {
        console.error(err);
        const status = err && err.statusCode ? err.statusCode : 500;
        const msg = err && err.message ? err.message : 'Σφαλμα στην ανάκηση γηπέδων σου!.';
        res.status(status).json({ message: msg});
    }
    
}

export { registerCourt, listCourts, listMyCourts };