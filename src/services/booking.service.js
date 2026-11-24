import prisma from '../config/prisma.js';
import { createNotification } from './notification.service.js';
import { assertCourtNotBlocked } from './court.service.js';

//Δημιουργεί κράτηση για ενα γήπεδο από ένα παίκτη
async function createBooking({ courtId, playerId, startTime, endTime }) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    //Ελεγχος για κρατηση πως ειναι σωστη χρονικα
    if (start < new Date()) {
        const error = new Error('Δεν μπορείς να κάνεις κράτηση για ώρα που έχει ήδη περάσει');
        error.status = 400;
        throw error;
    }

    //Ελεγχος ωραρίου: η κράτηση μπορεί να ξεκινήσει από 09:00 έως 22:00 (τελευταία κράτηση στις 22:00)
    const OPEN_HOUR = 9;
    const LAST_BOOKING_HOUR = 22;

    const startHour = start.getHours();
    const startMinute = start.getMinutes();

    const startsBeforeOpen = startHour < OPEN_HOUR;
    const startsAfterLastSlot = startHour > LAST_BOOKING_HOUR || (startHour === LAST_BOOKING_HOUR && startMinute > 0);

    if (startsBeforeOpen || startsAfterLastSlot) {
        const error = new Error('Οι κρατήσεις ξεκινούν από τις 09:00 και η τελευταία κράτηση γίνεται στις 22:00');
        error.status = 400;
        throw error;
    }

    //Ελεγχος αν το γήπεδο είναι μη διαθέσιμο (εργασίες/συντήρηση) στο διάστημα
    await assertCourtNotBlocked(courtId, start, end);

    //Ελεγχος για ύπαρξη κρατησης στο γηπεδο που θέλουμε να κλείσουμε
    const conflictingBooking = await prisma.booking.findFirst({
        where: {
            courtId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
        },
    });

    if (conflictingBooking) {
        const error = new Error('Το γήπεδο δεν είναι διαθέσιμο για αυτό το χρονικό διάστημα. ');
        error.status = 409; //conflict
        throw error;
    }
     
    const booking = await prisma.booking.create({
        data: {
            courtId,
            playerId,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
        },

        include: { court: true}, //για notification κρατησης
    });

    //notiification owner για κράτηση γηπέδου
    const message = `Νέα κράτηση στο γήπεδο "${booking.court.name}" (${booking.startTime.toLocaleString('el-GR')}).`;
    await createNotification(booking.court.ownerId, message, booking.id, 'BOOKING_CONFIRMED');

    return booking;
}

