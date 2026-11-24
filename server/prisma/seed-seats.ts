import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const tripId = 1;

  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
  });

  if (!trip) {
    throw new Error(`Trip with id ${tripId} was not found.`);
  }

  const seats = Array.from({ length: 40 }, (_, index) => {
    const number = index + 1;

    return {
      tripId,
      seatCode: `G${String(number).padStart(2, "0")}`,
      floor: number <= 20 ? 1 : 2,
    };
  });

  for (const seat of seats) {
    await prisma.seat.upsert({
      where: {
        tripId_seatCode: {
          tripId: seat.tripId,
          seatCode: seat.seatCode,
        },
      },
      update: {},
      create: seat,
    });
  }

  console.log(`Initialized 40 seats for trip ${tripId}.`);
}

main()
  .catch((error) => {
    console.error("Failed to initialize seats:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });