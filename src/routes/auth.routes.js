import express from "express";
import { register, login } from "../controllers/auth.controller.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

// Περιορίζει τις προσπάθειες login max 5 προσπάθειες ανά 15 λεπτά ανά IP 
// Προστασία από brute-force attacks
const loginLimiter = rateLimit({
    windowMs: 15*60*1000,  //15 λεπτα σε mmilliseconds
    max: 5, //max 5 requests 
    message: { message: 'Πόλλες προσπάθειες σύνδεσης. Δοκιμάστε ξανά σε λίγο' },
    standardHeaders: true, //επιστρέφει info για τα rate limits στα response headers
    legacyHeaders: false,
})

//οι διαδρομές είναι με βάση το '/auth' στο index.js
//πληρες url: POST/auth/register, POST/auth/login
router.post("/register", register);
router.post("/login", loginLimiter ,login);

export default router;