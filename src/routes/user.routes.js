import express from 'express';
import { getUsers } from '../controllers/user.controller.js';
const router = express.Router();

//οι διαδρομές είναι με βάση το '/users' στο index.js
//πληρες url: GET/users/
router.get('/',getUsers);

export default router;