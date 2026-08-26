import { registerUser, loginUser,  changePassword} from '../services/auth.service.js';
import { handleControllerError } from '../utils/errorHandler.js';


//POST /auth/register..Δημιουργια νεου χρηστη
async function register(req, res) {
    try {
        const { email, phone, password, fullName, role } = req.body;
        
        if (!password || password.length < 8){
            return res.status(400).json({ message: 'O κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες.'});
        }

        if (!phone) {
            return res.status(400).json({ message: 'Το τηλέφωνο είναι υποχρεωτικό.' });
        }
        
        const user = await registerUser({ email, phone, password, fullName, role });
        res.status(201).json({ user });
    } catch (err) {
        handleControllerError ( err, res, 'Σφάλμα κατά την εγγραφή χρήστη.');
    }
}

//Λειτουργια για login χρηστη,επιστροφη token αν ειναι σωστά τα credentials
async function login(req, res) {
    try {
        const { email, password } = req.body;
        const { token, user } = await loginUser({ email, password });
        res.status(200).json({ token, user });
    } catch (err) {
        handleControllerError( err, res, 'Σφάλμα κατά την σύνδεση χρήστη.');
    }
}

//Χειρίζεται PATCH/auth/change-password αλλαγή κωδικού συνδεδεμένου χρήστη
async function changePasswordHandler(req, res) {
    try {
        const userId = req.user.userId;
        const { currentPassword, newPassword, confirmPassword } = req.body;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({ message: 'Συμπλήρωσε όλα τα πεδία' });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ message: 'Οι νέοι κωδικοί δεν ταιριάζουν' });
        }

        const result = await changePassword(userId, currentPassword, newPassword);
        res.status(200).json(result);
    } catch (err) {
        handleControllerError(err, res, 'Σφάλμα κατά την αλλαγή κωδικού');
    }
}

export { register, login, changePasswordHandler };