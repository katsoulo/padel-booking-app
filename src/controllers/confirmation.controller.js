import {requestAttendanceConfirmation, respondToConfirmation, setConfirmationByOwner,  acknowledgeDeclines} from '../services/confirmation.service.js';
import { handleControllerError } from '../utils/errorHandler.js';

async function requestConfirmation(req, res) {
    try {
        const ownerId = req.user.userId;
        const result = await requestAttendanceConfirmation(req.params.id, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά το αίτημα επιβεβαίωσης ');
    }
}

async function respondConfirmation(req, res) {
    try {
        const userId = req.user.userId;
        const { status } = req.body; //'CONFIRMED' | 'DECLINED'
        const result = await respondToConfirmation(req.params.id, userId, status);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την απάντηση επιβεβαίωση ');
    }
}

async function setConfirmationManually(req, res) {
    try {
        const ownerId = req.user.userId;
        const { status } = req.body; //'CONFIRMED' | 'DECLINED'
        const result = await setConfirmationByOwner(req.params.id, req.params.userId, ownerId, status);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά τη χειροκίνητη επιβεβαίωση ');
    }
}

async function acknowledgeDeclinesHandler(req, res) {
    try {
        const ownerId = req.user.userId;
        const result = await acknowledgeDeclines(req.body.ids, ownerId);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την ενημέρωση ');
    }
}

export { requestConfirmation, respondConfirmation, setConfirmationManually, acknowledgeDeclinesHandler };