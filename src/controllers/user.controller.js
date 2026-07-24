import { getAllUsers, getMatchesByUser, getLeaderboard, getUserStats } from "../services/user.service.js";

// Επιστροφή λίστας όλων των χρηστών, χωρίς τα password
async function getUsers(req, res) {
  try {
    const users = await getAllUsers();
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Κάτι πήγε στραβά με τη βάση δεδομένων" });
  }
}   

//Χειρίζεται GET/users/me/matches επιστρέφει το ιστορικό του συνδεδεμένου χρήστη
async function getMyMatches(req, res) {
  try {
    const userId = req.user.userId; //JTW token
    const matches = await getMatchesByUser(userId);
    res.status(200).json(matches);
  } catch (error) {
    console.error(error);
    res.status(500).json ({ message : "Σφαλμα αάκτησης ιστορικού!"});
  } 
}

//Χειρίζετα GET/users/leaderboard επιστρεφει του παίκτες ταξξινομημενους βαση elo
async function getLeaderboardHandler(req, res) {
  try {
      const leaderboard = await getLeaderboard();
      res.status(200).json(leaderboard);
  } catch(error) {
      console.error(error);
      res.status(500).json({ message: 'Σφαλμα ανάκτησης καταταξης!'});
  }  
}

//Χειρίζετα GET/users/me/stats στατιστικα συνδεμενου χρηστη
async function getMyStats(req,res) {
  try {
    const userId = req.user.userId;
    const stats = await getUserStats (userId);
    res.status(200).json(stats);
  } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Σφαλμα ανάκτησης στατιστικων.' });
  }  
}



export { getUsers, getMyMatches, getLeaderboardHandler, getMyStats };