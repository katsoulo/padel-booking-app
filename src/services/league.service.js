import prisma from '../config/prisma.js';
import { createNotification } from './notification.service.js';

//Κατηγορίες πρωταθλημάτων
const VALID_SPORT_TYPE = ['5X5', 'PADEL', 'TENNIS'];

//Δημιουργία πρωταθλήματος,σύνδεση με OWNER
async function createLeague({ name, ownerId, sportType }) {

    const finalSportType = sportType || '5Χ5';

    if (!VALID_SPORT_TYPE.includes(finalSportType)) {
        const error = new Error(`Μη εγκυρο sport type. Eπιτρέπονται¨${VALID_SPORT_TYPE.join(', ')}`);
        error.status = 400 ;
        throw error;
    }

    const league =await prisma.league.create({
        data: {name, ownerId, sportType:finalSportType },
    });
    return league;
    
}

//Επιστροφη πρωταθλημάτων  ενός συγκεκριμένου owner
async function getLeaguesByOwner( ownerId) {
    const leagues = await prisma.league.findMany({
        where: { ownerId },
    });
    return leagues;
}

//Επιστροφή ΟΛΩΝ των πρωταθλημάτων (δημόσιο, browse για παίκτες)
async function getAllLeagues() {
    const leagues = await prisma.league.findMany({
        orderBy: { createdAt: 'desc' },
    });
    return leagues;
}

//Εγγραφή τρέχοντα χρήστη σε πρωτάθλημα: δημιουργεί ΝΕΑ ομάδα με captain1 τον ίδιο τον χρήστη
//και captain2 (προαιρετικά, ανάλογα με το σπορ) τον συμπαίκτη που επέλεξε
async function joinLeagueAsPlayer({ leagueId, userId, teamName, teammateId }) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId },
    });

    if (!league) {
        const error = new Error('Το πρωτάθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (!teamName || !teamName.trim()) {
        const error = new Error('Το όνομα ομάδας είναι υποχρεωτικό');
        error.status = 400;
        throw error;
    }

    await validateCaptainForSport(league.sportType, userId, teammateId || null);

    const team = await prisma.leagueTeam.create({
        data: {
            leagueId,
            name: teamName.trim(),
            captain1Id: userId,
            captain2Id: teammateId || null,
        },
    });

    return team;
}

//Επιστρροφη πλήρη στοιχείων πρωταθληματος(αγωνες+ομαδες)
async function getLeagueById(leagueId) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId },
        include: {
            teams: true,
            matches: true,
        },
    });
    return league;
}

//Ελέγχει τους αρχηγους μιας ομαδας αναλογα με το σπορ
//5x5 προαιρετικοί, Padel και οι δυο υποχρεωτικοί,
//Τεννις υποχρεωτικκος ο captain1,απογορευεται ο captain2(SINGLES)
async function validateCaptainForSport(sportType, captain1Id,captain2Id) {
    if (sportType == 'TENNIS') {
        if (!captain1Id) {
            const error = new Error ('Στο tennis leaugue απαιτείται captain1Id(o παίκτης)');
            error.status = 400;
            throw error;
        }
        if (captain2Id) {
            const error = new Error ('Δεν χρειάζεται captain2Id, τενις παιζεται 1-1(singles)');
            error.status = 400;
            throw error;
        }
    } else if (sportType == 'PADEL' ) {
        if (!captain1Id || !captain2Id) {
            const error = new Error ('Στο padel league απαιτούνται captain1Id και captain2Id(το ζευγαρι)');
            error.status = 400;
            throw error;
        }
    }

    //5x5:κανένας περιορισμός,προαιρεττικοί "υπευθυνοι επικοινωνιας"
    const IdstoCheck = [captain1Id, captain2Id].filter((id) => id !== null && id !== undefined);
    if (IdstoCheck.length > 0) {
        const users = await prisma.user.findMany({
            where: { id: { in:IdstoCheck} },
        });
        if (users.length !== IdstoCheck.length) {
            const error = new Error("Ενας η περισσότεροι απχηγοι δεν βρέθηκαν ως register χρήστες");
            error.status = 404;
            throw error;
        }
    }
    
}

