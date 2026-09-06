import {requestAttendanceConfirmation, respondToConfirmation } from '../services/confirmation.service.js';
import { handleControllerError } from '../utils/errorHandler.js';

async function requestConfirmation(req, res) {
    try {
        const ownerId = req.user.id;
        const result = await requestAttendanceConfirmation(req.params.id, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά το αίτημα επιβεβαίωσης ');
    }
}

async function respondConfirmation(req, res) {
    try {
        const userId = req.user.id;
        const { status } = req.body; //'CONFIRMED' | 'DECLINED'
        const result = await respondToConfirmation(req.params.id, userId, status);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την απάντηση επιβεβαίωση ');
    }
}

export { requestConfirmation, respondConfirmation };