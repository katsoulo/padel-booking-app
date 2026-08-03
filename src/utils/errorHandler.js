//Κεντρικη διαχειριση σφαλλματων στο HTTP layer(controllers)
//Kανόνας ασφαλειας: το err.message εμφανίζεται στον client ΜΟΝΟ όταν το error έχει
//ρητά ορισμένο status/statusCode (δηλαδή το πετάξαμε ΕΜΕΙΣ επίτηδες, στο service layer,
//με συγκεκριμένο business-logic λόγο, π.χ. "Το γήπεδο δεν βρέθηκε").
//Απρόσμενα/συστημικά errors (π.χ. από την Prisma, ή οτιδήποτε άλλο crash) ΔΕΝ έχουν
//status ορισμένο από εμάς -> τότε ΠΟΤΕ δεν δείχνουμε το err.message στον client
//(θα μπορούσε να αποκαλύψει εσωτερικές λεπτομέρειες σχήματος/βάσης), δείχνουμε πάντα
//ένα γενικό μήνυμα. Η πλήρης λεπτομέρεια πάει ΠΑΝΤΑ στο console.error (server log).
//
//Καλύπτει επίσης το quirk error.status vs error.statusCode (ελέγχει και τα δύο).

function handleControllerError (err, res, defaultMessage) {
    console.error(err);

    const explicitStatus = err && (err.status  || err.statusCode);
    const status = explicitStatus || 500;

    //To err message εμφανιζεταοι μονο αν υπαρχει δικο μας thrown error
    const msg = explicitStatus && err.message ? err.message : defaultMessage;

    res.status(status).json({ message: msg});
}

export {handleControllerError};