//Δημιουργεί κράτηση ο owner πχ τηλεφωνικα (registered player ή guest χωρίς λογαριασμό)
async function createBookingByOwner({ courtId, playerId, guestName, guestPhone, startTime, endTime, ownerId, openMatch, playersNeeded, isFriendlyMatchRequest, teammateIds, teammateGuestNames }) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    //Επιβεβαίωση ότι το γήπεδο ανήκει στον owner που κάνει το αίτημα
    const court = await prisma.court.findUnique({ where: { id: courtId } });
    if (!court || court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα να κάνεις κράτηση για αυτό το γήπεδο');
        error.status = 403;
        throw error;
    }

    //Πρέπει να δοθεί είτε playerId είτε guestName, ποτέ τα δύο μαζί, ούτε κανένα
    if (!playerId && !guestName?.trim()) {
        const error = new Error('Απαιτείται επιλογή παίκτη ή όνομα πελάτη');
        error.status = 400;
        throw error;
    }
    if (playerId && guestName?.trim()) {
        const error = new Error('Δεν μπορείς να ορίσεις ταυτόχρονα παίκτη και όνομα πελάτη');
        error.status = 400;
        throw error;
    }

    //Συμπαίκτες (registered ή guest) έχουν νόημα μόνο όταν ζητάμε ανοιχτό ματς (αντιπάλους)
    const cleanTeammateIds = Array.isArray(teammateIds) && openMatch
        ? [...new Set(teammateIds.map(Number))].filter((id) => id && id !== Number(playerId))
        : [];
    const cleanTeammateGuestNames = Array.isArray(teammateGuestNames) && openMatch
        ? teammateGuestNames.map((n) => n?.trim()).filter(Boolean)
        : [];

    //Ανοιχτό ματς:χρειάζεται εγγεγραμμένο παίκτη ως δημιουργό (το MatchRequest δεν δέχεται guest creator)
    if (openMatch && !playerId) {
        const error = new Error('Το άνοιγμα θέσεων για ματς απαιτεί εγγεγραμμένο παίκτη, όχι guest');
        error.status = 400;
        throw error;
    }
    if (openMatch && (!playersNeeded || Number(playersNeeded) < 1)) {
        const error = new Error ('Πρέπει να ορίσεις πόσοι παίκτες χρειάζονται ακόμα');
        error.status = 400;
        throw error;
    }

    //Ελεγχος για κρατηση πως ειναι σωστη χρονικα
    if (start < new Date()) {
        const error = new Error('Δεν μπορείς να κάνεις κράτηση για ώρα που έχει ήδη περάσει');
        error.status = 400;
        throw error;
    }

    //Ελεγχος ωραρίου: η κράτηση μπορεί να ξεκινήσει από 09:00 έως 22:00 (τελευταία κράτηση στις 22:00)
    const OPEN_HOUR = 9;
    const LAST_BOOKING_HOUR = 22;
    const startHour = start.getHours();
    const startMinute = start.getMinutes();
    const startsBeforeOpen = startHour < OPEN_HOUR;
    const startsAfterLastSlot = startHour > LAST_BOOKING_HOUR || (startHour === LAST_BOOKING_HOUR && startMinute > 0);

    if (startsBeforeOpen || startsAfterLastSlot) {
        const error = new Error('Οι κρατήσεις ξεκινούν από τις 09:00 και η τελευταία κράτηση γίνεται στις 22:00');
        error.status = 400;
        throw error;
    }

    //Ελεγχος αν το γήπεδο είναι μη διαθέσιμο (εργασίες/συντήρηση) στο διάστημα
    await assertCourtNotBlocked(courtId, start, end);

    //Ελεγχος για ύπαρξη κρατησης στο γηπεδο που θέλουμε να κλείσουμε
    const conflictingBooking = await prisma.booking.findFirst({
        where: {
            courtId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
        },
    });

    if (conflictingBooking) {
        const error = new Error('Το γήπεδο δεν είναι διαθέσιμο για αυτό το χρονικό διάστημα. ');
        error.status = 409;
        throw error;
    }

    const result = await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.create({
            data: {
                courtId,
                playerId: playerId || null,
                guestName: guestName?.trim() || null,
                guestPhone: guestPhone?.trim() || null,
                startTime: start,
                endTime: end,
            },
            include: { court: true, player: true },
        });

        //Αν το γήπεδο δεν κλείνεται ολόκληρο, ανοίγουμε matchRequest ώστε να το δουν κι άλλοι παίκτες
        let matchRequest = null;
        if (openMatch) {
            const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
            matchRequest = await tx.matchRequest.create({
                data: {
                    requestedTime: start,
                    durationMinutes,
                    playersNeeded: Number(playersNeeded),
                    isFriendlyMatchRequest: !!isFriendlyMatchRequest,
                    courtId,
                    creatorId: playerId,
                    bookingId: booking.id,
                },
            });

            if (cleanTeammateIds.length > 0 || cleanTeammateGuestNames.length > 0) {
                await tx.matchRequestParticipant.createMany({
                    data: [
                        ...cleanTeammateIds.map((userId) => ({
                            matchRequestId: matchRequest.id,
                            userId,
                            team: 1, //ιδια ομαδα με τον δημιουργο
                        })),
                        ...cleanTeammateGuestNames.map((guestName) => ({
                            matchRequestId: matchRequest.id,
                            guestName,
                            team: 1,
                            addedById: playerId, //ο παικτης της κρατησης εφερε τον guest
                        })),
                    ],
                });
            }
        }

        return { booking, matchRequest };
    });

    //notification στον registered player (αν υπάρχει)- ο guest δεν έχει λογαριασμό οπότε δεν ειδοποιείται
    if (result.booking.playerId) {
        const message = `Καταχωρήθηκε κράτηση για εσένα στο γήπεδο "${result.booking.court.name}" (${result.booking.startTime.toLocaleString('el-GR')}).`;
        await createNotification(result.booking.playerId, message, result.booking.id, 'BOOKING_CONFIRMED');
    }

    //notification στους registered teammates
    for (const userId of cleanTeammateIds) {
        const message = `Ο ιδιοκτήτης σε πρόσθεσε ως συμπαίκτη σε κράτηση στο "${result.booking.court.name}" (${result.booking.startTime.toLocaleString('el-GR')}).`;
        await createNotification(userId, message, result.booking.id, 'PLAYER_JOINED');
    }

    return { ...result.booking, matchRequest: result.matchRequest };
}

