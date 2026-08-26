import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';

const SALT_ROUNDS = 10;//γυροι κρυπτογράφησης του password για το  hashing

//Λειτουργια για εγγραφη χρηστη,επιστροφη δεδομένων χωρις το password
async function registerUser({email, phone, password, fullName, role})  {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
        const error = new Error('Το Email χρησιμοποιείται ήδη.');
        error.statusCode = 409;
        throw error;
    }

   const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
        data: {
            email,
            passwordHash: hashedPassword,
            fullName,
            phone,
        //Ορισμός ρόλου χρήστη αν δεν είναι OWNER τότε θα είναι default PLAYER
        role: role === 'OWNER' ? 'OWNER' : 'PLAYER',
        },
    });
    // Επιστροφή των δεδομένων του χρήστη χωρις το password για ασφάλεια
    return sanitizeUser(user);
}

//Λειτουργια για login χρηστη,επιστροφη token αν ειναι σωστά τα credentials
async function loginUser({ email, password, }) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        const error = new Error('Λάθος Email ή Password.');
        error.statusCode = 401;
        throw error;
    }

    //Ιδιο μήνυμα για "δεν υπάρχει χρήστης" και "λάθος password" επίτηδες,
    // για να μην φαινεται ποια emails υπάρχουν στο σύστημ
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
        const error = new Error('Λάθος Email ή Password.');
        error.statusCode = 401;
        throw error;
    }

    const token = generateToken(user);
    return { token, user: sanitizeUser(user) };
}

// Δημιουργεί ένα signed JWT που περιέχει το id και τον ρόλο του χρήστη
function generateToken(user) {
    return jwt.sign(
        { userId: user.id, role: user.role },
        process.env.JWT_SECRET,
        {expiresIn: process.env.JWT_EXPIRES_IN || '7 days'}
    );
}

// Συνάρτηση για αφαίρεση κωδικού από το αντικείμενο του χρήστη
function sanitizeUser(user) {
    const { passwordHash, ...safeUser } = user;
    return safeUser;
}

//Αλλαγή κωδικού συνδεδεμένου χρήστη, με επαλήθευση τρέχοντος κωδικού
async function changePassword(userId, currentPassword, newPassword) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
        const error = new Error('Ο χρήστης δεν βρέθηκε');
        error.statusCode = 404;
        throw error;
    }

    const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!passwordMatch) {
        const error = new Error('Ο τρέχων κωδικός είναι λανθασμένος');
        error.statusCode = 400;
        throw error;
    }

    if (!newPassword || newPassword.length < 8) {
        const error = new Error('Ο νέος κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες');
        error.statusCode = 400;
        throw error;
    }

    const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await prisma.user.update({
        where: { id: userId },
        data: { passwordHash: hashedPassword },
    });

    return { message: 'Ο κωδικός ενημερώθηκε επιτυχώς' };
}

export { registerUser, loginUser, changePassword };

 