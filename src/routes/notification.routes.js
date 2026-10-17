import express from "express";
import { listMyNotifications, summary, markAsRead, markAllAsRead, deleteSelected, deleteAll } from '../controllers/notification.controller.js';
import { requireAuth} from '../middleware/auth.middleware.js';

const router = express.Router();

//τελικο URL: GET/notifications
router.get('/',requireAuth, listMyNotifications);
//τελικο URL: GET/notifications/summary
router.get('/summary', requireAuth, summary);
//τελικο URL: PATCH/notifications/read-all (πρεπει να ειναι ΠΡΙΝ το /:id/read αλλιως το Express μπερδευεται)
router.patch('/read-all', requireAuth, markAllAsRead);

//τελικο URL: PATCH/notifications/:id/read
router.patch('/:id/read', requireAuth, markAsRead);

router.post('/delete', requireAuth, deleteSelected);
router.delete('/all', requireAuth, deleteAll);

export default router;