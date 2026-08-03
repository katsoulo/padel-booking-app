import { getNotificationsByUser } from "../services/notification.service.js";
import { handleControllerError } from '../utils/errorHandler.js';

//Xειριζεται GET/notifications επιστρέφει ειδοποιήσεις συνδεμένου χρήστη
async function listMyNotifications(req, res) {
    try {
        const userId = req.user.userId;
        const notification = await getNotificationsByUser(userId);
        res.status(200).json(notification);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ανακτηση ειδοποιησεων. ');
    }
}

export { listMyNotifications };