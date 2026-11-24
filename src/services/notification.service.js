import prisma from '../config/prisma.js';

//Δημιουργια ειδοποίησης για συγκεκριμένο χρήστη
async function createNotification(userId, message, bookingId = null, type = 'GENERAL') {
    const notification = await prisma.notification.create({
        data: {
            userId,
            message,
            bookingId,
            type,
        },
    });
    return notification;
} 

//Μόνο τα πεδία που χρειάζεται το frontend (αντί για include που έφερνε τα πάντα)
const bookingSelect = {
    id: true,
    startTime: true,
    endTime: true,
    status: true,
    playerId: true,
    guestName: true,
    guestPhone: true,
    court: { select: { id: true, name: true, type: true } },
    matchRequest: {
        select: {
            id: true,
            requestedTime: true,
            playersNeeded: true,
            isFriendlyMatchRequest: true,
            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
            participants: {
                select: {
                    team: true,
                    guestName: true,
                    user: { select: { id: true, fullName: true, rating: true, avatarUrl: true } },
                },
            },
        },
    },
}

//Λίστα ειδοποιήσεων, τις πιο πρόσφατες πρώτα, με όριο (default 30)
async function getNotificationsByUser(userId, limit = 30, skip = 0) {
    return prisma.notification.findMany({
        where: { userId },
        select: {
            id: true,
            message: true,
            isRead: true,
            type: true,
            createdAt: true,
            booking: { select: bookingSelect },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
    })
}

//Συνολικός αριθμός αδιάβαστων (για το badge στην καμπάνα)
async function countUnreadNotifications(userId) {
    return prisma.notification.count({ where: { userId, isRead: false } })
}

//Ειδοποιήσεις για popup (υπενθύμιση, αλλαγή ώρας, επιβεβαίωση παρουσίας)
//Πάντα οι αδιάβαστες, ανεξάρτητα από το πόσες παλιές ειδοποιήσεις υπάρχουν
async function getPopupNotifications(userId) {
    return prisma.notification.findMany({
        where: {
            userId,
            isRead: false,
            OR: [
                {
                    type: 'ATTENDANCE_CONFIRM_REQUEST',
                    bookingId: { not: null },
                    booking: { startTime: { gt: new Date() }, status: 'CONFIRMED' },   //όχι αιτήματα για ματς που έχουν ήδη ξεκινήσει
                },
                {
                    type: { in: ['BOOKING_REMINDER', 'BOOKING_RESCHEDULED'] },
                    booking: { startTime: { gt: new Date() }, status: 'CONFIRMED' },   //μόνο ματς που δεν έχουν γίνει
                },
            ],
        },
        select: {
            id: true,
            message: true,
            isRead: true,
            type: true,
            createdAt: true,
            booking: { select: bookingSelect },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
    })
}

//Μαρκαρει μια ειδοποιηση ως διαβασμενη με ελεγχο οτι ανηκει στονχρηστη
async function markNotificationAsRead(notificationId, userId) {
    const notification = await prisma.notification.findUnique({
        where: {id: Number(notificationId)},
    });
    if (!notification || notification.userId !== userId) {
        const err = new Error('Δεν βρέθηκε ειδοποίηση');
        err.status = 404;
        throw err;
    }
    return prisma.notification.update({
        where: { id: Number(notificationId)},
        data: {isRead: true},
    });
}

//Μαρκαρει ολες τις ειδοποιησεις του χρηστη ως διβασμενες
async function markAllNotificationsAsRead(userId) {
    return prisma.notification.updateMany({
        //Τα αιτήματα παρουσίας μένουν αδιάβαστα μέχρι να απαντήσει ο παίκτης (κρατάνε και το popup)
        where: {userId, isRead: false, type: { not: 'ATTENDANCE_CONFIRM_REQUEST' }},
        data: {isRead: true},
    });
    
}

//Διαγράφει επιλεγμένες ειδοποιήσεις. Το userId στο where εξασφαλίζει ότι σβήνει μόνο δικές του
async function deleteNotifications(userId, ids) {
    return prisma.notification.deleteMany({
        where: { userId, id: { in: ids.map(Number) } },
    });
}

//Διαγράφει όλες τις ειδοποιήσεις του χρήστη
async function deleteAllNotifications(userId) {
    return prisma.notification.deleteMany({ where: { userId } });
}

export { createNotification, getNotificationsByUser, countUnreadNotifications, getPopupNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotifications, deleteAllNotifications };