//Δημιουργία ομάδας,μονο απο owner, μεσα σε πρωταθλημα
async function createLeagueTeam({ leagueId, ownerId, name, captain1Id, captain2Id}) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId },
    });

    if (!league) {
    const error = new Error('To πρωτάθληα δεν βρέθηκε');
    error.status = 404;
    throw error;
    }

    if (league.ownerId !== ownerId ) {
        const error = new Error ('Δεν έχεις δικαίωμα να προσθέσεις ομάδα σε αυτο το πρωτάθλημα');
        error.status = 403;
        throw error;
    }

    await validateCaptainForSport(league.sportType, captain1Id, captain2Id);

    const team = await prisma.leagueTeam.create({
        data: { 
                leagueId, 
                name,
                captain1Id: captain1Id || null,
                captain2Id: captain2Id || null
            },
    });

    return team;
    
}

//Επιστροφη όλων των ομάδων ενός πρωταθλήματος
async function  getTeamsByLeague(leagueId) {
    const teams = await prisma.leagueTeam.findMany({
        where: { leagueId },
    });
    return teams;

}

//Eνημέρωση ομάδας(name/captain1Id,captain2Id), μονο ο OWNER
async function updateLeagueTeam({ leagueId, teamId, ownerId, updates}) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId},
    });

    if(!league) {
        const error = new Error( ' To πρωταθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα επεξεργασίας ομάδων σε αύτο το πρωτάθλημα');
        error.status =403
        throw error;
    }

    const team = await prisma.leagueTeam.findUnique({
        where: { id: teamId },
    });

    if (!team || team.leagueId !== leagueId) {
        const error = new Error('H ομάδα δεν βρέθηκε σε αυτό το πρωτάθλημα');
        error.status = 404;
        throw error;
    }

    //Υπολογίουμε τη τελίκη κατασταση
    const finalCaptain1Id = updates.captain1Id !== undefined ? updates.captain1Id : team.captain1Id ? updates.captain1Id: team.captain1Id;
    const finalCaptain2Id = updates.captain2Id !== undefined ? updates.captain2Id: team.captain2Id;

    await validateCaptainForSport(league.sportType, finalCaptain1Id, finalCaptain2Id);

    const dataToUpdate = {};
    if (updates.name !== undefined) dataToUpdate.name = updates.name;
    if (updates.captain1Id !== undefined) dataToUpdate.captain1Id = updates.captain1Id;
    if (updates.captain2Id !== undefined) dataToUpdate.captain2Id = updates.captain2Id;

    const updatedTeam = await prisma.leagueTeam.update
    ({
        where: {id: teamId},
        data: dataToUpdate,
    });

    return updatedTeam;
    
}

//Δημιουργία fixture,απο τον owner, μετα την δημιουργία στελνει Notification στους αρχηγους των δυο ομαδων
async function createLeagueMatch({ leagueId, ownerId, team1Id, team2Id, scheduledAt }) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId },
    });

    if(!league) {
        const error = new Error( ' To πρωταθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα να προσθέσεις αγώνα');
        error.status =403
        throw error;
    }

    if ( team1Id == team2Id){
        const error =new Error('Δεν μπορε μια ομάδα να παίξει με τον εαύτο της');
        error.status = 400;
        throw error;
    }

    //Eπιβεβαιώνουμε οτι και οι δυο ομάδες ανήκουν σε αύτο το πρωτάθλημα
    const teams = await prisma.leagueTeam.findMany({
        where: {id: {in: [team1Id, team2Id]}, leagueId},
    });

    if(teams.length !== 2) {
        const error = new Error('Kαι οι δυο ομάδες πρέπει να ανήκουν στο ίδιο πρωτάθλημα!');
        error.status = 400;
        throw error;
    }

    const match = await prisma.leagueMatch.create({
        data: {
            leagueId,
            team1Id,
            team2Id,
            scheduledAt: new Date(scheduledAt),
        },
    });

    //Στέλνουμε Notification στους captains και των δυο ομάδων,αμα υπάρχουν
    const team1 = teams.find((t) => t.id === team1Id);
    const team2 = teams.find((t) => t.id === team2Id);
    const formattedTime = new Date(scheduledAt).toLocaleString('el-GR');

    const team1Captains = [team1.captain1Id, team1.captain2Id].filter(Boolean);
    const team2Captains = [team2.captain1Id, team2.captain2Id].filter(Boolean);

    const team1Message = `Έχεις προγραμματισσμένο αγώνα στο πρωτάθλημα "${league.name}" εναντιον της ομάδας " ${team2.name}" στις ${formattedTime}.` ;
    const team2Message = `Έχεις προγραμματισσμένο αγώνα στο πρωτάθλημα "${league.name}" εναντιον της ομάδας " ${team1.name}" στις ${formattedTime}.` ;

    for (const captainId of team1Captains) {
        await createNotification(captainId, team1Message, null, 'LEAGUE_MATCH_SCHEDULED');
    }

    for (const captainId of team2Captains) {
        await createNotification(captainId, team2Message, null, 'LEAGUE_MATCH_SCHEDULED');
    }

    return match;
}

