import { registerUser, loginUser } from '../services/auth.service.js';
import { handleControllerError } from '../utils/errorHandler.js';


//POST /auth/register..Δημιουργια νεου χρηστη
async function register(req, res) {
    try {
        const { email, password, fullName, role } = req.body;
        
        if (!password || password.length < 8){
            return res.status(400).json({ message: 'O κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες.'});
        }
        
        const user = await registerUser({ email, password, fullName, role });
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

export { register, login };