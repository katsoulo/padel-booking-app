const K_FACTOR = 32;  //ποσο "μεγάλες" είναι οι αλλαγές στο rating

//Υπολογίζει την πιθανότητα νίκης μιας ομάδας
//ανάλογα με το ratings τους
function calculateExpectedScore(teamRating, opponentRating) {

    return 1 / (1 + Math.pow(10, (opponentRating - teamRating) / 400 ));   
}

//Υπολογισμός νεου Rating ενος παίκτη μετά από ένα ματς
//actualScore: 1 αν κέρδισε, 0 αν έχασε
function calculateNewRating(oldRating, expectedScore, actualScore) {
    return Math.round(oldRating + K_FACTOR * (actualScore - expectedScore));

}

export {calculateExpectedScore, calculateNewRating};