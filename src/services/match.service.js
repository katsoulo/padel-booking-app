import  prisma  from '../config/prisma.js';
import { calculateExpectedScore, calculateNewRating } from '../utils/elo.js';
import { createNotification } from './notification.service.js';
import { createBooking } from './booking.service.js';

//Υπολογισμός μέσοου Rating παικτών
function getAverageRating(players) {
    const total = players.reduce((sum, player) => sum + player.rating, 0);
    return total / players.length;
}


//Καθοριζει ποσους παίκτες χρειάζεται κάθε ομαδα
//Τενις = 1 παίκτη/ομάδα, ο,τι άλλο (Padel,5x5) >= 2
function getRequiredTeamSize(courtType) {
    if (courtType === 'TENNIS') return 1;
    if (courtType === 'PADEL') return 2;
    return null // null(Ελευθερο) ελεγχεται αλλου
}

//Πόσες θέσεις μένουν ελεύθερες σε ένα αίτημα (ο δημιουργός μετράει ως μία θέση)
function getOpenSpots(matchRequest) {
    return matchRequest.playersNeeded + 1 - (matchRequest.participants.length + 1);
}

//Ελέγχει αν χωράει μια παρέα (partySize άτομα) στο αίτημα και σε ποια ομάδα μπαίνει.
//Ομάδες υπάρχουν μόνο σε ανταγωνιστικό Τένις/Padel. Σε φιλικό ή 5x5 μετράνε μόνο οι ελεύθερες θέσεις.
//Χρειάζεται matchRequest με participants και court.
function checkPartyFit(matchRequest, partySize, requestedTeam) {
    const team = requestedTeam === 1 ? 1 : 2; // default 2 αν δεν σταλεί ή είναι άκυρο

    if (getOpenSpots(matchRequest) < partySize) {
        return {
            ok: false,
            team,
            message: partySize > 1
                ? 'Δεν υπάρχουν αρκετές ελεύθερες θέσεις για όλη την παρέα'
                : 'Δεν υπάρχουν άλλες διαθέσιμες θέσεις',
        };
    }

    const requiredTeamSize = getRequiredTeamSize(matchRequest.court.type);
    if (requiredTeamSize === null || matchRequest.isFriendlyMatchRequest) {
        return { ok: true, team };
    }

    const teamCount = team === 1
        ? 1 + matchRequest.participants.filter((p) => p.team === 1).length // +1 για τον δημιουργό
        : matchRequest.participants.filter((p) => p.team !== 1).length;

    if (teamCount + partySize > requiredTeamSize) {
        const teamName = team === 1 ? 'Α' : 'Β';
        return {
            ok: false,
            team,
            message: partySize > 1
                ? `Η Ομάδα ${teamName} δεν έχει θέσεις για όλη την παρέα`
                : `Η Ομάδα ${teamName} είναι ήδη γεμάτη`,
        };
    }

    return { ok: true, team };
}

