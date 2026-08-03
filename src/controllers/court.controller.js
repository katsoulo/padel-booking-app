import { createCourt, getAllCourts, getCourtsByOwner, getCourtAvailability, updateCourt, deleteCourt} from '../services/court.service.js';
import { handleControllerError } from '../utils/errorHandler.js';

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
        handleControllerError(err, res, 'Σφάλμα  στην δημιουργία γηπεδου.');
    }
}

// GET /courts/list..λίστα με ολα τα γηπέδα
async function listCourts(req, res) {
    try {
        const courts = await getAllCourts();
        res.status(200).json(courts);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα στην ανακτηση των γηπέδων.');
    }
}

//Χειριζεται GET/courts/my-courts επιστρέφει μόνο τα γήπεδα του συνδεδεμένου owner
async function listMyCourts(req, res) {
    try {
        const ownerId = req.user.userId; //απο JWT token
        const courts = await getCourtsByOwner( ownerId);
        res.status(200).json (courts);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα στην ανάκηση γηπέδων σου!.');
    }
    
}

//Χειριζεται GET/courts/:id/availability?date=YYYY-MM-DD
async function getCourtAvailabilityHandler(req, res) {
    try {
        const courtId = parseInt(req.params.id)
        const { date } = req.query // date=2026-09-09 ερχχεται απο req.query
        
        if (!date) {
            return res.status(400).json({message:' Το πεδίο date είναι υποχρεωτικό!'});
        }

        const bookedSlots = await getCourtAvailability ( courtId, date);
        res.status(200).json({ courtId, date, bookedSlots});
    } catch (err) {
        handleControllerError(err, res,'Σφαλαμα ανακτησης διαθεσιμότητας'); 
    }
    
}

//Χειρ΄ιζεται PATCH/courts/:id update σε ενα γήπεδο
async function updateCourtHandler(req, res) {
    try {
        const courtId = parseInt ( req.params.id);
        const ownerId = req.user.userId;
        const updates = req.body; //πχ {name:'...', pricePerHour: 20}

        const updatedCourt = await updateCourt (courtId, ownerId, updates);
        res.status(200).json(updatedCourt);
    } catch(err) {
        handleControllerError(err, res, 'Σφαλμα ενημέρωσης γηπέδου');
    }

}

//Χειρίζεται DELETE/courts/:id delete σε ενα γήπεδο
async function deleteCourtHandler(req, res) {
    try {
        const courtId = parseInt(req.params.id);
        const ownerId = req.user.userId;

        const result = await deleteCourt(courtId, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατά την διαγραφή του γηπέδου.');
    }
    
}


export { registerCourt, listCourts, listMyCourts,getCourtAvailabilityHandler, updateCourtHandler, deleteCourtHandler };