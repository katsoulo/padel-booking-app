import prisma from '../config/prisma.js';

// Επιστροφή όλων των χρηστών, χωρίς τα password 
async function getAllUsers() {
    const users = await prisma.user.findMany({
        select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            rating: true,
            createdAt: true,
            // Επιστροφή των δεδομένων του χρήστη χωρίς το password για ασφάλεια
        }
    });

    return users;
}

//Επιστρέφει το ιστορικό ενός παίκτη
async function getMatchesByUser(userId) {
    const matchParticipation = await prisma.matchParticipants.findMany ({
        where: { userId },
        include: {
            match: {
                include: {
                    participants: {
                        include: {
                            user: {
                                select: { id:true, fullName: true, rating: true},
                            },
                        },
                    },
                },
            },
        },
    });
    return matchParticipation;
}



  export { getAllUsers, getMatchesByUser };