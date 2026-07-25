import  prisma  from '../config/prisma.js';
import { calculateExpectedScore, calculateNewRating } from '../utils/elo.js';
import { createNotification } from './notification.service.js';

//Υπολογισμός μέσοου Rating παικτών
function getAverageRating(players) {
    const total = players.reduce((sum, player) => sum + player.rating, 0);
    return total / players.length;
}


//Καθοριζει ποσους παίκτες χρειάζεται κάθε ομαδα
//Τενις = 1 παίκτη/ομάδα, ο,τι άλλο (Padel,5x5) >= 2
function getRequiredTeamSize(courtType) {
    return courtType === 'TENNIS' ? 1 : 2;
}

async function createMatch ({ courtId, team1PlayerIds, team2PlayerIds, team1Score, team2Score }) {
    //Βρίσκουμε το γήπεδο,για να μάθουμε τι σπορ θέλει να παίξει
    const court = await prisma.court.findUnique({
        where: {id: courtId},
    });

    if(!court) {
        const error = new Error('To γήπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;        
    }

    const requiredTeamSize = getRequiredTeamSize(court.type);

    if (team1PlayerIds.length !== requiredTeamSize || team2PlayerIds.length !== requiredTeamSize) {
        const error = new Error(
            `Για γήπεδο τύπου "${court.type}" κάθε ομάδα πρέπει να έχει ${requiredTeamSize} παίκτη${requiredTeamSize > 1 ? 'ές' : ''}.`
        );
        error.status = 400;
        throw error;
    }
    
    //Παίρνουμε τα τρέχοντα δεδομένα (rating) όλων των παικτών, πριν αλλάξει τίποτα
    const team1Players = await prisma.user.findMany({
        where: { id: { in: team1PlayerIds}},
    });
    const team2Players = await prisma.user.findMany({
        where: { id: { in: team2PlayerIds} },
    });
    //Υπολογίζουμε το μέσο rating κάθε ομάδας
    const team1AvgRating = getAverageRating(team1Players);
    const team2AvgRating = getAverageRating(team2Players);

     //Ποια ομάδα κέρδισε; (1 ή 2)
    const winningTeam = team1Score > team2Score ? 1 : 2;
    
    //Υπολογίζουμε τα αναμενόμενα σκορ κάθε ομάδας, με βάση τη διαφορά rating
    const team1Expected = calculateExpectedScore(team1AvgRating, team2AvgRating);
    const team2Expected = calculateExpectedScore(team2AvgRating, team1AvgRating);

    //Το αποτέλεσμα του ματς: 1 αν κέρδισε η ομάδα, 0 αν έχασε
    const team1ActualScore = winningTeam === 1 ? 1 : 0;
    const team2ActualScore = winningTeam === 2 ? 1 : 0; 

    //Υπολογίζουμε το νέο rating για κάθε παίκτη ξεχωριστά 
    //Βαση του δικου του rating
    const team1Updates = team1Players.map((player) =>({
        userId: player.id,
        oldRating: player.rating,
        newRating: calculateNewRating(player.rating, team1Expected, team1ActualScore),
    }));

    const team2Updates = team2Players.map((player) =>({
        userId: player.id,
        oldRating: player.rating,
        newRating: calculateNewRating(player.rating, team2Expected, team2ActualScore),

    }));

    const allUpdates = [...team1Updates, ...team2Updates];

    //Ενημερώνουμε το rating κάθε παίκτη στη βάση
    for (const update of allUpdates) {
        await prisma.user.update({
            where: {id:update.userId},
            data: { rating: update.newRating },
        });
    }

      //Δημιουργούμε το Match, μαζί με τους παικτες
      //4 για padel, 2 για τενις
      const match = await prisma.match.create({
        data: {
            team1Score,
            team2Score,
            winningTeam,
            participants: {
                create: [
                    ...team1PlayerIds.map((userId) => ({ userId, team: 1})),
                    ...team2PlayerIds.map((userId) => ({ userId, team: 2})),
                ],
            },
        },
        include: {
            participants: {
                include: {
                    user: {
                        select: {id: true, fullName: true, rating: true },
                    },
                },
            },
        },
      });
    return { match, ratingChanges: allUpdates };
}

//ένας παίκτης στελνει αίτημα στον owner να του βρει ματσ για καποια ώρα
async function requestMatch({playerId, courtId, requestedTime, playersNeeded}) {
    const court = await prisma.court.findUnique({
        where: { id: courtId},
    });

    if(!court) {
        const error = new Error('Το γήπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    const player = await prisma.user.findUnique({
        where: { id: playerId},
    });

    const formattedTime = new Date(requestedTime).toLocaleString('el-GR');
    const message = `Ο παίκτης ${player.fullName} ζητά ${playersNeeded} αντίπαλο(ους) για ματς στο γήπεδο "${court.name}", στις ${formattedTime}.`;

    await createNotification(court.ownerId, message);

    return {message: 'Το αιτημα σου στάλθηκε με επιτυχία!'};
    
}

//Προτεινει παικτες με παρόμοι elo rating(+ - 100)
async function suggestPlayers(targerRating, exludeUserId) {
    const RATING_RANGE = 100;

    const suggestedPlayers = await prisma.user.findMany ({
        where: {
            role: 'PLAYER',
            id: { not: exludeUserId }, //Μην προτεινεις το ίδιο τον χρηστη
            rating: {
                gte: targerRating - RATING_RANGE,
                lte: targerRating + RATING_RANGE,
            },
        },
        select: {
            id: true,
            fullName: true,
            rating: true,
        },
        orderBy: { rating: 'asc'},
    })
    
    return suggestedPlayers;
}



export { createMatch, requestMatch, suggestPlayers };
    

