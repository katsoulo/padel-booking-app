import  prisma  from '../config/prisma.js';
import { calculateExpectedScore, calculateNewRating } from '../utils/elo.js';

//Υπολογισμός μέσοου Rating παικτών
function getAverageRating(players) {
    const total = players.reduce((sum, player) => sum + player.rating, 0);
    return total / players.length;
}

async function createMatch ({ team1PlayerIds, team2PlayerIds, team1Score, team2Score }) {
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

      //Δημιουργούμε το Match, μαζί με τους 4 παικτες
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

export { createMatch };
    

