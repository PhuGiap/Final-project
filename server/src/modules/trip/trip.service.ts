import prisma from "../../lib/prisma";

interface SearchTripsInput {
  from: string;
  to: string;
  departureDate: string;
  passengers: number;
}

const normalizeCity = (value: string): string => {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");
};


export const searchTrips = async ({
  from,
  to,
  departureDate,
  passengers,
}: SearchTripsInput) => {
  const startOfDay = new Date(`${departureDate}T00:00:00+07:00`);

  const endOfDay = new Date(startOfDay);
  endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

  const now = new Date();

  const trips = await prisma.trip.findMany({
    where: {
      departureAt: {
        gte: startOfDay,
        lt: endOfDay,
        gt: now,
      },
    },
    include: {
      seats: {
        select: {
          bookingSeats: {
            where: {
              booking: {
                OR: [
                  { status: "CONFIRMED" },
                  {
                    status: "PENDING",
                    expiresAt: { gt: now },
                  },
                ],
              },
            },
            select: {
              id: true,
            },
          },
        },
      },
    },
    orderBy: {
      departureAt: "asc",
    },
  });

  const normalizedFrom = normalizeCity(from);
  const normalizedTo = normalizeCity(to);

  return trips
    .filter(
      (trip) =>
        normalizeCity(trip.fromCity) === normalizedFrom &&
        normalizeCity(trip.toCity) === normalizedTo,
    )
    .map((trip) => {
      const availableSeats = trip.seats.filter(
        (seat) => seat.bookingSeats.length === 0,
      ).length;

      const { seats, ...tripData } = trip;

      return {
        ...tripData,
        availableSeats,
      };
    })
    .filter((trip) => trip.availableSeats >= passengers);
};
export const getTripSeats = async (tripId: number) => {
  const now = new Date();

  const trip = await prisma.trip.findUnique({
    where: {
      id: tripId,
    },
    select: {
      id: true,
      operatorName: true,
      busType: true,
      fromCity: true,
      toCity: true,
      departureAt: true,
      arrivalAt: true,
      price: true,
      totalSeats: true,
      seats: {
        orderBy: {
          seatCode: "asc",
        },
        select: {
          id: true,
          seatCode: true,
          floor: true,
          bookingSeats: {
            where: {
              booking: {
                OR: [
                  {
                    status: "CONFIRMED",
                  },
                  {
                    status: "PENDING",
                    expiresAt: {
                      gt: now,
                    },
                  },
                ],
              },
            },
            select: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!trip) {
    return null;
  }

  const seats = trip.seats.map((seat) => ({
    id: seat.id,
    seatCode: seat.seatCode,
    floor: seat.floor,
    status:
      seat.bookingSeats.length > 0
        ? ("BOOKED" as const)
        : ("AVAILABLE" as const),
  }));

  return {
    id: trip.id,
    operatorName: trip.operatorName,
    busType: trip.busType,
    fromCity: trip.fromCity,
    toCity: trip.toCity,
    departureAt: trip.departureAt,
    arrivalAt: trip.arrivalAt,
    price: trip.price,
    totalSeats: trip.totalSeats,
    availableSeats: seats.filter(
      (seat) => seat.status === "AVAILABLE",
    ).length,
    seats,
  };
};
