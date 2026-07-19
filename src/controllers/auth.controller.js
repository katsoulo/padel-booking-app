import { registerUser, loginUser } from '../services/auth.service.js';

//POST /auth/register..Δημιουργια νεου χρηστη
async function register(req, res) {
    try {
        const { email, password, fullName, role } = req.body;
        const user = await registerUser({ email, password, fullName, role });
        res.status(201).json({ user });
    } catch (err) {
        console.error("--- ΜΟΛΙΣ ΧΤΥΠΗΣΕ ΤΟ ΝΕΟ CATCH BLOCK ---",err);
        const status = err && err.statusCode ? err.statusCode : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα κατά την εγγραφή χρήστη.';
        res.status(status).json({ message: msg });
    }
}

//Λειτουργια για login χρηστη,επιστροφη token αν ειναι σωστά τα credentials
async function login(req, res) {
    try {
        const { email, password } = req.body;
        const { token, user } = await loginUser({ email, password });
        res.status(200).json({ token, user });
    } catch (err) {
        console.error(err);
        const status = err && err.statusCode ? err.statusCode : 500;
        const msg = err && err.message ? err.message : 'Σφάλμα κατά την σύνδεση χρήστη.';
        res.status(status).json({ message: msg });
    }
}

export { register, login };