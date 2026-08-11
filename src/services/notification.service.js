import prisma from '../config/prisma.js';

//Δημιουργια ειδοποίησης για συγκεκριμένο χρήστη
async function createNotification(userId, message, bookingId = null) {
    const notification = await prisma.notification.create({
        data: {
            userId,
            message,
            bookingId,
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
                            creator: { select: { id: true, fullName: true, rating: true}},
                            participants: {
                                include: { user: { select: { id: true, fullName: true, rating: true}}},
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

export { createNotification, getNotificationsByUser };