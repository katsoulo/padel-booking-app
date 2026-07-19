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

export { createCourt, getAllCourts };