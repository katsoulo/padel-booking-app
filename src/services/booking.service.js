import prisma from '../config/prisma.js';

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
    });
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

export { createBooking, getAllBookings };