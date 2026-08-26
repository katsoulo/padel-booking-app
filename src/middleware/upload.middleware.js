import multer from 'multer';
import path from 'path';
import fs from 'fs';

//Φάκελος αποθήκευσης avatars, δημιουργείται αν δεν υπάρχει
const avatarsDir = path.join(process.cwd(), 'uploads', 'avatars');
if (!fs.existsSync(avatarsDir)) {
    fs.mkdirSync(avatarsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, avatarsDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const userId = req.user.userId;
        cb(null, `user-${userId}-${Date.now()}${ext}`);
    },
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Επιτρέπονται μόνο εικόνες JPEG, PNG ή WEBP'));
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

//Wrapper ώστε τα σφάλματα του multer (π.χ. υπερβολικό μέγεθος αρχείου) να επιστρέφουν καθαρό JSON error αντί να ρίχνουν τον server
const uploadAvatarMiddleware = (req, res, next) => {
    upload.single('avatar')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ message: err.message || 'Σφάλμα κατά το ανέβασμα αρχείου' });
        }
        next();
    });
};

export default uploadAvatarMiddleware;