import { Router } from "express";
import {
  changeAppointmentStatus,
  createNote,
  getAppointment,
  getAppointments,
  getNotes,
  requestAppointment,
} from "../controllers/appointment.controller.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

router.post(
  "/",
  authenticate,
  requireRole("PATIENT"),
  asyncHandler(requestAppointment),
);
router.get("/", authenticate, asyncHandler(getAppointments));
router.get("/:id", authenticate, asyncHandler(getAppointment));
router.patch(
  "/:id/status",
  authenticate,
  asyncHandler(changeAppointmentStatus),
);
router.post(
  "/:id/notes",
  authenticate,
  requireRole("DOCTOR"),
  asyncHandler(createNote),
);
router.get("/:id/notes", authenticate, asyncHandler(getNotes));

export default router;
