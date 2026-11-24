import prisma from '../config/prisma.js';

//Δημιουργία γηπεδου,συνδεση με owner
async function createCourt({ name, type, pricePerHour, ownerId }) {
    const court = await prisma.court.create({
        data: {
            name,
            type,
            pricePerHour,
            ownerId
        }
    });
    return court;
}

//Επιστροφή όλων των γηπέδων
async function getAllCourts() {
    const courts = await prisma.court.findMany();
    return courts;
}  

//Επιστροφη γηπέδων μονο ενος συγκεκριμενου ιδιοκτήτη
async function getCourtsByOwner(ownerId) {
    const courts = await prisma.court.findMany({
        where: { ownerId},
        //τρέχουσες/μελλοντικές περίοδοι μη διαθεσιμότητας, για το badge στην κάρτα του γηπέδου
        include: {
            blocks: {
                where: { endTime: { gt: new Date() } },
                orderBy: { startTime: 'asc' },
            },
        },
    });
    return courts;
}

//Επιστρέφει τις κρατησεις για ενα γήπεδο μια συγκεκριμένη ημερομηνία(διαθεσιμοτητα)
async function getCourtAvailability(courtId, date) {
    //Oρισμος αρχης και τελους της μερας
   const startOfDay = new Date(`${date}T00:00:00.000Z`);
   const endOfDay = new Date(`${date}T23:59:59.999Z`);

    const bookings = await prisma.booking.findMany({
        where: {
            courtId,
            status: 'CONFIRMED',
            startTime: { gte: startOfDay, lte: endOfDay},
        },
        select: {
            startTime: true,
            endTime: true,
        },
        orderBy: { startTime: 'asc'}
    });

    return bookings; //οι ήδη κρατημενες ωρες,ο client υπολογίζει τι μένει ελέθευρο     
    
}

//Update σε γήπεδδο μονο απο OWNER
async function updateCourt(courtId, ownerId, updates) {
    const court = await prisma.court.findUnique({
        where: { id: courtId},
    });

    if(!court) {
        const error = new Error('Το γηπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα επεξεργασίας αυτού του γηπεδου');
        error.status = 403;
        throw error;
    }

    const updatedCourt = await prisma.court.update({
        where: { id: courtId},
        data: updates,  //πχ {name: 'νεο ονομα', pricePreHour:20 }
    });

    return updatedCourt;
}

//Διαγραφη γηπεδου μονο από OWNER
async function deleteCourt( courtId, ownerId) {
    const court = await prisma.court.findUnique({
        where: { id: courtId},
    });

    if(!court) {
        const error = new Error('Το γηπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα διαγραφής αυτού του γηπεδου');
        error.status = 403;
        throw error;
    }
    
    await prisma.court.delete ({
        where: {id: courtId},
    });

    return { message: 'Το γήπεδο διαγράφηκε!' };
}



//Ελέγχει αν ένα γήπεδο είναι μη διαθέσιμο (block) σε κάποιο χρονικό διάστημα. Επιστρέφει το block ή null.
//Χρησιμοποιείται από τη δημιουργία/μετακίνηση κρατήσεων.
async function findCourtBlockConflict(courtId, start, end, db = prisma) {
    return db.courtBlock.findFirst({
        where: {
            courtId,
            startTime: { lt: end },
            endTime: { gt: start },
        },
    });
}

//Πετάει 409 αν το γήπεδο είναι μη διαθέσιμο στο διάστημα (κοινό μήνυμα για όλες τις κρατήσεις)
async function assertCourtNotBlocked(courtId, start, end) {
    const block = await findCourtBlockConflict(courtId, start, end);
    if (block) {
        const error = new Error(
            block.reason
                ? `Το γήπεδο δεν είναι διαθέσιμο για αυτό το διάστημα (${block.reason}).`
                : 'Το γήπεδο δεν είναι διαθέσιμο για αυτό το διάστημα.'
        );
        error.status = 409;
        throw error;
    }
}

