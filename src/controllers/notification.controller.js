import { getNotificationsByUser } from "../services/notification.service.js";

//Xειριζεται GET/notifications επιστρέφει ειδοποιήσεις συνδεμένου χρήστη
async function listMyNotifications(req, res) {
    try {
        const userId = req.user.userId;
        const notification = await getNotificationsByUser(userId);
        res.status(200).json(notification);
    } catch (err) {
        console.error(err) ;
        res.status(500).json({ message: 'Σφαλμα κατα την ανακτηση ειδοποιησεων. ' });
    }
}

export { listMyNotifications };