async function createMatch({ courtId, matchType, bookingId, team1Players, team2Players, team1Score, team2Score }) {
    //Βρίσκουμε το γήπεδο, για να μάθουμε τι σπορ θέλει να παίξει
    const court = await prisma.court.findUnique({
        where: { id: courtId },
    });

    if (!court) {
        const error = new Error('To γήπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    //Τα φιλικά ματς δεν καταγράφουν αποτέλεσμα, μόνο τα ανταγωνιστικά
    if (bookingId) {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { matchRequest: true },
        });
        if (booking?.matchRequest?.isFriendlyMatchRequest) {
            const error = new Error('Σε φιλικά ματς δεν καταγράφεται αποτέλεσμα');
            error.status = 400;
            throw error;
        }
    }

    const requiredTeamSize = getRequiredTeamSize(court.type);

    if (requiredTeamSize !== null) {
        // TENNIS ή PADEL - σταθερό μέγεθος ομάδας
        if (team1Players.length !== requiredTeamSize || team2Players.length !== requiredTeamSize) {
            const error = new Error(
                `Για γήπεδο τύπου "${court.type}" κάθε ομάδα πρέπει να έχει ${requiredTeamSize} παίκτη${requiredTeamSize > 1 ? 'ές' : ''}.`
            );
            error.status = 400;
            throw error;
        }
    } else {
        // Ελεύθερο μέγεθος (π.χ. 5X5) - αρκεί τουλάχιστον 1 παίκτης ανά ομάδα
        if (team1Players.length < 1 || team2Players.length < 1) {
            const error = new Error('Κάθε ομάδα χρειάζεται τουλάχιστον 1 παίκτη');
            error.status = 400;
            throw error;
        }
    }

    // Στα COMPETITIVE ματς, ΟΛΟΙ πρέπει να είναι εγγεγραμμένοι χρήστες (καμία guest θέση)
    if (matchType === 'COMPETITIVE') {
        const allRegistered = [...team1Players, ...team2Players].every((p) => p.userId);
        if (!allRegistered) {
            const error = new Error('Στα ανταγωνιστικά ματς όλοι οι παίκτες πρέπει να είναι εγγεγραμμένοι χρήστες');
            error.status = 400;
            throw error;
        }
    }

    const winningTeam = team1Score > team2Score ? 1 : 2;
    let allUpdates = [];

    // Το elo ενημερώνεται ΜΟΝΟ σε competitive ματς (τα φιλικά δεν αγγίζουν rating)
    if (matchType === 'COMPETITIVE') {
        const team1Ids = team1Players.map((p) => p.userId);
        const team2Ids = team2Players.map((p) => p.userId);

        const team1PlayersData = await prisma.user.findMany({ where: { id: { in: team1Ids } } });
        const team2PlayersData = await prisma.user.findMany({ where: { id: { in: team2Ids } } });

        const team1AvgRating = getAverageRating(team1PlayersData);
        const team2AvgRating = getAverageRating(team2PlayersData);

        const team1Expected = calculateExpectedScore(team1AvgRating, team2AvgRating);
        const team2Expected = calculateExpectedScore(team2AvgRating, team1AvgRating);

        const team1ActualScore = winningTeam === 1 ? 1 : 0;
        const team2ActualScore = winningTeam === 2 ? 1 : 0;

        const team1Updates = team1PlayersData.map((player) => ({
            userId: player.id,
            oldRating: player.rating,
            newRating: calculateNewRating(player.rating, team1Expected, team1ActualScore),
        }));
        const team2Updates = team2PlayersData.map((player) => ({
            userId: player.id,
            oldRating: player.rating,
            newRating: calculateNewRating(player.rating, team2Expected, team2ActualScore),
        }));

        allUpdates = [...team1Updates, ...team2Updates];

        //Ενημερώνουμε το rating κάθε παίκτη στη βάση
        for (const update of allUpdates) {
            await prisma.user.update({
                where: { id: update.userId },
                data: { rating: update.newRating },
            });
        }
    }

    //Δημιουργούμε το Match, μαζί με τους παίκτες (registered ή guest)
    const match = await prisma.match.create({
        data: {
            matchType,
            bookingId: bookingId,
            team1Score,
            team2Score,
            winningTeam,
            participants: {
                create: [
                    ...team1Players.map((p) => ({ userId: p.userId || null, guestName: p.guestName || null, team: 1 })),
                    ...team2Players.map((p) => ({ userId: p.userId || null, guestName: p.guestName || null, team: 2 })),
                ],
            },
        },
        include: {
            participants: {
                include: {
                    user: {
                        select: { id: true, fullName: true, rating: true, avatarUrl: true },
                    },
                },
            },
        },
    });

    return { match, ratingChanges: allUpdates };
}

