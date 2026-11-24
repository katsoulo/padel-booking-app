import { createCourt, getAllCourts, getCourtsByOwner, getCourtAvailability, updateCourt, deleteCourt, createCourtBlock, getCourtBlocks, deleteCourtBlock, getCourtBlocksForDay } from '../services/court.service.js';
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
        const blockedSlots = await getCourtBlocksForDay(courtId, date); //περίοδοι μη διαθεσιμότητας (εργασίες κτλ)
        res.status(200).json({ courtId, date, bookedSlots, blockedSlots });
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


//Χειρίζεται POST/courts/:id/blocks  body: { startTime, endTime, reason? }
async function createCourtBlockHandler(req, res) {
    try {
        const courtId = parseInt(req.params.id);
        const ownerId = req.user.userId;
        const { startTime, endTime, reason } = req.body;

        if (!startTime || !endTime) {
            return res.status(400).json({ message: 'Τα startTime και endTime είναι υποχρεωτικά' });
        }

        const block = await createCourtBlock(courtId, ownerId, { startTime, endTime, reason });
        res.status(201).json(block);
    } catch (err) {
        //Αν υπάρχουν συγκρουόμενες κρατήσεις, τις στέλνουμε πίσω για να τις δείξει το frontend
        if (err.conflicts) {
            return res.status(409).json({ message: err.message, conflicts: err.conflicts });
        }
        handleControllerError(err, res, 'Σφάλμα κατά τον ορισμό μη διαθεσιμότητας.');
    }
}

//Χειρίζεται GET/courts/:id/blocks?includePast=true
async function listCourtBlocksHandler(req, res) {
    try {
        const courtId = parseInt(req.params.id);
        const ownerId = req.user.userId;
        const includePast = req.query.includePast === 'true';

        const blocks = await getCourtBlocks(courtId, ownerId, { includePast });
        res.status(200).json(blocks);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα ανάκτησης περιόδων μη διαθεσιμότητας.');
    }
}

//Χειρίζεται DELETE/courts/:id/blocks/:blockId
async function deleteCourtBlockHandler(req, res) {
    try {
        const courtId = parseInt(req.params.id);
        const blockId = parseInt(req.params.blockId);
        const ownerId = req.user.userId;

        const result = await deleteCourtBlock(courtId, blockId, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την άρση μη διαθεσιμότητας.');
    }
}

export { registerCourt, listCourts, listMyCourts,getCourtAvailabilityHandler, updateCourtHandler, deleteCourtHandler, createCourtBlockHandler, listCourtBlocksHandler, deleteCourtBlockHandler };