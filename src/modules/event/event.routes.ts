import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/auth.middleware";
import {
  createEventSchema, idParamsSchema, validateBody, validateParams,
} from "../../utils/validation";
import {
  createEventController, deleteEventController, getEventController,
  getEventsController, patchEventController,
} from "./event.controller";

const router = Router();

router.post("/", authenticate, requireRole("organizer"), validateBody(createEventSchema), createEventController);
router.get("/", getEventsController);
router.get("/:id", validateParams(idParamsSchema), getEventController);
router.patch("/:id", authenticate, validateParams(idParamsSchema), patchEventController);
router.delete("/:id", authenticate, validateParams(idParamsSchema), deleteEventController);

export default router;