//Βοηθητικό: φορτώνει γήπεδο και ελέγχει ότι ανήκει στον owner
async function getOwnedCourtOrThrow(courtId, ownerId) {
    const court = await prisma.court.findUnique({ where: { id: courtId } });
    if (!court) {
        const error = new Error('Το γηπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }
    if (court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτό το γήπεδο');
        error.status = 403;
        throw error;
    }
    return court;
}

//Δημιουργία περιόδου μη διαθεσιμότητας. Αν υπάρχουν ήδη ενεργές κρατήσεις μέσα στο διάστημα,
//ΔΕΝ δημιουργείται και επιστρέφεται 409 με τη λίστα τους, ώστε ο owner να τις μετακινήσει/ακυρώσει πρώτα.
async function createCourtBlock(courtId, ownerId, { startTime, endTime, reason }) {
    await getOwnedCourtOrThrow(courtId, ownerId);

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start) || isNaN(end) || end <= start) {
        const error = new Error('Μη έγκυρη ημερομηνία έναρξης ή λήξης');
        error.status = 400;
        throw error;
    }
    if (end < new Date()) {
        const error = new Error('Η λήξη δεν μπορεί να είναι στο παρελθόν');
        error.status = 400;
        throw error;
    }

    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 200) : null;

    const conflicts = await prisma.booking.findMany({
        where: {
            courtId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
        },
        select: {
            id: true,
            startTime: true,
            endTime: true,
            guestName: true,
            player: { select: { fullName: true } },
        },
        orderBy: { startTime: 'asc' },
    });

    if (conflicts.length > 0) {
        const error = new Error(`Υπάρχουν ${conflicts.length} ενεργές κρατήσεις σε αυτό το διάστημα. Μετακίνησε ή ακύρωσέ τες πρώτα.`);
        error.status = 409;
        error.conflicts = conflicts;
        throw error;
    }

    return prisma.courtBlock.create({
        data: { courtId, startTime: start, endTime: end, reason: cleanReason },
    });
}

//Λίστα blocks ενός γηπέδου (μόνο τα τρέχοντα/μελλοντικά, εκτός αν includePast=true)
async function getCourtBlocks(courtId, ownerId, { includePast = false } = {}) {
    await getOwnedCourtOrThrow(courtId, ownerId);

    return prisma.courtBlock.findMany({
        where: {
            courtId,
            ...(includePast ? {} : { endTime: { gt: new Date() } }),
        },
        orderBy: { startTime: 'asc' },
    });
}

//Διαγραφή (άρση) μιας περιόδου μη διαθεσιμότητας
async function deleteCourtBlock(courtId, blockId, ownerId) {
    await getOwnedCourtOrThrow(courtId, ownerId);

    const block = await prisma.courtBlock.findUnique({ where: { id: blockId } });
    if (!block || block.courtId !== courtId) {
        const error = new Error('Η περίοδος μη διαθεσιμότητας δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    await prisma.courtBlock.delete({ where: { id: blockId } });
    return { message: 'Το γήπεδο είναι ξανά διαθέσιμο για αυτό το διάστημα.' };
}

//Blocks που αγγίζουν μια συγκεκριμένη μέρα (για το availability, public)
async function getCourtBlocksForDay(courtId, date) {
    const startOfDay = new Date(`${date}T00:00:00.000Z`);
    const endOfDay = new Date(`${date}T23:59:59.999Z`);

    return prisma.courtBlock.findMany({
        where: {
            courtId,
            startTime: { lte: endOfDay },
            endTime: { gte: startOfDay },
        },
        select: { startTime: true, endTime: true, reason: true },
        orderBy: { startTime: 'asc' },
    });
}


export { createCourt, getAllCourts, getCourtsByOwner, getCourtAvailability, updateCourt, deleteCourt,
    findCourtBlockConflict, assertCourtNotBlocked, createCourtBlock, getCourtBlocks, deleteCourtBlock, getCourtBlocksForDay };