//Επιστροφή όλων των αγώνων ενός πρωταθλήματος
async function getMatchesByLeague(leagueId) {
    const matches = await prisma.leagueMatch.findMany({
        where: { leagueId },
        include: {
            team1: {select: { id: true, name: true}},
            team2: {select: { id: true, name: true}},
        },
        orderBy: { scheduledAt: 'asc'},
    });
    return matches;
    
}

//Καταχωρηση αποτελεσματος από owner,χειροκίνητη(παιρνει σκορ απο διατητή)
//μαζι με τους σκορερ, ο status -> played
async function registerMatchResult({ leagueId, matchId, ownerId, team1Score, team2Score, goals}) {
    const league = await prisma.league.findUnique({
        where: {id: leagueId },
    });

    if(!league) {
        const error = new Error( ' To πρωταθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα επεξεργασίας αυτου του πρωταθλήματος');
        error.status =403
        throw error;
    }

    const match = await prisma.leagueMatch.findUnique({
        where: {id: matchId},
    });

    if(!match ||match.leagueId !== leagueId) {
        const error = new Error('O αγωνας δεν βρέθηκε σε αύτο το πρωτάθλημα');
        error.status = 404;
        throw error;
    }


    //Στο Padel/Tennis δεν υπάρχουν ισοπαλίες
    if (league.sportType !== '5X5' && team1Score === team2Score) {
        const error = new Error(`Δεν επιτρέπονται ισοπαλίες σε πρωτάθλημα τύπου "${league.sportType}"`);
        error.status= 400;
        throw error;
    }

    //Eλεγχος οτι κάθε σκόρερ αν΄κει σε μια από ττις δύο ομάδες του αγώανα
    const goalList = goals || [];
    for (const goal of goalList) {
        if (goal.teamId !== match.team1Id && goal.teamId !== match.team2Id) {
            const error = new Error(
                `Ο παίκτης "${goal.playerName}" έχει teamId που δεν ανήκει σε αυτόν τον αγώνα`
            );
            error.status = 400;
            throw error;
        }
    }

    const updateMatch = await prisma.leagueMatch.update({
        where: { id: matchId },
        data: {
            team1Score,
            team2Score,
            status: 'PLAYED',
            goals: {
                create: goalList.map((g) => ({
                    playerName:g.playerName,
                    goals: g.goals,
                    teamId: g.teamId,
                })),
            },
        },

        include: {
            goals: true,
        },
    });
    
    //Ενημέρωση Elo των captains — ΜΟΝΟ σε Padel/Τένις
    if (league.sportType !== '5X5') {
        const [team1, team2] = await Promise.all([
            prisma.leagueTeam.findUnique({ where: { id: match.team1Id } }),
            prisma.leagueTeam.findUnique({ where: { id: match.team2Id } }),
        ]);

        const team1Captains = await prisma.user.findMany({
            where: { id: { in: [team1.captain1Id, team1.captain2Id].filter(Boolean) } },
        });
        const team2Captains = await prisma.user.findMany({
            where: { id: { in: [team2.captain1Id, team2.captain2Id].filter(Boolean) } },
        });

        const team1AvgRating = team1Captains.reduce((sum, u) => sum + u.rating, 0) / team1Captains.length;
        const team2AvgRating = team2Captains.reduce((sum, u) => sum + u.rating, 0) / team2Captains.length;

        const outcome1 = team1Score > team2Score ? 1 : 0; // Padel/Τένις δεν έχουν ισοπαλίες (ήδη ελέγχεται παραπάνω στο ίδιο service)
        const outcome2 = 1 - outcome1;

        await updateCaptainsElo(team1Captains, team2AvgRating, outcome1);
        await updateCaptainsElo(team2Captains, team1AvgRating, outcome2);
    }

    return updateMatch;
}

