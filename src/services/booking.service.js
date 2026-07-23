import prisma from '../config/prisma.js';
import { createNotification } from './notification.service.js';

//Δημιουργεί κράτηση για ενα γήπεδο από ένα παίκτη
async function createBooking({ courtId, playerId, startTime, endTime }) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    //Ελεγχος για ύπαρξη κρατησης στο γηπεδο που θέλουμε να κλείσουμε
    const conflictingBooking = await prisma.booking.findFirst({
        where: {
            courtId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
        },
    });

    if (conflictingBooking) {
        const error = new Error('Το γήπεδο δεν είναι διαθέσιμο για αυτό το χρονικό διάστημα. ');
        error.status = 409; //conflict
        throw error;
    }
     
    const booking = await prisma.booking.create({
        data: {
            courtId,
            playerId,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
        },

        include: { court: true}, //για notification κρατησης
    });

    //notiification owner για κράτηση γηπέδου
    const message = `Νέα κράτηση στο γήπεδο "${booking.court.name}" (${booking.startTime.toLocaleString('el-GR')}).`;
    await createNotification(booking.court.ownerId, message);

    return booking;
}

//παίρνω ολςε τις κρατήσεις και πληροφορίες για παικτη 
async function getAllBookings() {
    const bookings = await prisma.booking.findMany({
        include: {
            court: true,
            player: {
                select: {   id: true, fullName: true, email: true },
            }
        },
    }); 
    return bookings;
}


//Επιστρεφι τις κρατήσεις στα γήπεδα ενός συγκεκριμένου ιδιοκτήτη
async function getBookingByOwner(ownerId) {
    const bookings = await prisma.booking.findMany({
        where: {
            court: {
                ownerId: ownerId, //βρίσκουμε κρατήσεις στα γήπεδα μεσω του ownerId
            },
        },
        include: {
            court: true,
            player: {
                select: { id:true, fullName: true,email: true},
            },
        },
    });;
    return bookings;
}

//Ακυρώνει μια κρατηση σε γήπεδο του συγκεκριμένου owner
async function cancelBooking(bookingId, ownerId) {
    //βρίσκουμε την κράτηση, μαζί με το γήπεδο
    const booking = await prisma.booking.findUnique({
        where:{ id: bookingId},
        include: { court: true},
    });

    if (!booking) {
        const error = new Error ('Η κρατησ δεν βρέθηκε!');
        error.status = 404; //not found
        throw error;
    }

    //Ελεγχος πως το γήπεδο αυτής της κράτησης ανήκει στον συνδεδεμένο owner
    if (booking.court.ownerId !== ownerId) {
        const error = new Error('Δεν εχεις δικαιωμα να ακυρώσεις αυτή τη κράτηση!');
        error.status = 403; // Forbidden
        throw error;        
    }

    const updatedBooking = await prisma.booking.update ({
        where: { id: bookingId },
        data: { status: 'CANCELLED'},
    });

    return updatedBooking;
}

//Ακυρωση κράτησης απο παίκτη
async function cancelBookingAsPlayer(bookingId, playerId) {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId},
        include: { court: true},
    });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρεθηκε!');
        error.status = 404;
        throw error;
    }

    if (booking.playerId !== playerId) {
        const error = new Error('Δεν εχεις δικαίωμα πρόσβασσης σε αύτη τη κράτηση!');
        error.status = 403;
        throw error;
    }
    
    const updatedBooking = await prisma.booking.update({
        where: { id: bookingId},
        data: { status: 'CANCELLED'},
    });

    //Ειδοποίηση ΟWNER πως ακυρώθηκε η κρατηση(notification)
    const message = `Η κράτηση στο γήπεδο "${booking.court.name}" (${booking.startTime.toLocaleString('el-GR')}) ακυρώθηκε από τον παίκτη.`;
    await createNotification(booking.court.ownerId, message);

    return updatedBooking;
}



export { createBooking, getAllBookings, getBookingByOwner,cancelBooking, cancelBookingAsPlayer };