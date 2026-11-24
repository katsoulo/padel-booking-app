import prisma from '../config/prisma.js';
import path from 'path';
import fs from 'fs';

// Επιστροφή όλων των χρηστών, χωρίς τα password 
async function getAllUsers() {
    const users = await prisma.user.findMany({
        select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            rating: true,
            avatarUrl: true,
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
                                select: { id:true, fullName: true, rating: true, avatarUrl: true},
                            },
                        },
                    },
                },
            },
        },
    });
    return matchParticipation;
}


//Αναζητηση χρηστων με βαση το ονομα για προσθηκη συμπαικτη
async function searchUsers(query, excludeUserId) {
    if (!query || query.trim().length < 2 ) return [];

    const users = await prisma.user.findMany({
        where: {
            role: 'PLAYER',
            id: {not: excludeUserId},
            fullName: {contains: query, mode: 'insensitive'},
        },
        select: {
            id: true,
            fullName: true,
            rating: true,
            avatarUrl: true,
        },
        orderBy: { fullName: 'asc'},
        take: 10,
    });
    
    return users;
}

//Ενημερωνει ονοματεπωνο και τηλεφωνο συνδεμενου χρηστη
async function updateUser(userId, {fullName, phone}) {
    const data = {};

    if (fullName !== undefined) {
        if (!fullName.trim()) {
            const error = new Error('Το όνομα δεν μπορεί να είναι κενό');
            error.status = 400;
            throw error;
        }
        data.fullName = fullName.trim();
    }

    if (phone !== undefined) {
        data.phone = phone?.trim() || null; //επιτρέπουμε και άδειο(πχ διαγραφη)
    }

    const updatedUser = await prisma.user.update({
        where: { id: userId},
        data,
        select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            role: true,
            rating: true,
            createdAt: true,
        },
    });

    return updatedUser
    
}


//Πινακας με βαθμολογιες elo (φθινουσα σειρά)
async function getLeaderboard() {
    const players = await prisma.user.findMany({
        where: { role: 'PLAYER'}, //μονο players,οχι owener
        select: {
            id:true,
            fullName: true,
            avatarUrl: true,
            rating: true,
        },
        orderBy: { rating: 'desc' }, //μεγαλυτερο rating πρωτα
    });
    return players;
}

//Υπολογιζει στατιστικα για παικτη
async function getUserStats(userId) {
    const participations = await prisma.matchParticipants.findMany({
        where: {userId},
        include: { match: true},
    });

    let wins = 0;
    let losses = 0;

    for (const participation of participations ) {
        if (participation.team == participation.match.winningTeam) {
            wins++;
        } else {
            losses ++;
        }
    }
    
    const totalMatches = wins +losses;
    const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100):0;

    return {totalMatches, wins, losses, winRate};
}

//Επιστρεφει βασικα στοιχεια ενος χρηστη για προβολη προφιλ
//requesterRole: ο ρολος του συνδεδεμενου χρηστη που κανει το αιτημα - αν ειναι
//OWNER, επιστρεφουμε επιπλεον email/phone ωστε να μπορει να επικοινωνησει με τον
//παικτη. Οι απλοι παικτες δεν βλεπουν αυτα τα στοιχεια σε προφιλ αλλων (privacy)

async function getUserById(userId, requesterRole) {
    const baseSelect = {
            id: true,
            fullName: true,
            role: true,
            rating: true,
            avatarUrl: true,
            createdAt: true
    };

    const select = requesterRole === 'OWNER' 
        ? { ...baseSelect, email: true, phone: true }
        : baseSelect;

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select,
    });


    return user;
}

//Ενημερώνει το avatarUrl του χρήστη, διαγράφει το παλιό αρχείο αν υπήρχε
async function updateUserAvatar(userId, avatarUrl) {
    const existingUser = await prisma.user.findUnique({ where: { id: userId } });

    //Διαγραφή παλιού avatar αρχείου από τον δίσκο, αν υπήρχε
    if (existingUser?.avatarUrl) {
        const oldPath = path.join(process.cwd(), existingUser.avatarUrl);
        fs.unlink(oldPath, () => {}); // αγνοούμε σφάλμα αν δεν βρεθεί το αρχείο
    }

    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { avatarUrl },
        select: {
            id: true, email: true, fullName: true, phone: true,
            avatarUrl: true, role: true, rating: true, createdAt: true,
        },
    });

    return updatedUser;
}

export { getAllUsers, getMatchesByUser, getLeaderboard, getUserStats, getUserById, searchUsers, updateUser, updateUserAvatar };