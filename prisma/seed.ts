import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type BookingType } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Source: Room Booking proposal → "Floor 2 — Room Inventory".
const floor2: {
  code: string;
  name: string | null;
  capacity: number;
  bookingType: BookingType;
}[] = [
  {
    code: "Maadi Office-2-1",
    name: "Cairo",
    capacity: 9,
    bookingType: "WHOLE_ROOM",
  },
  {
    code: "Maadi Office-2-2",
    name: "Sanaa",
    capacity: 5,
    bookingType: "WHOLE_ROOM",
  },
  {
    code: "Maadi Office-2-3",
    name: "Asmara",
    capacity: 5,
    bookingType: "WHOLE_ROOM",
  },
  {
    code: "Maadi Office-2-4",
    name: "Khartoum",
    capacity: 11,
    bookingType: "WHOLE_ROOM",
  },
  {
    code: "Maadi Office-2-5",
    name: "Damascus",
    capacity: 7,
    bookingType: "WHOLE_ROOM",
  },
  { code: "Silent Room", name: null, capacity: 10, bookingType: "SEAT_LEVEL" },
  {
    code: "Silent Box 1",
    name: null,
    capacity: 1,
    bookingType: "SINGLE_OCCUPANT",
  },
  {
    code: "Silent Box 2",
    name: null,
    capacity: 1,
    bookingType: "SINGLE_OCCUPANT",
  },
];

const equipmentItems = [
  { name: "Monitor", iconKey: "monitor", sortOrder: 0 },
  { name: "HDMI", iconKey: "plug", sortOrder: 1 },
  { name: "Mouse and Keyboard", iconKey: "keyboard", sortOrder: 2 },
  { name: "Whiteboard", iconKey: "presentation", sortOrder: 3 },
];

async function main() {
  // `--if-empty` (used on every cloud deploy): only seed a brand-new database, so data
  // the team entered on dev survives deploys. Re-seed on purpose with plain `db:seed`.
  if (process.argv.includes("--if-empty") && (await prisma.floor.count()) > 0) {
    console.log("Database already has data, skipping seed.");
    return;
  }

  // Floor 1 is an open item in the proposal (names/capacities not shared yet).
  await prisma.floor.upsert({
    where: { number: 1 },
    update: {},
    create: { number: 1, name: "Floor 1" },
  });
  const f2 = await prisma.floor.upsert({
    where: { number: 2 },
    update: {},
    create: { number: 2, name: "Floor 2" },
  });

  const employee = await prisma.user.upsert({
    where: { email: "dev.employee@rooms.local" },
    update: {
      name: "Dev Employee",
      role: "EMPLOYEE",
    },
    create: {
      name: "Dev Employee",
      email: "dev.employee@rooms.local",
      role: "EMPLOYEE",
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: "dev.admin@rooms.local" },
    update: {
      name: "Dev Admin",
      role: "ADMIN",
    },
    create: {
      name: "Dev Admin",
      email: "dev.admin@rooms.local",
      role: "ADMIN",
    },
  });
  // Create equipment definitions without creating duplicates on repeated seed runs.
  const equipmentByName = new Map<string, string>();

  for (const item of equipmentItems) {
    const equipment = await prisma.equipment.upsert({
      where: { name: item.name },
      update: {
        iconKey: item.iconKey,
        sortOrder: item.sortOrder,
      },
      create: item,
    });

    equipmentByName.set(equipment.name, equipment.id);
  }

  const roomsByCode = new Map<string, string>();
  let silentRoomId: string | undefined;

  for (const [i, r] of floor2.entries()) {
    const room = await prisma.room.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        capacity: r.capacity,
        bookingType: r.bookingType,
        sortOrder: i,
      },
      create: { ...r, sortOrder: i, floorId: f2.id },
    });

    roomsByCode.set(room.code, room.id);

    if (r.code === "Silent Room") {
      silentRoomId = room.id;
    }

    if (r.bookingType === "SEAT_LEVEL") {
      for (let number = 1; number <= r.capacity; number++) {
        await prisma.seat.upsert({
          where: {
            roomId_number: {
              roomId: room.id,
              number,
            },
          },
          update: {},
          create: {
            roomId: room.id,
            number,
          },
        });
      }
    }
  }

  const cairoRoom = await prisma.room.findUniqueOrThrow({
    where: { code: "Maadi Office-2-1" },
  });

  const silentRoom = await prisma.room.findUniqueOrThrow({
    where: { code: "Silent Room" },
  });

  const silentSeat = await prisma.seat.findFirstOrThrow({
    where: {
      roomId: silentRoom.id,
      number: 1,
    },
  });

  const silentBox = await prisma.room.findUniqueOrThrow({
    where: { code: "Silent Box 1" },
  });

  const now = new Date();
  const startsAt = new Date(now);
  startsAt.setUTCDate(startsAt.getUTCDate() + 1);
  startsAt.setUTCHours(8, 0, 0, 0);

  const endsAt = new Date(startsAt);
  endsAt.setUTCHours(9, 0, 0, 0);

  const bookings = [
    {
      id: "seed-cairo-booking",
      roomId: cairoRoom.id,
      seatId: null,
      holderId: employee.id,
      createdById: admin.id,
      startsAt,
      endsAt,
    },
    {
      id: "seed-silent-seat-booking",
      roomId: silentRoom.id,
      seatId: silentSeat.id,
      holderId: employee.id,
      createdById: employee.id,
      startsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
      endsAt: new Date(endsAt.getTime() + 60 * 60 * 1000),
    },
    {
      id: "seed-silent-box-booking",
      roomId: silentBox.id,
      seatId: null,
      holderId: employee.id,
      createdById: employee.id,
      startsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
      endsAt: new Date(endsAt.getTime() + 2 * 60 * 60 * 1000),
    },
  ];
  for (const booking of bookings) {
    await prisma.booking.upsert({
      where: { id: booking.id },
      update: booking,
      create: booking,
    });
  }

  // PLACEHOLDER assignments only — these are examples, not confirmed office inventory.
  const placeholderRoomAssignments = [
    {
      roomCode: "Maadi Office-2-1",
      equipmentName: "Monitor",
    },
    {
      roomCode: "Maadi Office-2-1",
      equipmentName: "HDMI",
    },
    {
      roomCode: "Maadi Office-2-2",
      equipmentName: "Whiteboard",
    },
  ];

  await prisma.roomEquipment.createMany({
    data: placeholderRoomAssignments.map((assignment) => ({
      roomId: roomsByCode.get(assignment.roomCode)!,
      equipmentId: equipmentByName.get(assignment.equipmentName)!,
    })),
    skipDuplicates: true,
  });

  // PLACEHOLDER seat assignments for a couple of Silent Room seats.
  if (silentRoomId) {
    const silentSeats = await prisma.seat.findMany({
      where: {
        roomId: silentRoomId,
        number: { in: [1, 2] },
      },
      select: {
        id: true,
        number: true,
      },
    });

    const placeholderSeatAssignments = [
      { seatNumber: 1, equipmentName: "Monitor" },
      { seatNumber: 2, equipmentName: "Mouse and Keyboard" },
    ];

    await prisma.seatEquipment.createMany({
      data: placeholderSeatAssignments.map((assignment) => ({
        seatId: silentSeats.find(
          (seat) => seat.number === assignment.seatNumber,
        )!.id,
        equipmentId: equipmentByName.get(assignment.equipmentName)!,
      })),
      skipDuplicates: true,
    });
  }

  console.log(
    `Seeded 2 floors, ${floor2.length} rooms, and ${equipmentItems.length} equipment items.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
