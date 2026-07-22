import express from "express";
import { listMyNotifications } from '../controllers/notification.controller.js';
import { requireAuth} from '../middleware/auth.middleware.js';

const router = express.Router();

//τελικο URL: GET/notifications
router.get('/',requireAuth, listMyNotifications);

export default router;