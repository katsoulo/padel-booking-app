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

//Πινακας με βαθμολογιες elo (φθινουσα σειρά)
async function getLeaderboard() {
    const players = await prisma.user.findMany({
        where: { role: 'PLAYER'}, //μονο players,οχι owener
        select: {
            id:true,
            fullName: true,
            rating: true,
        },
        orderBy: { rating: 'desc' }, //μεγαλυτερο rating πρωτα
    });
    return players;
}

  export { getAllUsers, getMatchesByUser, getLeaderboard };