//Δημιουργει ενα νεο ανοιχτο αιτημα για ματς.Ο δημιουργος μπαινει αυτοματα
async function createMatchRequest({ creatorId, courtId, requestedTime, playersNeeded, durationMinutes, isFriendlyMatchRequest, teammateIds = [], teammateGuestNames= [] }) {
    const court = await prisma.court.findUnique({
        where: { id: courtId },
    });

    if (!court) {
        const error = new Error('Το γήπεδο δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    //Ελεγχος να ειναι τουλαχιστον 2 ωρες μετα το ματς για να μπορει να βρει αντιπαλο
    const startTime = new Date(requestedTime);
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
    const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
    if (startTime < twoHoursFromNow) {
        const error = new Error('Το αίτημα πρέπει να είναι τουλάχιστον 2 ώρες από τώρα, για να προλάβουμε να σου βρούμε παίκτες');
        error.status = 400;
        throw error;
    }

    //Ελεγχος δηλωμενων συμπαικτων(προαιρετικο)
    const uniqueTeammateIds = [...new Set(teammateIds)];
    if (uniqueTeammateIds.length !== teammateIds.length) {
        const error = new Error('Δεν μπορείς να προσθέσεις τον ίδιο παίκτη δύο φορές');
        error.status = 400;
        throw error;
    }
    if(uniqueTeammateIds.includes(creatorId)) {
        const error = new Error('Δεν μπορείς να προσθέσεις τον εαυτό σου ως συμπαίκτη');
        error.status = 400;
        throw error;
    }

    //Guest συμπαίκτες επιτρέπονται ΜΟΝΟ σε φιλικά ματς - στο ανταγωνιστικό όλοι πρέπει να έχουν λογαριασμό
    const cleanGuestNames = teammateGuestNames.map((n) => (n || '').trim()).filter(Boolean);
    if (!isFriendlyMatchRequest && cleanGuestNames.length > 0) {
        const error = new Error('Παίκτες χωρίς λογαριασμό επιτρέπονται μόνο σε φιλικά ματς');
        error.status = 400;
        throw error;
    }

    const totalDeclaredTeammates = uniqueTeammateIds.length + cleanGuestNames.length;

    const requiredTeamSize = getRequiredTeamSize(court.type);
    if (!isFriendlyMatchRequest && requiredTeamSize !== null && totalDeclaredTeammates > requiredTeamSize - 1) {
        const error = new Error(`Μπορείς να δηλώσεις το πολύ ${requiredTeamSize - 1} συμπαίκτη${requiredTeamSize - 1 > 1 ? 'ές' : ''} για γήπεδο τύπου "${court.type}"`);
        error.status = 400;
        throw error;
    }

    if (totalDeclaredTeammates > playersNeeded) {
        const error = new Error('Δήλωσες περισσότερους συμπαίκτες από όσες θέσεις ζήτησες');
        error.status = 400;
        throw error;
    }



    // Χρησιμοποιουμε το createBooking - κανει ηδη ελεγχο για συγκρουσεις ωρας και στέλνει notification στον owner
    const booking = await createBooking({ courtId, playerId: creatorId, startTime, endTime });
    const creator = await prisma.user.findUnique({ where: { id: creatorId } });
    const openSpots = playersNeeded - uniqueTeammateIds.length;
    const requestMessage = `Ο παίκτης ${creator.fullName} ζητά ${openSpots} ακόμα ${openSpots > 1 ? 'παίκτες' : 'παίκτη'} για ματς στο "${court.name}" (${startTime.toLocaleString('el-GR', { hour12: false })}).`;
    await createNotification(court.ownerId, requestMessage, booking.id, 'JOIN_REQUEST');
    
    const matchRequest = await prisma.matchRequest.create({
        data: {
            courtId,
            creatorId,
            requestedTime: startTime,
            durationMinutes,
            playersNeeded,
            bookingId: booking.id,
            isFriendlyMatchRequest: isFriendlyMatchRequest || false,
        },
    });
    
    //Προσθετουμε τους δηλωμενους παικτες ως συμμετεχοντες (registered + guest)
    if (totalDeclaredTeammates > 0) {
        await prisma.matchRequestParticipant.createMany({
            data:  [
                ...uniqueTeammateIds.map((userId) => ({matchRequestId: matchRequest.id, userId, team: 1})),
                ...cleanGuestNames.map((guestName) => ({ matchRequestId: matchRequest.id, guestName, team: 1, addedById: creatorId })),
            ],
        });

        for (const teammateId of uniqueTeammateIds) {
            const message = `Ο παίκτης ${creator.fullName} σε πρόσθεσε ως συμπαίκτη στο ματς στο "${court.name}" (${startTime.toLocaleString('el-GR', { hour12: false })}).`;
            await createNotification(teammateId, message, booking.id, 'PLAYER_JOINED');   
        }

        //Αν οι δηλωμενοι παικτες καλυπτουν ολες τις θεσεις το αιτημα ειναι κατευθειαν FULL
        if (uniqueTeammateIds.length >= playersNeeded) {
            await prisma.matchRequest.update({
                where: { id: matchRequest.id},
                data: { status: 'FULL'},
            });
        }
    }

    const fullMatchRequest = await prisma.matchRequest.findUnique({
        where: { id: matchRequest.id },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true }},
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true}}},
            },
        },
    });

    return fullMatchRequest;
} 
//Επιστρέφει ολα τα ανοιχτά αιτήματα, με στοιχει γηπέδου/δημιουργου/συμμετεχοντων
async function getOpenMatchRequests() {
    const requests = await prisma.matchRequest.findMany({
        where: {status: 'OPEN'},
        include: {
            court: true,
            creator: { select: { id:true, fullName: true, rating:  true, avatarUrl: true}},
            participants: {
                include: { user: { select: { id: true, fullName: true, rating:true, avatarUrl: true}}}
            },
        },
        orderBy: { requestedTime: 'asc'},
    });
    return requests;
    
}

