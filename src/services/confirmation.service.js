import prisma from '../prisma';
import { createNotification } from './notification.service';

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
    for (const p of booking.matchRequest.participants) userIds.add(p.userId);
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
        const notification = await prisma.bookingConfirmationNotification.upsert({
            where: { bookingId_userId: { bookingId: booking.id, userId } },
            update: { status: 'PENDING', requestedAt: new Date(), respondedAt: null },
            create: { bookingId: booking.id, userId, status: 'PENDING'},
        });
        await createNotification(
            userId,
            `Ο ιδιοκτήτης του γηπέδου ζητά επιβεβαίωση παρουσίας για την κρατηση στο γήπεδο ${court.name} στις ${booking.startTime.toLocaleString()}`,
            booking.id,
            'ATTENDANCE_CONFIRMATION_REQUEST'
        );
        result.push(notification);
    }
    return result;
}

//Ο παικτης απανταει(CONFIRMED / DECLINED) στην αιτηση επιβεβαιωσης παρουσιας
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
        data: { status, respondedAt: new Date() },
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

export { getBookingAttendees, requestAttendanceConfirmation, respondToConfirmation};