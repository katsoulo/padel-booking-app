import prisma from '../config/prisma.js';

//Δημιουργια ειδοποίησης για συγκεκριμένο χρήστη
async function createNotification(userId, message) {
    const notification = await prisma.notification.create({
        data: {
            userId,
            message,
        },
    });
    return notification;
} 

//Επιστροφη ειδοποιήσεων ενος χρήστη,πρώτα οι καινούργιες
async function getNotificationsByUser(userId) {
    const notifications = await prisma.notification.findMany({
        where: {userId},
        orderBy: { createdAt: 'desc'},
    });
    return notifications;
}

export { createNotification, getNotificationsByUser };