//Ενας παίκτης (μόνος ή με συμπαίκτες) μπαινει σε ανοιχτο αιτημα
async function joinMatchRequest(matchRequestId, userId, team, teammateIds = [], teammateGuestNames = []) {
    //Έλεγχος συμπαικτων
    const uniqueTeammateIds = [...new Set(teammateIds)];
    if (uniqueTeammateIds.length !== teammateIds.length) {
        const error = new Error('Δεν μπορείς να προσθέσεις τον ίδιο παίκτη δύο φορές');
        error.status = 400;
        throw error;
    }
    if (uniqueTeammateIds.includes(userId)) {
        const error = new Error('Δεν μπορείς να προσθέσεις τον εαυτό σου ως συμπαίκτη');
        error.status = 400;
        throw error;
    }

    const cleanGuestNames = teammateGuestNames.map((n) => (n || '').trim()).filter(Boolean);
    const partySize = 1 + uniqueTeammateIds.length + cleanGuestNames.length;

    let teammateUsers = [];
    if (uniqueTeammateIds.length > 0) {
        teammateUsers = await prisma.user.findMany({
            where: { id: { in: uniqueTeammateIds } },
            select: { id: true, fullName: true },
        });
        if (teammateUsers.length !== uniqueTeammateIds.length) {
            const error = new Error('Κάποιος από τους συμπαίκτες δεν βρέθηκε');
            error.status = 404;
            throw error;
        }
    }

    //Όλα γίνονται σε μία συναλλαγή: ή μπαίνουν όλοι ή κανένας
    const matchRequest = await prisma.$transaction(async (tx) => {
        //Κλειδώνουμε το αίτημα, ώστε δύο ταυτόχρονα join να μη ξεπεράσουν τις θέσεις
        await tx.$queryRaw`SELECT id FROM "MatchRequest" WHERE id = ${matchRequestId} FOR UPDATE`;

        const mr = await tx.matchRequest.findUnique({
            where: { id: matchRequestId },
            include: { participants: true, court: true },
        });

        if (!mr) {
            const error = new Error('Το αίτημα δεν βρέθηκε');
            error.status = 404;
            throw error;
        }

        if (mr.status !== 'OPEN') {
            const error = new Error('Αυτο το αίτημα δεν δέχεται πλεον παικτες');
            error.status = 409;
            throw error;
        }

        //ο δημιουργός δεν μπορεί να μπει σαν participant στο δικό του αίτημα
        if (userId === mr.creatorId) {
            const error = new Error('Είσαι ήδη μέσα σε αυτό το ματς ως δημιουργός');
            error.status = 409;
            throw error;
        }

        if (mr.participants.some((p) => p.userId === userId)) {
            const error = new Error('Εχεις ήδη μπει σε αυτό το ματς');
            error.status = 409;
            throw error;
        }

        //Οι συμπαίκτες δεν πρέπει να είναι ήδη μέσα στο ματς
        if (uniqueTeammateIds.includes(mr.creatorId)
            || mr.participants.some((p) => p.userId && uniqueTeammateIds.includes(p.userId))) {
            const error = new Error('Κάποιος από τους συμπαίκτες σου είναι ήδη μέσα σε αυτό το ματς');
            error.status = 409;
            throw error;
        }

        //Στο ανταγωνιστικό όλοι πρέπει να έχουν λογαριασμό
        if (!mr.isFriendlyMatchRequest && cleanGuestNames.length > 0) {
            const error = new Error('Παίκτες χωρίς λογαριασμό επιτρέπονται μόνο σε φιλικά ματς');
            error.status = 400;
            throw error;
        }

        //Χωράει όλη η παρέα; (θέσεις συνολικά + χωρητικότητα ομάδας)
        const fit = checkPartyFit(mr, partySize, team);
        if (!fit.ok) {
            const error = new Error(fit.message);
            error.status = 409;
            throw error;
        }

        await tx.matchRequestParticipant.createMany({
            data: [
                { matchRequestId, userId, team: fit.team },
                ...uniqueTeammateIds.map((id) => ({ matchRequestId, userId: id, team: fit.team })),
                ...cleanGuestNames.map((guestName) => ({ matchRequestId, guestName, team: fit.team, addedById: userId })),
            ],
        });

        //Αν γέμισαν όλες οι θέσεις το αίτημα γίνεται FULL
        const filledAfter = mr.participants.length + partySize + 1; // +1 για τον δημιουργό
        if (filledAfter >= mr.playersNeeded + 1) {
            await tx.matchRequest.update({
                where: { id: matchRequestId },
                data: { status: 'FULL' },
            });
        }

        return mr;
    });

    //Ειδοποιήσεις (μετά την επιτυχή συναλλαγή)
    const joiningUser = await prisma.user.findUnique({ where: { id: userId } });
    const timeText = matchRequest.requestedTime.toLocaleString('el-GR', { hour12: false });
    const partyNames = [...teammateUsers.map((t) => t.fullName), ...cleanGuestNames];

    const message = partyNames.length > 0
        ? `Ο παίκτης ${joiningUser.fullName} μπήκε στο ματς μαζί με ${partyNames.join(', ')} στο "${matchRequest.court.name}" (${timeText}).`
        : `Ο παίκτης ${joiningUser.fullName} μπήκε στο ματς στο "${matchRequest.court.name}" (${timeText}).`;

    await createNotification(matchRequest.creatorId, message, matchRequest.bookingId, 'PLAYER_JOINED');
    if (matchRequest.court.ownerId !== matchRequest.creatorId) {
        await createNotification(matchRequest.court.ownerId, message, matchRequest.bookingId, 'PLAYER_JOINED');
    }
    for (const teammate of teammateUsers) {
        const teammateMessage = `Ο παίκτης ${joiningUser.fullName} σε πρόσθεσε ως συμπαίκτη στο ματς στο "${matchRequest.court.name}" (${timeText}).`;
        await createNotification(teammate.id, teammateMessage, matchRequest.bookingId, 'PLAYER_JOINED');
    }

    return prisma.matchRequest.findUnique({
        where: { id: matchRequestId },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } } },
            },
        },
    });
}