//παίρνω ολςε τις κρατήσεις και πληροφοριες για παικτη 
async function getAllBookings() {
    const bookings = await prisma.booking.findMany({
        include: {
            court: true,
            player: {
                select: {   id: true, fullName: true, email: true, rating: true, avatarUrl: true },
            },
            matchRequest: {
                include: {
                    participants: {
                        include: { user: { select: { id:true, fullName: true, rating: true,  avatarUrl: true}}},
                    }
                }
            }
        },
    }); 
    return bookings;
}


//Επιστρεφι τις κρατησεις στα γήπεδα ενος συγκεκριμενου ιδιοκτητη
async function getBookingByOwner(ownerId) {
    const bookings = await prisma.booking.findMany({
        where: {
            court: {
                ownerId: ownerId, //βρίσκουμε κρατήσεις στα γήπεδα μεσω του ownerId
            },
        },
        include: {
            court: true,
            match: { select: { id: true } },
            player: {
                select: { id:true, fullName: true,email: true, phone: true, rating: true,  avatarUrl: true},
            },
            confirmations: {
                include: { user: { select: { id:true, fullName: true, phone: true}}},
            },
            matchRequest: {
                include: {
                    participants: {
                        include: { user: {select: { id:true, fullName: true, phone: true, rating: true,  avatarUrl: true}}},
                    },
                },
            },
        },
    });
    return bookings;
}

//Επιστρεφει τι προσφατες (<=48ωρων) κρατησεις στα γηπεδα του owener για καταγραφη αποτελεσματος
async function getRecentBookingsForOwner(ownerId) {
    const now = new Date();
    const past48h = new Date(now.getTime() - 48 * 60 * 60 * 1000);

    const bookings = await prisma.booking.findMany({
        where: {
            court: {ownerId},
            status: 'CONFIRMED',
            endTime: { gte: past48h, lte: now},
            match: null,
        },
        include: {   
            court: true,
            player: { select: { id: true, fullName: true, rating: true}},
            matchRequest: {
                include: {
                    creator: { select: { id: true, fullName: true, rating: true,  avatarUrl: true } },
                    participants: {
                        include: { user: { select: { id: true, fullName: true, rating: true,  avatarUrl: true}}},
                    },
                },
            },
        },
        orderBy: {endTime: 'desc'},
    });
    return bookings;
}

//Ακυρώνει μια κρατηση σε γήπεδο του συγκεκριμένου owner
async function cancelBooking(bookingId, ownerId) {
    //βρίσκουμε την κράτηση, μαζί με το γήπεδο
    const booking = await prisma.booking.findUnique({
        where:{ id: bookingId},
        include: { court: true},
    });

    if (!booking) {
        const error = new Error ('Η κρατησ δεν βρέθηκε!');
        error.status = 404; //not found
        throw error;
    }

    //Ελεγχος πως το γήπεδο αυτής της κράτησης ανήκει στον συνδεδεμένο owner
    if (booking.court.ownerId !== ownerId) {
        const error = new Error('Δεν εχεις δικαιωμα να ακυρώσεις αυτή τη κράτηση!');
        error.status = 403; // Forbidden
        throw error;        
    }

    const updatedBooking = await prisma.booking.update ({
        where: { id: bookingId },
        data: { status: 'CANCELLED'},
    });

    //Αν υπαρχει συνδεδεμενο matchRequest, το ακυρωνουμε κι αυτο ωστε να μην μενει "ορφανο" και ανοιχτο
    await prisma.matchRequest.updateMany({
        where: { bookingId, status: { in: ['OPEN', 'FULL'] } },
        data: { status: 'CANCELLED' },
    });

    return updatedBooking;
}

//Ακυρωση κράτησης απο παίκτη
async function cancelBookingAsPlayer(bookingId, playerId) {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId},
        include: { court: true},
    });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρεθηκε!');
        error.status = 404;
        throw error;
    }

    if (booking.playerId !== playerId) {
        const error = new Error('Δεν εχεις δικαίωμα πρόσβασσης σε αύτη τη κράτηση!');
        error.status = 403;
        throw error;
    }
    
    const updatedBooking = await prisma.booking.update({
        where: { id: bookingId},
        data: { status: 'CANCELLED'},
    });
    
    //Αν υπαρχει συνδεδεμενο matchRequest, το ακυρωνουμε κι αυτο ωστε να μην μενει "ορφανο" και ανοιχτο
    await prisma.matchRequest.updateMany({
        where: { bookingId, status: { in: ['OPEN', 'FULL'] } },
        data: { status: 'CANCELLED' },
    });

    //Ειδοποίηση ΟWNER πως ακυρώθηκε η κρατηση(notification)
    const message = `Η κράτηση στο γήπεδο "${booking.court.name}" (${booking.startTime.toLocaleString('el-GR')}) ακυρώθηκε από τον παίκτη.`;
    await createNotification(booking.court.ownerId, message, booking.id, 'BOOKING_CANCELLED');

    return updatedBooking;
}

