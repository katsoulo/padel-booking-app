import prisma from '../config/prisma.js';

//Δημιουργία πρωταθλήματος,σύνδεση με OWNER
async function createLeague({ name, ownerId }) {
    const league =await prisma.league.create({
        data: {name, ownerId},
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

//Δημιουργία ομάδας,μονο απο owner, μεσα σε πρωταθλημα
async function createLeagueTeam({ leagueId, ownerId, name}) {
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

    const team = await prisma.leagueTeam.create({
        data: { leagueId, name },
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

//Δημιουργία αγώνα, μόνο απο Owner πρωταθληματος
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

    const updaateMatch = await prisma.leagueMatch.update({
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

    return updaateMatch;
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

export {
    createLeague,
    getLeaguesByOwner,
    getLeagueById,
    createLeagueTeam,
    getTeamsByLeague,
    createLeagueMatch,
    getMatchesByLeague,
    registerMatchResult,
    getStandings,
    getTopScorers
};