//Ο Owner προσθέτει χειροκίνητα έναν παίκτη (και προαιρετικά συμπαίκτες/guests του) σε ανοιχτό αίτημα
//ελεγχος πως το γήπεδο ειναι του OWNER. Ίδιοι κανόνες με το joinMatchRequest (θέσεις, ομάδες, guests μόνο σε φιλικό)
async function addPlayerToMatchRequest(matchRequestId, ownerId, userId, team, teammateIds = [], teammateGuestNames = []) {
    userId = Number(userId);
    const uniqueTeammateIds = [...new Set((teammateIds ?? []).map(Number))];
    if (uniqueTeammateIds.length !== (teammateIds ?? []).length) {
        const error = new Error('Δεν μπορείς να προσθέσεις τον ίδιο παίκτη δύο φορές');
        error.status = 400;
        throw error;
    }
    if (uniqueTeammateIds.includes(userId)) {
        const error = new Error('Ο παίκτης δεν μπορεί να είναι και συμπαίκτης του εαυτού του');
        error.status = 400;
        throw error;
    }

    const cleanGuestNames = (teammateGuestNames ?? []).map((n) => (n || '').trim()).filter(Boolean);
    const partySize = 1 + uniqueTeammateIds.length + cleanGuestNames.length;

    const partyUsers = await prisma.user.findMany({
        where: { id: { in: [userId, ...uniqueTeammateIds] } },
        select: { id: true, fullName: true },
    });
    if (partyUsers.length !== 1 + uniqueTeammateIds.length) {
        const error = new Error('Κάποιος από τους παίκτες δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    //Όλα σε μία συναλλαγή: ή μπαίνουν όλοι ή κανένας
    const matchRequest = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "MatchRequest" WHERE id = ${matchRequestId} FOR UPDATE`;

        const mr = await tx.matchRequest.findUnique({
            where: { id: matchRequestId },
            include: { participants: true, court: true },
        });

        if (!mr || mr.court.ownerId !== ownerId) {
            const error = new Error('Δεν έχεις δικαίωμα σε αυτό το αίτημα');
            error.status = 403;
            throw error;
        }

        if (mr.status !== 'OPEN') {
            const error = new Error('Αυτό το αίτημα δεν δέχεται πλέον παίκτες');
            error.status = 409;
            throw error;
        }

        const everyone = [userId, ...uniqueTeammateIds];
        if (everyone.includes(mr.creatorId) || mr.participants.some((p) => p.userId && everyone.includes(p.userId))) {
            const error = new Error(partySize > 1
                ? 'Κάποιος από τους παίκτες είναι ήδη μέσα σε αυτό το ματς'
                : 'Ο παίκτης είναι ήδη μέσα σε αυτό το ματς');
            error.status = 409;
            throw error;
        }

        if (!mr.isFriendlyMatchRequest && cleanGuestNames.length > 0) {
            const error = new Error('Παίκτες χωρίς λογαριασμό επιτρέπονται μόνο σε φιλικά ματς');
            error.status = 400;
            throw error;
        }

        const fit = checkPartyFit(mr, partySize, team);
        if (!fit.ok) {
            const error = new Error(fit.message);
            error.status = 409;
            throw error;
        }

        await tx.matchRequestParticipant.createMany({
            data: [
                ...everyone.map((id) => ({ matchRequestId, userId: id, team: fit.team })),
                ...cleanGuestNames.map((guestName) => ({ matchRequestId, guestName, team: fit.team, addedById: userId })),
            ],
        });

        const filledAfter = mr.participants.length + partySize + 1; // +1 για τον δημιουργό
        if (filledAfter >= mr.playersNeeded + 1) {
            await tx.matchRequest.update({ where: { id: matchRequestId }, data: { status: 'FULL' } });
        }

        return mr;
    });

    //Ενημερώνουμε τους registered παίκτες ότι ο owner τους πρόσθεσε
    const timeText = matchRequest.requestedTime.toLocaleString('el-GR', { hour12: false });
    for (const u of partyUsers) {
        const message = `Ο ιδιοκτήτης σε πρόσθεσε στο ματς στο "${matchRequest.court.name}" (${timeText}).`;
        await createNotification(u.id, message, matchRequest.bookingId, 'PLAYER_JOINED');
    }

    return prisma.matchRequest.findUnique({
        where: { id: matchRequestId },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } } },
            },
        },
    });
}

//Ο owner αφαιρει εναν παικτη απο αιτημα (ανοιχτο η ετοιμο)
async function removePlayerFromMatchRequest(matchRequestId, ownerId, userId) {
    const matchRequest = await prisma.matchRequest.findUnique({
        where: { id: matchRequestId },
        include: { participants: true, court: true },
    });

    if (!matchRequest) {
        const error = new Error('Το αίτημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (matchRequest.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτό το αίτημα');
        error.status = 403;
        throw error;
    }

    if (userId === matchRequest.creatorId) {
        const error = new Error('Ο δημιουργός δεν μπορεί να αφαιρεθεί, μόνο να ακυρωθεί η κράτηση');
        error.status = 400;
        throw error;
    }

    const participant = matchRequest.participants.find((p) => p.userId === userId)
        ?? matchRequest.participants.find((p) => p.id === userId && !p.userId);

    if (!participant) {
        const error = new Error('Ο παίκτης δεν συμμετέχει σε αυτό το αίτημα');
        error.status = 404;
        throw error;
    }

    await prisma.matchRequestParticipant.delete({
        where: { id: participant.id },
    });

    if (matchRequest.status === 'FULL') {
        await prisma.matchRequest.update({
            where: { id: matchRequestId },
            data: { status: 'OPEN' },
        });
    }

    //Ειδοποιηση μονο αν ειναι registered - ο guest δεν εχει λογαριασμο
    if (participant.userId) {
        const message = `Ο ιδιοκτήτης σε αφαίρεσε από το ματς στο "${matchRequest.court.name}" (${matchRequest.requestedTime.toLocaleString('el-GR', { hour12: false })}).`;
        await createNotification(userId, message, matchRequest.bookingId, 'PLAYER_LEFT');
    }
    
    const updated = await prisma.matchRequest.findUnique({
        where: { id: matchRequestId },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } } },
            },
        },
    });

    return updated;
}


//Ο owner "αφαιρει" μια ανωνυμη (υπολογισμενη) θεση - αυξανει το playersNeeded κατα 1,
//μετατρεποντας μια ηδη-γεματη ανωνυμη θεση σε πραγματικη ανοιχτη/joinable θεση
async function removeAnonymousSlot(matchRequestId, ownerId) {
    const matchRequest = await prisma.matchRequest.findUnique({
        where: { id: matchRequestId },
        include: { participants: true, court: true },
    });

    if (!matchRequest) {
        const error = new Error('Το αίτημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (matchRequest.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτό το αίτημα');
        error.status = 403;
        throw error;
    }

    if (matchRequest.status !== 'OPEN') {
        const error = new Error('Αυτό το αίτημα δεν δέχεται πλέον αλλαγές');
        error.status = 409;
        throw error;
    }

    const requiredTeamSize = getRequiredTeamSize(matchRequest.court.type);
    const fixedCapacity = requiredTeamSize !== null ? requiredTeamSize * 2 : null;

    if (fixedCapacity === null) {
        const error = new Error('Αυτό το γήπεδο δεν έχει σταθερή χωρητικότητα για ανώνυμες θέσεις');
        error.status = 400;
        throw error;
    }

    const totalSpots = matchRequest.playersNeeded + 1;
    const filled = matchRequest.participants.length + 1;
    const spotsLeft = totalSpots - filled;
    const anonymousCount = Math.max(fixedCapacity - filled - spotsLeft, 0);

    if (anonymousCount <= 0) {
        const error = new Error('Δεν υπάρχει ανώνυμη θέση προς αφαίρεση');
        error.status = 400;
        throw error;
    }

    const updated = await prisma.matchRequest.update({
        where: { id: matchRequestId },
        data: { playersNeeded: matchRequest.playersNeeded + 1 },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } } },
            },
        },
    });

    return updated;
}

//Επιστρεφει στις κρατησεις μου τα ανοιχτα ματς στα οποια ο χρηστης συμμετεχει
async function getMyJoinedMatchRequests(userId) {
    const requests = await prisma.matchRequest.findMany({
        where: {
            creatorId: { not: userId},
            participants: {some: { userId}},
        },
        include: {
            court: true,
            booking: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true }},
            participants: {
                include: {user: { select: { id: true, fullName: true, rating: true, avatarUrl: true}}}
            },
        },
        orderBy : { requestedTime: 'asc'},
    });
    return requests;    
}

//Ενας παικτης αποχωρει απο το μασ που εκανε join
async function leaveMatchRequest(matchRequestId, userId) {
    const matchRequest = await prisma.matchRequest.findUnique({
        where: {id: matchRequestId},
        include: { participants: true, court: true},
    });

    if (!matchRequest) {
        const error = new Error('Το αίτημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (matchRequest.creatorId === userId) {
        const error = new Error('Ο δημιουργός δεν μπορεί να αποχωρήσει, μόνο να ακυρώσει την κράτηση');
        error.status = 400;
        throw error;
    }

    const participant = matchRequest.participants.find((p) => p.userId === userId);
    if (!participant) {
        const error = new Error('Δεν συμμετέχεις σε αυτό το αίτημα');
        error.status = 404;
        throw error;
    }

    await prisma.matchRequestParticipant.delete({
        where: {id: participant.id},
    })

    //Αν το αιτημα ηταν FULL τωωρα ξανανοιγει αφου αδειαζει θεση
    if (matchRequest.status === 'FULL') {
        await prisma.matchRequest.update({
            where: {id: matchRequestId},
            data: {status: 'OPEN'},
        });
    }

    const leavingUser = await prisma.user.findUnique({where: { id: userId}});
    const message = `Ο παίκτης ${leavingUser.fullName} αποχώρησε από το ματς στο "${matchRequest.court.name}" (${matchRequest.requestedTime.toLocaleString('el-GR', { hour12: false })}).`;
    
    //Ειδοποιουμε τον δημιουργο του αιτηματος
    await createNotification(matchRequest.creatorId, message, matchRequest.bookingId, 'PLAYER_LEFT');

    //Ειδοποιουμε και τον OWNER του γηπεδου(αν ειναι διαφορετικο ατομο απο τον δημιουργο)
    if (matchRequest.court.ownerId !== matchRequest.creatorId){
        await createNotification(matchRequest.court.ownerId, message, matchRequest.bookingId, 'PLAYER_LEFT');
    }
    return {message : 'Αποχωρησες επιυχώς'};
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
            avatarUrl: true,
        },
        orderBy: { rating: 'asc'},
    })
    
    return suggestedPlayers;
}

//Βρίσκει ανοιχτά αιτήματα παρόμοια με αυτό που πάει να φτιάξει ο χρήστης
//(ίδιος τύπος γηπέδου, κοντινή ώρα, θέση για όλη την παρέα) ώστε να μπορεί
//να μπει σε υπάρχον ματς αντί να δημιουργήσει διπλότυπο αίτημα
async function findSimilarOpenMatchRequest({ courtId, requestedTime, exludeUserId, partySize = 1, isFriendly }) {
    const court = await prisma.court.findUnique({ where: { id: courtId } });
    if (!court) return [];

    const target = new Date(requestedTime);
    const WINDOW_MS = 90 * 60000; // +- 90 λεπτά από τη ζητούμενη ώρα
    const from = new Date(target.getTime() - WINDOW_MS);
    const to = new Date(target.getTime() + WINDOW_MS);

    const candidates = await prisma.matchRequest.findMany({
        where: {
            status: 'OPEN',
            requestedTime: { gte: from, lte: to },
            court: { type: court.type },
            creatorId: { not: exludeUserId },
            ...(isFriendly !== undefined && { isFriendlyMatchRequest: isFriendly }),
        },
        include: {
            court: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } } },
            },
        },
        orderBy: { requestedTime: 'asc' },
    });

    //Κρατάμε μόνο τα ματς όπου χωράει η παρέα σου (εσύ + συμπαίκτες) και δεν συμμετέχεις ήδη
    const filtered = candidates.filter((m) => {
        const alreadyIn = m.participants.some((p) => p.user?.id === exludeUserId);
        return !alreadyIn && checkPartyFit(m, partySize, 2).ok;
    });

    return filtered.slice(0, 5);
}

//Ο owner αφαιρεί έναν guest (παίκτη χωρίς λογαριασμό) από αίτημα
async function removeGuestFromMatchRequest(matchRequestId, participantId, ownerId) {
    //userId: null = εγγυάται ότι πρόκειται για guest και όχι για registered παίκτη
    const participant = await prisma.matchRequestParticipant.findFirst({
        where: { id: participantId, matchRequestId, userId: null },
        include: { matchRequest: { include: { court: true } } },
    });

    if (!participant) {
        const error = new Error('Ο guest δεν βρέθηκε σε αυτό το αίτημα');
        error.status = 404;
        throw error;
    }

    if (participant.matchRequest.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτό το αίτημα');
        error.status = 403;
        throw error;
    }

    await prisma.matchRequestParticipant.delete({ where: { id: participantId } });

    //Αν ήταν γεμάτο, ξανανοίγει αφού αδειάζει θέση
    if (participant.matchRequest.status === 'FULL') {
        await prisma.matchRequest.update({
            where: { id: matchRequestId },
            data: { status: 'OPEN' },
        });
    }

    return { message: 'Ο guest αφαιρέθηκε' };
}

export { createMatch, createMatchRequest, suggestPlayers, getOpenMatchRequests, joinMatchRequest, addPlayerToMatchRequest, removePlayerFromMatchRequest,removeAnonymousSlot, getMyJoinedMatchRequests, leaveMatchRequest, findSimilarOpenMatchRequest, removeGuestFromMatchRequest};