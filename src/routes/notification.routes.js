import express from "express";
import { listMyNotifications, markAsRead, markAllAsRead } from '../controllers/notification.controller.js';
import { requireAuth} from '../middleware/auth.middleware.js';

const router = express.Router();

//τελικο URL: GET/notifications
router.get('/',requireAuth, listMyNotifications);

//τελικο URL: PATCH/notifications/read-all (πρεπει να ειναι ΠΡΙΝ το /:id/read αλλιως το Express μπερδευεται)
router.patch('/read-all', requireAuth, markAllAsRead);

//τελικο URL: PATCH/notifications/:id/read
router.patch('/:id/read', requireAuth, markAsRead);

export default router;