//Διαγραφει οριστικά μια ακυρωμενη κράτηση σε γήπεδο του συγκεκριμενου owner
async function deleteBooking(bookingId, ownerId) {
    const booking = await prisma.booking.findUnique({
        where: {id: bookingId},
        include: {court: true},
    });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρέθηκε!');
        error.status = 404;
        throw error;
    }

    if (booking.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα να διαγράψεις αυτή τη κράτηση!');
        error.status = 403;
        throw error;
    }

    if (booking.status !== 'CANCELLED') {
        const error = new Error('Μόνο ακυρωμένες κρατήσεις μπορούν να διαγραφούν!');
        error.status = 400;
        throw error;
    }

    await prisma.booking.delete({ where: { id: bookingId } });

    return { message: 'Η κράτηση διαγράφηκε' };
}

//Διαγράφει οριστικά μια ολοκληρωμένη κράτηση του συνδεδεμένου παίκτη
async function deleteBookingAsPlayer(bookingId, playerId) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρέθηκε!');
        error.status = 404;
        throw error;
    }

    if (booking.playerId !== playerId) {
        const error = new Error('Δεν έχεις δικαίωμα να διαγράψεις αυτή τη κράτηση!');
        error.status = 403;
        throw error;
    }

    const isPast = new Date(booking.endTime || booking.startTime) < new Date();
    if (!isPast) {
        const error = new Error('Μόνο ολοκληρωμένες κρατήσεις μπορούν να διαγραφούν!');
        error.status = 400;
        throw error;
    }

    await prisma.booking.delete({ where: { id: bookingId } });
    return { message: 'Η κράτηση διαγράφηκε' };
}

//Ελεγχος όλων των ενεργων κρατησεων
//στελνει υπενθυμιση 24 ωρες πριν, και ξανα 4 ωρες πριν το ματσ
async function sendUpcomingReminders() {
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const in4h = new Date(now.getTime() + 4 * 60 * 60 * 1000);

    // Υπενθύμιση 24ωρών
    const bookings24h = await prisma.booking.findMany({
        where: {
            status: 'CONFIRMED',
            reminder24hSent: false,
            playerId: { not: null },
            startTime: { gte: in4h, lte: in24h },
        },
        include: { court: true },
    });

    for (const booking of bookings24h) {
        try {
            const message = `Υπενθύμιση: έχεις κράτηση στο "${booking.court.name}" στις ${booking.startTime.toLocaleString('el-GR', { timeZone: 'Europe/Athens', hour12: false })}.`;
            await createNotification(booking.playerId, message, booking.id, 'BOOKING_REMINDER');
            await prisma.booking.update({
                where: { id: booking.id },
                data: { reminder24hSent: true },
            });
        } catch (err) {
            console.error(`Reminder 24h failed for booking ${booking.id}:`, err.message);
        }
    }

    // Υπενθύμιση 4ωρών
    const bookings4h = await prisma.booking.findMany({
        where: {
            status: 'CONFIRMED',
            reminder4hSent: false,
            playerId: { not: null },
            startTime: { gte: now, lte: in4h },
        },
        include: { court: true },
    });

    for (const booking of bookings4h) {
        try {
            const message = `Υπενθύμιση: το ματς σου στο "${booking.court.name}" ξεκινάει σε λίγες ώρες (${booking.startTime.toLocaleString('el-GR', { timeZone: 'Europe/Athens', hour12: false })}).`;
            await createNotification(booking.playerId, message, booking.id, 'BOOKING_REMINDER');
            await prisma.notification.updateMany({
                where: { userId: booking.playerId, bookingId: booking.id, type: 'BOOKING_REMINDER', isRead: false },
                data: { isRead: true },
            });
        } catch (err) {
            console.error(`Reminder 4h failed for booking ${booking.id}:`, err.message);
        }
    }
}

