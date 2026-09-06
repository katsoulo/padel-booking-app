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

//Επιστροφη ειδοποιήσεων ενος χρήστη,πρώτα οι καινούργιες
async function getNotificationsByUser(userId) {
    const notifications = await prisma.notification.findMany({
        where: {userId},
        include: {
            booking: {
                include: {
                    court: true,
                    matchRequest: {
                        include: {
                            creator: { select: { id: true, fullName: true, rating: true, avatarUrl: true}},
                            participants: {
                                include: { user: { select: { id: true, fullName: true, rating: true, avatarUrl: true}}},
                            },
                        },
                    },
                },
            },
        },
        orderBy: { createdAt: 'desc'},
    });
    return notifications;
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
        where: {userId, isRead: false},
        data: {isRead: true},
    });
    
}

export { createNotification, getNotificationsByUser, markNotificationAsRead, markAllNotificationsAsRead };