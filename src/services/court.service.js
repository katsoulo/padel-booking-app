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



export { createCourt, getAllCourts, getCourtsByOwner, getCourtAvailability };