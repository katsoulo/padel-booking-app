import { getAllUsers, getMatchesByUser, searchUsers, getLeaderboard, getUserStats, getUserById } from "../services/user.service.js";
import { handleControllerError } from "../utils/errorHandler.js";

// Επιστροφή λίστας όλων των χρηστών, χωρίς τα password
async function getUsers(req, res) {
  try {
    const users = await getAllUsers();
    res.json(users);
  } catch (error) {
    handleControllerError(error, res,'Κάτι πήγε στραβά με τη βάση δεδομένων');
  }
}   

//Χειρίζεται GET/users/me/matches επιστρέφει το ιστορικό του συνδεδεμένου χρήστη
async function getMyMatches(req, res) {
  try {
    const userId = req.user.userId; //JTW token
    const matches = await getMatchesByUser(userId);
    res.status(200).json(matches);
  } catch (error) {
    handleControllerError(error, res, 'Σφαλμα αάκτησης ιστορικού!');
  } 
}
//Xειριζεται GET/users/search?query=.. αναζητηση παικτων με βαση το ονομα
async function searchUsersHandler(req, res) {
  try {
    const userId = req.user.userId;
    const query = req.query.query || '';
    const users = await searchUsers(query, userId);
    res.status(200).json(users);
  } catch (error) {
    handleControllerError(error, res, 'Σφαλμα αναζήτησης χρηστών');
  }
}

//Χειρίζετα GET/users/leaderboard επιστρεφει του παίκτες ταξξινομημενους βαση elo
async function getLeaderboardHandler(req, res) {
  try {
      const leaderboard = await getLeaderboard();
      res.status(200).json(leaderboard);
  } catch(error) {
      handleControllerError(error, res, 'Σφαλμα ανάκτησης καταταξης!');
  }  
}

//Χειρίζετα GET/users/me/stats στατιστικα συνδεμενου χρηστη
async function getMyStats(req,res) {
  try {
    const userId = req.user.userId;
    const stats = await getUserStats (userId);
    res.status(200).json(stats);
  } catch (error) {
      handleControllerError(error, res, 'Σφαλμα ανάκτησης στατιστικων.');
  }  
}

//Χειριζεται GET/users/:id βασικα στοιχεια ενος συγκεκριμενου παικτη
async function getUserByIdHandler(req, res) {
  try{
    const userId = parseInt(req.params.id);
    const user = await getUserById(userId);
    if (!user) {
      return res.status(404).json({ message: 'Ο χρηστης δεν βρέθηκε'});
    }
    res.status(200).json(user);
  } catch (error) {
    handleControllerError(error, res, 'Σφάλμα ανακτησης στοιχείων χρηστη');
  }
}

//Χεριζεται Get/users/;id/stats στατιστικα συγκεκριμενο παικτη
async function getUserStatsByIdHandler(req, res) {
  try {
    const userId = parseInt(req.params.id);
    const stats = await getUserStats(userId);
    res.status(200).json(stats);
  } catch (error) {
    handleControllerError (error, res, 'Σφαλμα ανάκτησης στατιστικών');
  }
}

//Χειριζεται GET/users/:id/matches ιστορικο συγκεκριμενου παικτη
async function getUserMatchesByIdHandler(req, res) {
  try {
    const userId = parseInt(req.params.id);
    const matches = await getMatchesByUser(userId);
    res.status(200).json(matches);
  } catch (error) {
    handleControllerError(error, res, 'Σφαλμα ανάκτησης ιστορικου');
  }
}

export { getUsers, getMyMatches, searchUsersHandler, getLeaderboardHandler, getMyStats, getUserByIdHandler, getUserStatsByIdHandler, getUserMatchesByIdHandler };