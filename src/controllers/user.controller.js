import { getAllUsers } from "../services/user.service.js";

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

export { getUsers };