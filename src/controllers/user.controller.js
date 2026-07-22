import { getAllUsers, getMatchesByUser } from "../services/user.service.js";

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

export { getUsers, getMyMatches };