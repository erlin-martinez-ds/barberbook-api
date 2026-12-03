const express = require("express");
const authMiddleware = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");

const {
  createBooking,
  listMyBookings,
  getBookingById,
  confirmBooking,
  rejectBooking,
  cancelBooking,
} = require("../controllers/booking.controller");

const router = express.Router();

router.post("/", authMiddleware, authorizeRoles("USER"), createBooking);
router.get(
  "/",
  authMiddleware,
  authorizeRoles("USER", "BARBER"),
  listMyBookings,
);

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles("USER", "BARBER"),
  getBookingById,
);

router.patch(
  "/:id/confirm",
  authMiddleware,
  authorizeRoles("BARBER"),
  confirmBooking,
);

router.patch(
  "/:id/reject",
  authMiddleware,
  authorizeRoles("BARBER"),
  rejectBooking,
);

router.patch(
  "/:id/cancel",
  authMiddleware,
  authorizeRoles("USER"),
  cancelBooking,
);

module.exports = router;