//Υπολογισμός βαθμολογίας,ΔΥΝΑΜΙΚΑ
//W:3,D:1,L:0, Σε περιπτωση ισοβαθμίας: διαφορα γκολ
async function getStandings(leagueId) {
    const teams = await prisma.leagueTeam.findMany({
        where: { leagueId },
    });

    const matches = await prisma.leagueMatch.findMany({
        where: { leagueId, status: 'PLAYED' },
    });

    const standings = teams.map((team) => {
        let wins = 0, draws = 0, losses = 0, goalsFor = 0, goalsAgainst  = 0;

        for (const match of matches) {
            if (match.team1Id === team.id) {
                goalsFor += match.team1Score;
                goalsAgainst += match.team2Score;
                if ( match.team1Score > match.team2Score ) wins++;

                else if (match.team1Score == match.team2Score) draws++;
                else losses++;
            } else if(match.team2Id === team.id) {
                goalsFor += match.team2Score;
                goalsAgainst += match.team1Score;
                if (match.team2Score > match.team1Score) wins++;
                else if (match.team2Score == match.team1Score) draws++;
                else losses++
            }
        }

        const played = wins + draws + losses;
        const points = wins * 3 + draws * 1;
        const goalDifference = goalsFor - goalsAgainst;

        return {
            teamId: team.id,
            teamName: team.name,
            played,
            wins,
            draws,
            losses,
            goalsFor,
            goalsAgainst,
            goalDifference,
            points,
        };
    });

    //Ταξινόμιση πρωτα κατα βαθμων, μετα με διαφορά γκολ
    standings.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.goalDifference - a.goalDifference;
    });
    
    return standings;
}

//Πίνακας ΣΚΌΡΕΡ(group by ονομα παίκτη + ομαδα)
async function getTopScorers(leagueId) {
    const goals = await prisma.matchGoal.findMany({
        where: { match: { leagueId}},
        include: {
            team: {select: { name: true}},
        },
    });

    const scorerMap = {};

    for (const goal of goals) {
        const key = `${goal.playerName}__${goal.teamId}`;
        if (!scorerMap[key]) {
            scorerMap[key] = {
                playerName: goal.playerName,
                teamName: goal.team.name,
                totalGoals: 0,
            };
        }
        scorerMap[key].totalGoals += goal.goals;
    }

    const topScorers = Object.values(scorerMap);
    topScorers.sort((a, b) => b.totalGoals - a.totalGoals);

    return topScorers;
    
}

//Διαγραφή ολόκληρου πρωταθλημαος(cascade διαγραφονται και ομαδες/ματσ/γκολ)
async function deleteLeague ({leagueId, ownerId}) {
    const league = await prisma.league.findUnique({
        where: { id: leagueId },
    });

    if(!league) {
        const error = new Error( ' To πρωταθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα να διαγράψεις αυτό το πρωταθλημα');
        error.status =403
        throw error;
    }

    await prisma.league.delete({
        where: {id: leagueId}
    });

    return {message: 'Το πρωτάθλημα διαγρ΄φηκε'};
    
}