//Owner ζητάει επιβεβαίωση παρουσίας από όλους τους παίκτες μιας κράτησης
async function requestAttendanceConfirmation(bookingId, ownerId) {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
            court: true,
            matchRequest: { include: { participants: true } },
        },
    });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρέθηκε!');
        error.status = 404;
        throw error;
    }
    if (booking.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτή την κράτηση!');
        error.status = 403;
        throw error;
    }

    //Μαζεύουμε όλους τους registered παίκτες αυτής της κράτησης (single player ή match request participants)
    const userIds = new Set();
    if (booking.playerId) userIds.add(booking.playerId);
    if (booking.matchRequest) {
        for (const p of booking.matchRequest.participants) {
            if (p.userId) userIds.add(p.userId);
        }
    }

    if (userIds.size === 0) {
        const error = new Error('Δεν υπάρχουν παίκτες με λογαριασμό σε αυτή την κράτηση');
        error.status = 400;
        throw error;
    }

    const results = [];
    for (const userId of userIds) {
        const confirmation = await prisma.bookingConfirmation.upsert({
            where: { bookingId_userId: { bookingId: booking.id, userId } },
            update: { status: 'PENDING', requestedAt: new Date(), respondedAt: null, ownerAcknowledgedAt: null },
            create: { bookingId: booking.id, userId, status: 'PENDING' },
        });
        //Αν υπάρχουν παλιά αδιάβαστα αιτήματα για την ίδια κράτηση, τα κλείνουμε ώστε να μείνει ένα
        await prisma.notification.updateMany({
            where: { userId, bookingId: booking.id, type: 'ATTENDANCE_CONFIRM_REQUEST', isRead: false },
            data: { isRead: true },
        });
        const message = `Ο ιδιοκτήτης ζητάει επιβεβαίωση παρουσίας για την κράτηση στο "${booking.court.name}" (${booking.startTime.toLocaleString('el-GR')}).`;
        await createNotification(userId, message, booking.id, 'ATTENDANCE_CONFIRM_REQUEST');
        results.push(confirmation);
    }

    return results;
}

//Παίκτης απαντάει σε αίτημα επιβεβαίωσης (CONFIRMED ή DECLINED)
async function respondToConfirmation(bookingId, userId, status) {
    if (!['CONFIRMED', 'DECLINED'].includes(status)) {
        const error = new Error('Μη έγκυρη κατάσταση επιβεβαίωσης');
        error.status = 400;
        throw error;
    }

    const confirmation = await prisma.bookingConfirmation.findUnique({
        where: { bookingId_userId: { bookingId, userId } },
    });
    if (!confirmation) {
        const error = new Error('Δεν βρέθηκε αίτημα επιβεβαίωσης για εσένα σε αυτή την κράτηση');
        error.status = 404;
        throw error;
    }

    const updated = await prisma.bookingConfirmation.update({
        where: { id: confirmation.id },
        data: { status, respondedAt: new Date(), ownerAcknowledgedAt: null },
    });

    //Μαρκάρουμε διαβασμένα ΟΛΑ τα εκκρεμή αιτήματα παρουσίας αυτής της κράτησης (και τα διπλότυπα)
    await prisma.notification.updateMany({
        where: { userId, bookingId, type: 'ATTENDANCE_CONFIRM_REQUEST', isRead: false },
        data: { isRead: true },
    });

    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { court: true, player: { select: { fullName: true } } },
    });

    const respondingUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { fullName: true },
    });
    const playerName = respondingUser?.fullName ?? 'Ένας παίκτης';

    const message = status === 'CONFIRMED'
        ? `${playerName} επιβεβαίωσε πως θα έρθει στην κράτηση στο "${booking.court.name}".`
        : `${playerName} δήλωσε πως ΔΕΝ θα έρθει στην κράτηση στο "${booking.court.name}".`;

    await createNotification(
        booking.court.ownerId,
        message,
        booking.id,
        status === 'CONFIRMED' ? 'ATTENDANCE_CONFIRMED' : 'ATTENDANCE_DECLINED'
    );

    return updated;
}

