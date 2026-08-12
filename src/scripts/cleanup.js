import prisma from '../config/prisma.js';

async function cleanup() {
    const result = await prisma.matchRequest.updateMany({
        where: {
            status: { in: ['OPEN', 'FULL'] },
            booking: { status: 'CANCELLED' },
        },
        data: { status: 'CANCELLED' },
    });

    console.log(`Ενημερώθηκαν ${result.count} match requests.`);
    await prisma.$disconnect();
}

cleanup().catch((err) => {
    console.error(err);
    process.exit(1);
});