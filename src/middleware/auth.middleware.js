import jwt from 'jsonwebtoken';

// Ελέγχει ότι υπάρχει έγκυρο JWT token 
// Αν είναι έγκυρο, βάζει τα δεδομένα του χρήστη στο req.user για να τα χρησιμοποιήσουν τα επόμενα controllers

function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json ({ message: 'Δεν παρέχεται token' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;         //{ userId, role, }
        next();                     //ολα καλα προχωρα στον επομενο handler
    } catch (err) {
        return res.status(401).json({ message: 'Μη έγκυρο ή ληγμενο token'});
    };
}

function requireRole(...allowedRoles) {
    return (req, res, next)=> {
    // Το requireAuth πρέπει να έχει τρέξει πριν, ώστε να υπάρχει το req.user
        if (!req.user || !allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ message: 'Δεν εχεις δικαίωα πρόσβασης' })
    }
    next();
    };
}

export { requireAuth, requireRole };