import { getNotificationsByUser, countUnreadNotifications, getPopupNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotifications, deleteAllNotifications } from "../services/notification.service.js";
import { handleControllerError } from '../utils/errorHandler.js';

//GET /notifications?limit=30&skip=0 (limit: default 30, max 100) - χρησιμοποιείται από τη σελίδα ειδοποιήσεων
async function listMyNotifications(req, res) {
    try {
        const userId = req.user.userId;
        const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
        const skip = Math.max(Number(req.query.skip) || 0, 0);
        const notifications = await getNotificationsByUser(userId, limit, skip);
        res.status(200).json(notifications);
    } catch (err) {
        handleControllerError(err, res, 'Σφαλμα κατα την ενημερωση ειδοποιησεων');
    }
}

//GET /notifications/summary - όλα όσα χρειάζεται το dashboard με ένα request
async function summary(req, res) {
    try {
        const userId = req.user.userId;
        const [recent, unreadCount, popups] = await Promise.all([
            getNotificationsByUser(userId, 30),     //οι 30 τελευταίες: το dropdown τις ομαδοποιεί ανά κράτηση και δείχνει τις 5 πρώτες ομάδες
            countUnreadNotifications(userId),       //αριθμός για το badge
            getPopupNotifications(userId),          //για τα popups
        ]);
        res.status(200).json({ recent, unreadCount, popups });
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την ανάκτηση ειδοποιήσεων');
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

//Χειρίζεται POST /notifications/delete - διαγραφή επιλεγμένων ({ ids: [1,2,3] })
async function deleteSelected(req, res) {
    try {
        const userId = req.user.userId;
        const { ids } = req.body;
        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ message: 'Δεν επιλέχθηκαν ειδοποιήσεις' });
        }
        const result = await deleteNotifications(userId, ids);
        res.status(200).json({ deleted: result.count });
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά τη διαγραφή ειδοποιήσεων');
    }
}

//Χειρίζεται DELETE /notifications/all - διαγραφή όλων
async function deleteAll(req, res) {
    try {
        const userId = req.user.userId;
        const result = await deleteAllNotifications(userId);
        res.status(200).json({ deleted: result.count });
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά τη διαγραφή ειδοποιήσεων');
    }
}

export { listMyNotifications, summary, markAsRead, markAllAsRead, deleteSelected, deleteAll };