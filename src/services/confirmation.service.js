import prisma from '../config/prisma.js';
import { createNotification } from './notification.service.js';

//Βρισκει ποιοι ειναι οι παικτες μιας κρατησης(απλη κραρτηση η ζητησε ματς)
async function getBookingAttendees(bookingId) {
  const booking = await prisma.booking.findUnique({
    where: { id: Number(bookingId) },
    include: {
      matchRequest: { include: {participants: true} },
    },
  });
  
  if (!booking) {
    const err = new Error('Δεν βρεθηκε κράτηση');
    err.status = 404;
    throw err;
  }

  const userIds = new Set();
  if (booking.playerId) userIds.add(booking.playerId);
  if (booking.matchRequest) {
    for (const p of booking.matchRequest.participants) {
        if (p.userId) userIds.add(p.userId);   // οι guests δεν έχουν userId
    }
  }
  return {booking, userIds: [...userIds]};
}

//ο Owner ζηταει επιβεβαίωσ παρουσιας απο ολους τους παικτες μιας κράτησης
async function requestAttendanceConfirmation(bookingId, ownerId) {
    const {booking, userIds} = await getBookingAttendees(bookingId);

    const court = await prisma.court.findUnique({ where: { id: booking.courtId } });
    if (!court || court.ownerId !== ownerId) {
      const err = new Error('Δεν εχεις δικαίωμα σε αυτη τη κρατηση');
      err.status = 403;
      throw err;
    }
    if (userIds.length === 0) {
      const err = new Error('Δεν υπάρχουν παικτες με λογαριασμό σε αυτη τη κρατηση');
      err.status = 400;
      throw err;
    }

    const result =  [];
    for (const userId of userIds) {
        const confirmation = await prisma.bookingConfirmation.upsert({
            where: { bookingId_userId: { bookingId: booking.id, userId } },
            update: { status: 'PENDING', requestedAt: new Date(), respondedAt: null, ownerAcknowledgedAt: null },
            create: { bookingId: booking.id, userId, status: 'PENDING' },
        });
        await createNotification(
            userId,
            `Ο ιδιοκτήτης του γηπέδου ζητά επιβεβαίωση παρουσίας για την κράτηση στο γήπεδο ${court.name} στις ${booking.startTime.toLocaleString('el-GR', { timeZone: 'Europe/Athens', hour12: false })}`,
            booking.id,
            'ATTENDANCE_CONFIRM_REQUEST'
        );
        result.push(confirmation);
    }
    return result;
}

//Ο παικτης απανταει(CONFIRMED / DECLINED) στην αιτηση επιβεβαιωσης παρουσιας
// TODO: δεν χρησιμοποιείται (το route το εξυπηρετεί το booking.service.js).
// Έχει λάθος όνομα στο μήνυμα (booking.player αντί για τον χρήστη που απάντησε).
async function respondToConfirmation(bookingId, userId, status) {
    if (!['CONFIRMED', 'DECLINED'].includes(status)) {
        const err = new Error('Μη έγκυρη απάντηση');
        err.status = 400;
        throw err;
    }
    
    const confirmation = await prisma.bookingConfirmation.findUnique({
        where: { bookingId_userId: { bookingId: Number(bookingId), userId } },
    });
    if (!confirmation) {
        const err = new Error('Δεν βρέθηκε αίτημα επιβεβαίωσης για αυτή τη κράτηση');
        err.status = 404;
        throw err;
    }

    const updated = await prisma.bookingConfirmation.update({
        where: {id: confirmation.id},
        data: { status, respondedAt: new Date(), ownerAcknowledgedAt: null },
    });

    //Ενημερωση owner για την απαντηση του παικτη
    const booking = await prisma.booking.findUnique({
        where: { id: Number(bookingId) },
        include: { court: true, player: { select: { fullName: true} } },
    });
    const message = status === 'CONFIRMED'
        ? `${booking.player.fullName} επιβεβαίωσε την παρουσία του στην κράτηση στο γήπεδο ${booking.court.name} στις ${booking.startTime.toLocaleString()}`
        : `${booking.player.fullName} δήλωσε πως ΔΕΝ θα ερθει στην κράτηση στο γήπεδο ${booking.court.name} στις ${booking.startTime.toLocaleString()}`;
    
    await createNotification(
        booking.court.ownerId,
        message,
        booking.id,
        status === 'CONFIRMED' ? 'ATTENDANCE_CONFIRMED' : 'ATTENDANCE_DECLINED'
    );

    return updated;
}

//Ο owner ορίζει χειροκίνητα την παρουσία ενός παίκτη (π.χ. μετά από τηλεφώνημα)
async function setConfirmationByOwner(bookingId, userId, ownerId, status) {
    if (!['CONFIRMED', 'DECLINED'].includes(status)) {
        const err = new Error('Μη έγκυρη απάντηση');
        err.status = 400;
        throw err;
    }

    bookingId = Number(bookingId);
    userId = Number(userId);

    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { court: true },
    });
    if (!booking) {
        const err = new Error('Δεν βρέθηκε κράτηση');
        err.status = 404;
        throw err;
    }
    if (booking.court.ownerId !== ownerId) {
        const err = new Error('Δεν έχεις δικαίωμα σε αυτή την κράτηση!!!');
        err.status = 403;
        throw err;
    }

    const confirmation = await prisma.bookingConfirmation.findUnique({
        where: { bookingId_userId: { bookingId, userId } },
    });
    if (!confirmation) {
        const err = new Error('Δεν βρέθηκε αίτημα επιβεβαίωσης για αυτόν τον παίκτη');
        err.status = 404;
        throw err;
    }

    const updated = await prisma.bookingConfirmation.update({
        where: { id: confirmation.id },
        data: {
            status,
            respondedAt: new Date(),
            ownerAcknowledgedAt: status === 'DECLINED' ? new Date() : null,
        },
    });

    //Ο παίκτης δεν χρειάζεται πια το αίτημα παρουσίας, το μαρκάρουμε διαβασμένο
    await prisma.notification.updateMany({
        where: { userId, bookingId, type: 'ATTENDANCE_CONFIRM_REQUEST', isRead: false },
        data: { isRead: true },
    });

    return updated;
}

//Ο owner πατάει "Ενημερώθηκα" στις απουσίες: κρατάμε ότι τις είδε (μόνο για κρατήσεις στα γήπεδά του)
async function acknowledgeDeclines(ids, ownerId) {
    if (!Array.isArray(ids) || ids.length === 0) {
        const err = new Error('Λείπουν τα ids');
        err.status = 400;
        throw err;
    }

    const cleanIds = ids.map(Number).filter(Number.isInteger);

    const result = await prisma.bookingConfirmation.updateMany({
        where: {
            id: { in: cleanIds },
            status: 'DECLINED',
            booking: { court: { ownerId } },   // ασφάλεια: μόνο στα γήπεδά του
        },
        data: { ownerAcknowledgedAt: new Date() },
    });

    return { updated: result.count };
}

export { getBookingAttendees, requestAttendanceConfirmation, respondToConfirmation, setConfirmationByOwner, acknowledgeDeclines };