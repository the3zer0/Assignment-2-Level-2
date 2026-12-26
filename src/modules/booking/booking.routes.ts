import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { createBookingSchema, idParamsSchema, validateBody, validateParams } from "../../utils/validation";
import {
  bookTicketsController, cancelBookingController, getBookingsController,
} from "./booking.controller";

const router = Router();

router.post("/", authenticate, validateBody(createBookingSchema), bookTicketsController);
router.get("/", authenticate, getBookingsController);
router.patch("/:id/cancel", authenticate, validateParams(idParamsSchema), cancelBookingController);

export default router;