//Ο owner αλλάζει την ώρα μιας κράτησης σε γήπεδό του
async function rescheduleBooking(bookingId, ownerId, startTime, endTime) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start) || isNaN(end) || end <= start) {
        const error = new Error('Μη έγκυρη ώρα έναρξης ή λήξης');
        error.status = 400;
        throw error;
    }

    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
            court: true,
            matchRequest: { include: { participants: true } },
        },
    });

    if (!booking) {
        const error = new Error('Η κράτηση δεν βρέθηκε!');
        error.status = 404;
        throw error;
    }
    if (booking.court.ownerId !== ownerId) {
        const error = new Error('Δεν έχεις δικαίωμα σε αυτή την κράτηση!');
        error.status = 403;
        throw error;
    }
    if (booking.status !== 'CONFIRMED') {
        const error = new Error('Μπορείς να αλλάξεις ώρα μόνο σε ενεργή κράτηση');
        error.status = 400;
        throw error;
    }
    if (booking.endTime < new Date()) {
        const error = new Error('Δεν μπορείς να αλλάξεις ώρα σε κράτηση που έχει ήδη γίνει');
        error.status = 400;
        throw error;
    }
    if (start < new Date()) {
        const error = new Error('Δεν μπορείς να βάλεις ώρα που έχει ήδη περάσει');
        error.status = 400;
        throw error;
    }

    //Ίδιος έλεγχος ωραρίου με τη δημιουργία κράτησης
    const OPEN_HOUR = 9;
    const LAST_BOOKING_HOUR = 22;
    const startHour = start.getHours();
    const startMinute = start.getMinutes();
    if (startHour < OPEN_HOUR || startHour > LAST_BOOKING_HOUR || (startHour === LAST_BOOKING_HOUR && startMinute > 0)) {
        const error = new Error('Οι κρατήσεις ξεκινούν από τις 09:00 και η τελευταία κράτηση γίνεται στις 22:00');
        error.status = 400;
        throw error;
    }

    //Αν η ώρα δεν άλλαξε, δεν κάνουμε τίποτα (ούτε ειδοποιήσεις, ούτε διαγραφή επιβεβαιώσεων)
    if (booking.startTime.getTime() === start.getTime() && booking.endTime.getTime() === end.getTime()) {
        return booking;
    }

    //Το νέο διάστημα δεν πρέπει να πέφτει σε περίοδο μη διαθεσιμότητας
    await assertCourtNotBlocked(booking.courtId, start, end);

    //Έλεγχος σύγκρουσης, ΕΞΑΙΡΩΝΤΑΣ την ίδια την κράτηση (αλλιώς θα συγκρουόταν με τον εαυτό της)
    const conflictingBooking = await prisma.booking.findFirst({
        where: {
            id: { not: bookingId },
            courtId: booking.courtId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
        },
    });
    if (conflictingBooking) {
        const error = new Error('Το γήπεδο δεν είναι διαθέσιμο για αυτό το χρονικό διάστημα.');
        error.status = 409;
        throw error;
    }

    const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);

    const updated = await prisma.$transaction(async (tx) => {
        const b = await tx.booking.update({
            where: { id: bookingId },
            data: {
                startTime: start,
                endTime: end,
                //Μηδενίζουμε τις υπενθυμίσεις ώστε να ξαναστείλουν για τη νέα ώρα
                reminder24hSent: false,
                reminder4hSent: false,
            },
        });

        //Οι επιβεβαιώσεις παρουσίας αφορούσαν την παλιά ώρα, άρα διαγράφονται
        await tx.bookingConfirmation.deleteMany({ where: { bookingId } });

        //Συγχρονίζουμε και το ανοιχτό αίτημα, αλλιώς θα δείχνει την παλιά ώρα στις Ανοιχτές Θέσεις
        if (booking.matchRequest) {
            await tx.matchRequest.update({
                where: { id: booking.matchRequest.id },
                data: { requestedTime: start, durationMinutes },
            });
        }
        return b;
    });

    //Ειδοποιούμε όλους τους registered παίκτες (guests δεν έχουν λογαριασμό)
    const userIds = new Set();
    if (booking.playerId) userIds.add(booking.playerId);
    if (booking.matchRequest) {
        for (const p of booking.matchRequest.participants) {
            if (p.userId) userIds.add(p.userId);
        }
    }
    const message = `Άλλαξε η ώρα της κράτησης στο "${booking.court.name}". Νέα ώρα: ${start.toLocaleString('el-GR', {timeZone: 'Europe/Athens', hour12: false })}.`;
    for (const userId of userIds) {
        await createNotification(userId, message, booking.id, 'BOOKING_RESCHEDULED');
    }

    return updated;
}

export { createBooking, createBookingByOwner, getAllBookings, getBookingByOwner, getRecentBookingsForOwner,cancelBooking, cancelBookingAsPlayer,sendUpcomingReminders, deleteBooking, deleteBookingAsPlayer, requestAttendanceConfirmation, respondToConfirmation, rescheduleBooking };