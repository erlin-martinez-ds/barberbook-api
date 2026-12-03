
process.env.JWT_SECRET = "clave-de-prueba-segura-para-jwt";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const Booking = require("../src/models/booking.model");
const User = require("../src/models/user.model");
const Barber = require("../src/models/barber.model");
const app = require("../src/app");

jest.mock("../src/models/booking.model");
jest.mock("../src/models/user.model");
jest.mock("../src/models/barber.model");

const JWT_SECRET = "clave-de-prueba-segura-para-jwt";

const clientId = new mongoose.Types.ObjectId().toString();
const otherClientId = new mongoose.Types.ObjectId().toString();
const barberUserId = new mongoose.Types.ObjectId().toString();
const barberProfileId = new mongoose.Types.ObjectId().toString();

const createToken = (role = "USER", userId = clientId) =>
  jwt.sign({ role }, JWT_SECRET, {
    subject: userId,
    expiresIn: "1h",
  });

const mockUserRole = (role = "USER", userId = clientId) => {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue({
      _id: userId,
      role,
    }),
  });
};

const mockBookingFind = (bookings = []) => {
  const query = {
    sort: jest.fn(),
    populate: jest.fn(),
  };

  query.sort.mockReturnValue(query);
  query.populate
    .mockReturnValueOnce(query)
    .mockResolvedValueOnce(bookings);

  Booking.find.mockReturnValue(query);
};

describe("GET /api/bookings - reservas por usuario y barbero", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("debe rechazar la consulta sin token", async () => {
    const response = await request(app).get("/api/bookings");

    expect(response.status).toBe(401);
  });

  test("debe rechazar usuarios con roles no autorizados", async () => {
    mockUserRole("ADMIN", clientId);

    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${createToken("ADMIN", clientId)}`);

    expect(response.status).toBe(403);
    expect(Booking.find).not.toHaveBeenCalled();
  });

  test("debe devolver las reservas del cliente autenticado", async () => {
    const bookings = [
      {
        _id: "booking-1",
        client: clientId,
        status: "PENDING",
        date: "2026-11-10",
        startTime: "10:00",
        endTime: "10:30",
      },
      {
        _id: "booking-2",
        client: clientId,
        status: "CONFIRMED",
        date: "2026-11-12",
        startTime: "11:00",
        endTime: "11:30",
      },
    ];

    mockUserRole("USER", clientId);
    mockBookingFind(bookings);

    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.total).toBe(2);
    expect(response.body.bookings).toHaveLength(2);

    expect(Booking.find).toHaveBeenCalledWith({
      client: clientId,
    });

    expect(Barber.findOne).not.toHaveBeenCalled();
  });

  test("debe devolver las reservas asociadas al perfil del barbero autenticado", async () => {
    const bookings = [
      {
        _id: "booking-3",
        barber: barberProfileId,
        status: "PENDING",
        date: "2026-11-15",
        startTime: "09:00",
        endTime: "09:30",
      },
    ];

    mockUserRole("BARBER", barberUserId);

    Barber.findOne.mockResolvedValue({
      _id: barberProfileId,
      user: barberUserId,
    });

    mockBookingFind(bookings);

    const response = await request(app)
      .get("/api/bookings")
      .set(
        "Authorization",
        `Bearer ${createToken("BARBER", barberUserId)}`,
      );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.total).toBe(1);
    expect(response.body.bookings).toHaveLength(1);

    expect(Barber.findOne).toHaveBeenCalledWith({
      user: barberUserId,
    });

    expect(Booking.find).toHaveBeenCalledWith({
      barber: barberProfileId,
    });
  });

  test("debe devolver una lista vacía si el cliente no tiene reservas", async () => {
    mockUserRole("USER", clientId);
    mockBookingFind([]);

    const response = await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
    expect(response.body.bookings).toEqual([]);
  });

  test("debe devolver 404 si el usuario BARBER no tiene perfil de barbero", async () => {
    mockUserRole("BARBER", barberUserId);
    Barber.findOne.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/bookings")
      .set(
        "Authorization",
        `Bearer ${createToken("BARBER", barberUserId)}`,
      );

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(Booking.find).not.toHaveBeenCalled();
  });

  test("el cliente solo debe consultar por su propio ID", async () => {
    mockUserRole("USER", clientId);
    mockBookingFind([]);

    await request(app)
      .get("/api/bookings")
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(Booking.find).toHaveBeenCalledWith({
      client: clientId,
    });

    expect(Booking.find).not.toHaveBeenCalledWith({
      client: otherClientId,
    });
  });
});