//Απόσυρση ομάδας από το πρωτάθλημα (η ομάδα ΔΕΝ διαγράφεται από τη βάση,
//το ιστορικό της παραμένει). Όλα τα SCHEDULED matches της γίνονται αυτόματα 3-0 νίκη
//για τον αντίπαλο (μπαίνουν κανονικά στη βαθμολογία).
async function withdrawLeagueTeam ({ leagueId, teamId, ownerId}) {
    const league = await prisma.league.findUnique({
        where:{id:leagueId},
    });

    if(!league) {
        const error = new Error( ' To πρωταθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }

    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα να αποσύρεις ομαδα απο αυτό το πρωταθλημα');
        error.status =403
        throw error;
    }

    const team = await prisma.leagueTeam.findUnique({
        where: {id: teamId},
    });

    if(!team || team.leagueId !== leagueId) {
        const error = new Error('Η ομάδα δεν βρέθηκε σε αυότο πρωαθλημα');
        error.status = 404;
        throw error;
    }

    if (team.status ==='WITHDRAWN') {
        const error = new Error('H oμαδα εχει ηδη αποσυρθεί απο το πρωάθλημα');
        error.status = 400;
        throw error;
    }

    //Βρισκουμε τα προγραμματισμενα ματσ της(SCHEDULED) αυτης της ομδας
    const scheduledMatches = await prisma.leagueMatch.findMany({
        where: {
            leagueId,
            status: 'SCHEDULED',
            OR: [{ team1Id: teamId}, {team2Id: teamId}],
        },
    });

        //Καθε ματσ καταγράφεται ως αυτοματη νικη 3-0 για τον αντίπαλο
        for (const match of scheduledMatches) {
            const isTeam1 = match.teamId === teamId;
            await prisma.leagueMatch.update({
                where: { id: match.id},
                data: {
                    status: 'PLAYED',
                    team1Score: isTeam1 ? 0 : 3,
                    team2Score: isTeam1 ? 3 : 0,
                    forfeited: true,
                },
            });
        }

        const withdrawnTeam = await prisma.leagueTeam.update({
            where: {id: teamId},
            data: { status: 'WITHDRAWN'},
        });

        return { message:  `Η ομάδα "${team.name}" αποσύρθηκε από το πρωτάθλημα. Το ιστορικό της παραμένει. ${scheduledMatches.length} προγραμματισμένος/οι αγώνας/ες καταγράφηκε/αν ως 3-0 στον αντίπαλο.`,
                 team: withdrawnTeam,               
    };
}

//Ενημέρωση Fixture(ημερομηνια και ομαδες)
async function updateLeagueMatch({ leagueId, matchId, ownerId, updates}) {
    const league = await prisma.league.findUnique ({
        where: { id:leagueId},
    });
    
    if (!league) {
        const error = new Error('Το πρωτάθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }
 
    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα επεξεργασίας αγώνων σε αυτό το πρωτάθλημα');
        error.status = 403;
        throw error;
    }

    const match = await prisma.leagueMatch.findUnique({
        where: {id: matchId},
    });

    if (!match || match.leagueId !== leagueId) {
        const error = new Error ('O αγωνας δεν βρέθηκε σε αυτό το πρωταθλημα');
        error.status = 404;
        throw error;
    }

    const dataToUpdate= {};

    if (updates.scheduledAt !== undefined) {
        dataToUpdate.scheduledAt = new Date(updates.scheduledAt);
    }

    const finalTeam1Id = updates.team1Id !== undefined ? updates.team1Id : match.team1Id;
    const finalTeam2Id = updates.team2Id !== undefined ? updates.team2Id : match.team2Id;

    if (updates.team1Id !== undefined || updates.team2Id !== undefined) {
        if (finalTeam1Id === finalTeam2Id) {
            const error = new Error('Μια ομάδα δεν μπορεί να παίξει ενάντια σον ευατό της');
            error.status = 400;
            throw error;
        }

        const teams = await prisma.leagueTeam.findMany({
            where: {id: { in: [finalTeam1Id,finalTeam2Id] }, leagueId},
    });

        if (teams.length !== 2) {
            const error = new Error('Και οι δύο ομαδες πρέπει να ανήκουν σε αυτο το πρωτάθλημα');
            error.status = 400;
            throw error;
        }

        dataToUpdate.team1Id = finalTeam1Id;
        dataToUpdate.team2Id = finalTeam2Id;
    }

    const updatedMatch = await prisma.leagueMatch.update({
        where: { id: matchId},
        data: dataToUpdate,
    });

    return updatedMatch;
    
}

//Διαγραφη fixture,μονο οσο ειναι ακόμα scheduled
async function deleteLeagueMatch({ leagueId, matchId, ownerId}) {
    const league = await prisma.league.findUnique({
        where: {id: leagueId},
    });

    
    if (!league) {
        const error = new Error('Το πρωτάθλημα δεν βρέθηκε');
        error.status = 404;
        throw error;
    }
 
    if (league.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα διαγραφής αγώνων σε αυτό το πρωτάθλημα');
        error.status = 403;
        throw error;
    }

    const match = await prisma.leagueMatch.findUnique({
        where: {id: matchId},
    });

    if (!match || match.leagueId !== leagueId) {
        const error = new Error('Ο αγώνας δεν βρέθηκε σε αυτό το πρωτάθλημα');
        error.status = 404;
        throw error;
    }

    if(match.status === 'PLAYED') {
        const error = new Error('Ο αγώνας δεν βρέθηκε σε αυτό το πρωτάθλημα');
        error.status = 404;
        throw error;
    }
    
    if (match.status === 'PLAYED') {
        const error = new Error('Δεν μπορείς να διαγράψεις αγώνα που έχει ήδη παιχτεί (θα χανόταν το ιστορικό αποτελεσμάτων)');
        error.status = 400;
        throw error;
    }

    await prisma.leagueMatch.delete({
        where: {id: matchId},
    });

    return {message: 'O προγραμματισμένος αγώνας διαγράφηκε'};
    
}


export {
    createLeague,
    getLeaguesByOwner,
    getAllLeagues,
    joinLeagueAsPlayer,
    getLeagueById,
    createLeagueTeam,
    updateLeagueTeam,
    getTeamsByLeague,
    createLeagueMatch,
    getMatchesByLeague,
    registerMatchResult,
    getStandings,
    getTopScorers,
    deleteLeague,
    deleteLeagueMatch,
    withdrawLeagueTeam,
    updateLeagueMatch
};