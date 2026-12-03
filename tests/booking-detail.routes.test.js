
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
const barberUserId = new mongoose.Types.ObjectId().toString();
const barberProfileId = new mongoose.Types.ObjectId().toString();
const bookingId = new mongoose.Types.ObjectId().toString();

const createToken = (role = "USER", userId = clientId) =>
  jwt.sign({ role }, JWT_SECRET, {
    subject: userId,
    expiresIn: "1h",
  });

const mockUserRole = (role, userId) => {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue({
      _id: userId,
      role,
    }),
  });
};

const mockBookingQuery = (result) => ({
  populate: jest.fn().mockReturnThis(),
  then: (resolve, reject) =>
    Promise.resolve(result).then(resolve, reject),
});

describe("GET /api/bookings/:id", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("debe rechazar una petición sin token", async () => {
    const response = await request(app).get(`/api/bookings/${bookingId}`);

    expect(response.status).toBe(401);
  });

  test("debe rechazar un identificador inválido", async () => {
    mockUserRole("USER", clientId);

    const response = await request(app)
      .get("/api/bookings/identificador-invalido")
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(response.status).toBe(400);
    expect(Booking.findOne).not.toHaveBeenCalled();
  });

  test("debe devolver una reserva del cliente autenticado", async () => {
    const booking = {
      _id: bookingId,
      client: clientId,
      barber: barberProfileId,
      status: "PENDING",
    };

    mockUserRole("USER", clientId);
    Booking.findOne.mockReturnValue(mockBookingQuery(booking));

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.booking._id).toBe(bookingId);

    expect(Booking.findOne).toHaveBeenCalledWith({
      _id: bookingId,
      client: clientId,
    });

    expect(Barber.findOne).not.toHaveBeenCalled();
  });

  test("debe devolver 404 si la reserva no pertenece al cliente", async () => {
    mockUserRole("USER", clientId);
    Booking.findOne.mockReturnValue(mockBookingQuery(null));

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${createToken("USER", clientId)}`);

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);

    expect(Booking.findOne).toHaveBeenCalledWith({
      _id: bookingId,
      client: clientId,
    });
  });

  test("debe permitir al barbero consultar una reserva asignada a su perfil", async () => {
    const booking = {
      _id: bookingId,
      client: clientId,
      barber: barberProfileId,
      status: "CONFIRMED",
    };

    mockUserRole("BARBER", barberUserId);

    Barber.findOne.mockResolvedValue({
      _id: barberProfileId,
      user: barberUserId,
    });

    Booking.findOne.mockReturnValue(mockBookingQuery(booking));

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set(
        "Authorization",
        `Bearer ${createToken("BARBER", barberUserId)}`,
      );

    expect(response.status).toBe(200);
    expect(response.body.booking._id).toBe(bookingId);

    expect(Barber.findOne).toHaveBeenCalledWith({
      user: barberUserId,
    });

    expect(Booking.findOne).toHaveBeenCalledWith({
      _id: bookingId,
      barber: barberProfileId,
    });
  });

  test("debe devolver 404 si la reserva no está asignada al barbero", async () => {
    mockUserRole("BARBER", barberUserId);

    Barber.findOne.mockResolvedValue({
      _id: barberProfileId,
      user: barberUserId,
    });

    Booking.findOne.mockReturnValue(mockBookingQuery(null));

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set(
        "Authorization",
        `Bearer ${createToken("BARBER", barberUserId)}`,
      );

    expect(response.status).toBe(404);

    expect(Booking.findOne).toHaveBeenCalledWith({
      _id: bookingId,
      barber: barberProfileId,
    });
  });

  test("debe devolver 404 si el usuario BARBER no tiene perfil", async () => {
    mockUserRole("BARBER", barberUserId);
    Barber.findOne.mockResolvedValue(null);

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set(
        "Authorization",
        `Bearer ${createToken("BARBER", barberUserId)}`,
      );

    expect(response.status).toBe(404);
    expect(Booking.findOne).not.toHaveBeenCalled();
  });
});
