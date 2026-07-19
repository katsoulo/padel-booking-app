import pkg from '@prisma/client'; //Φέρνεις ολο το το πακέτο(λόγω CommonJS) γα destructure μετά
import { PrismaPg } from '@prisma/adapter-pg'; //named import για να φέρεις μόνο το PrismaPg adapter
import pg from 'pg'; // Εισαγωγη πακετου pg για να δημιουργήσεις μια σύνδεση με την PostgreSQL 

const { PrismaClient } = pkg;

// Δημιουργία μιας σύνδεσης με την PostgreSQL χρησιμοποιώντας το DARTabase URL από .env
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// adapter που λεει στην Prisma να επικοινωνεί με τη βάση μέσω του 'pg' pool
const adapter = new PrismaPg(pool);

// Δημιουργία ενός μοναδικού εργαλείου PrismaClient που χρησιμοποιείται σε ολη την εφαρμογή
const prisma = new PrismaClient({ adapter });

export default prisma;