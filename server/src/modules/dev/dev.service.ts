
import prisma from "../../lib/prisma";

const TEST_OPERATOR_PREFIX = "BusGo Test -";
const TOTAL_SEATS = 40;
const TOTAL_DAYS = 400;
const SEAT_BATCH_SIZE = 1000;

const routes = [
  // Existing routes
  { fromCity: "Đà Nẵng", toCity: "Huế", price: 120000, duration: 2 },
  { fromCity: "Huế", toCity: "Đà Nẵng", price: 130000, duration: 2 },
  { fromCity: "Đà Nẵng", toCity: "Hà Nội", price: 450000, duration: 14 },
  { fromCity: "Hà Nội", toCity: "Đà Nẵng", price: 480000, duration: 14 },
  { fromCity: "Đà Nẵng", toCity: "TP. Hồ Chí Minh", price: 550000, duration: 17 },
  { fromCity: "TP. Hồ Chí Minh", toCity: "Đà Nẵng", price: 580000, duration: 17 },
  { fromCity: "Đà Nẵng", toCity: "Quảng Ngãi", price: 100000, duration: 3 },
  { fromCity: "Quảng Ngãi", toCity: "Đà Nẵng", price: 110000, duration: 3 },
  { fromCity: "Huế", toCity: "Hà Nội", price: 500000, duration: 13 },
  { fromCity: "Hà Nội", toCity: "Huế", price: 520000, duration: 13 },
  { fromCity: "Đà Nẵng", toCity: "Quy Nhơn", price: 220000, duration: 5 },
  { fromCity: "Quy Nhơn", toCity: "Đà Nẵng", price: 230000, duration: 5 },

  // Additional routes
  { fromCity: "Hà Nội", toCity: "Hải Phòng", price: 120000, duration: 2.5 },
  { fromCity: "Hải Phòng", toCity: "Hà Nội", price: 130000, duration: 2.5 },
  { fromCity: "Hà Nội", toCity: "Ninh Bình", price: 100000, duration: 2 },
  { fromCity: "Ninh Bình", toCity: "Hà Nội", price: 110000, duration: 2 },
  { fromCity: "Nha Trang", toCity: "Đà Lạt", price: 180000, duration: 4 },
  { fromCity: "Đà Lạt", toCity: "Nha Trang", price: 190000, duration: 4 },
  { fromCity: "Đà Nẵng", toCity: "Quảng Trị", price: 150000, duration: 3.5 },
  { fromCity: "Quảng Trị", toCity: "Đà Nẵng", price: 160000, duration: 3.5 },
  { fromCity: "TP. Hồ Chí Minh", toCity: "Cần Thơ", price: 160000, duration: 4 },
  { fromCity: "Cần Thơ", toCity: "TP. Hồ Chí Minh", price: 170000, duration: 4 },
];

const departureTimes = [
  { time: "07:00", priceMultiplier: 1 },
  { time: "14:00", priceMultiplier: 1.1 },
  { time: "20:00", priceMultiplier: 1.2 },
];

const getVietnamDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
};

const addDays = (dateString: string, days: number): string => {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getTripKey = (
  fromCity: string,
  toCity: string,
  departureAt: Date,
): string => {
  return `${fromCity}|${toCity}|${departureAt.getTime()}`;
};

export const seedTestTrips = async () => {
  const today = getVietnamDate();
  const startDate = addDays(today, 1);
  const endDate = addDays(startDate, TOTAL_DAYS - 1);

  let createdTrips = 0;
  let createdSeats = 0;
  let skippedTrips = 0;

  for (let day = 0; day < TOTAL_DAYS; day++) {
    const departureDate = addDays(startDate, day);
    const nextDate = addDays(departureDate, 1);

    const dayStart = new Date(`${departureDate}T00:00:00+07:00`);
    const dayEnd = new Date(`${nextDate}T00:00:00+07:00`);

    const result = await prisma.$transaction(
      async (tx) => {
        const existingTrips = await tx.trip.findMany({
          where: {
            operatorName: {
              startsWith: TEST_OPERATOR_PREFIX,
            },
            departureAt: {
              gte: dayStart,
              lt: dayEnd,
            },
          },
          select: {
            fromCity: true,
            toCity: true,
            departureAt: true,
          },
        });

        const existingKeys = new Set(
          existingTrips.map((trip) =>
            getTripKey(trip.fromCity, trip.toCity, trip.departureAt),
          ),
        );

        const tripsToCreate = [];

        for (const route of routes) {
          for (const departure of departureTimes) {
            const departureAt = new Date(
              `${departureDate}T${departure.time}:00+07:00`,
            );

            const key = getTripKey(
              route.fromCity,
              route.toCity,
              departureAt,
            );

            if (existingKeys.has(key)) {
              skippedTrips++;
              continue;
            }

            const arrivalAt = new Date(
              departureAt.getTime() + route.duration * 60 * 60 * 1000,
            );

            const price =
              Math.round(
                (route.price * departure.priceMultiplier) / 1000,
              ) * 1000;

            tripsToCreate.push({
              operatorName: `${TEST_OPERATOR_PREFIX} ${route.fromCity}`,
              busType: "Giường nằm",
              fromCity: route.fromCity,
              toCity: route.toCity,
              departureAt,
              arrivalAt,
              price,
              totalSeats: TOTAL_SEATS,
              availableSeats: TOTAL_SEATS,
            });
          }
        }

        if (tripsToCreate.length === 0) {
          return {
            trips: 0,
            seats: 0,
          };
        }

        const created = await tx.trip.createManyAndReturn({
          data: tripsToCreate,
          select: {
            id: true,
          },
        });

        const seatData = created.flatMap((trip) =>
          Array.from({ length: TOTAL_SEATS }, (_, index) => ({
            tripId: trip.id,
            seatCode: `g${String(index + 1).padStart(2, "0")}`,
            floor: index < 20 ? 1 : 2,
          })),
        );

        for (let index = 0; index < seatData.length; index += SEAT_BATCH_SIZE) {
          const batch = seatData.slice(
            index,
            index + SEAT_BATCH_SIZE,
          );

          await tx.seat.createMany({
            data: batch,
          });
        }

        return {
          trips: created.length,
          seats: seatData.length,
        };
      },
      {
        maxWait: 10000,
        timeout: 120000,
      },
    );

    createdTrips += result.trips;
    createdSeats += result.seats;
  }

  return {
    createdTrips,
    createdSeats,
    skippedTrips,
    routes: routes.length,
    days: TOTAL_DAYS,
    departureTimesPerDay: departureTimes.length,
    totalSeatsPerTrip: TOTAL_SEATS,
    startDate,
    endDate,
    maximumTrips: TOTAL_DAYS * routes.length * departureTimes.length,
    maximumSeats:
      TOTAL_DAYS * routes.length * departureTimes.length * TOTAL_SEATS,
  };
};
