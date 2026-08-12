import { getNotificationsByUser, markNotificationAsRead, markAllNotificationsAsRead } from "../services/notification.service.js";
import { handleControllerError } from '../utils/errorHandler.js';

//Xειριζεται GET/notifications επιστρέφει ειδοποιήσεις συνδεμένου χρήστη
async function listMyNotifications(req, res) {
    try {
        const userId = req.user.userId;
        const notification = await getNotificationsByUser(userId);
        res.status(200).json(notification);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ενημερωση ειδοποιησεων');
    }
}


//Χειριζεται PATCH/notification/:id/read μαρκαρει μια ειδοποιηση ως διαβασμενη
async function markAsRead(req, res) {
    try {
        const userId = req.user.userId;
        const notification = await markNotificationAsRead(req.params.id, userId);
        res.status(200).json(notification);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ανάκτηση ειδοποιήσεων')
    }
}

//Χειριζεται PATCH/notification/:id/read-all μαρκαρει ολες τις  ειδοποιησεις ως διαβασμενες
async function  markAllAsRead(req, res) {
    try {
        const userId = req.user.userId;
        await markAllNotificationsAsRead(userId);
        res.status(200).json({ success: true});
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ενημερωση ειδοποιησεων');
    }
    
}

export { listMyNotifications, markAsRead, markAllAsRead };