/// <reference path="../../types/express.d.ts" />
import { Request, Response } from "express";
import { createEvent, getEvent, getEvents, patchEvent, removeEvent } from "./event.service";

export async function createEventController(req: Request, res: Response): Promise<void> {
  const data = await createEvent(req.body, req.user!.id);
  res.status(201).json({ success: true, message: "Event created successfully", data });
}

export async function getEventsController(req: Request, res: Response): Promise<void> {
  const data = await getEvents(req.query.search);
  res.status(200).json({ success: true, message: "Events retrieved successfully", data });
}

export async function getEventController(req: Request, res: Response): Promise<void> {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const data = await getEvent(id);
  res.status(200).json({ success: true, message: "Event retrieved successfully", data });
}

export async function patchEventController(req: Request, res: Response): Promise<void> {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const data = await patchEvent(id, req.body, req.user!);
  res.status(200).json({ success: true, message: "Event updated successfully", data });
}

export async function deleteEventController(req: Request, res: Response): Promise<void> {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  await removeEvent(id, req.user!);
  res.status(200).json({ success: true, message: "Event deleted successfully", data: null });
}
