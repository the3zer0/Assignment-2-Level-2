import {
  deleteEventTransaction, insertEvent, selectEventById,
  selectEventOnly, selectEvents, updateEventTransaction,
} from "./event.repository";
import { AppError } from "../../utils/AppError";
import { parseBody, parseId, updateEventSchema } from "../../utils/validation";

export async function createEvent(input: unknown, organizerId: number) {
  const body = input as {
    title: string; description: string; category: string; date: string;
    location: string; total_seats: number; price: number;
  };
  return insertEvent({
    title: body.title.trim(),
    description: body.description.trim(),
    category: body.category.trim(),
    date: body.date,
    location: body.location.trim(),
    total_seats: body.total_seats,
    price: body.price,
    organizer_id: organizerId,
  });
}

export async function getEvents(search: unknown) {
  const searchText = typeof search === "string" ? search : undefined;
  return selectEvents(searchText);
}

export async function getEvent(idText: string) {
  const id = parseId(idText);
  const event = await selectEventById(id);
  if (!event) throw new AppError(404, "Event not found");
  return event;
}

export async function patchEvent(idText: string, input: unknown, user: { id: number; role: string }) {
  const id = parseId(idText);
  const event = await selectEventOnly(id);
  if (!event) throw new AppError(404, "Event not found");
  if (user.role !== "organizer" || event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden");
  }

  const body = parseBody(updateEventSchema, input);
  const values = Object.entries(body).map(([column, value]) => ({
    column,
    value: typeof value === "string" ? value.trim() : value,
  }));
  const result = await updateEventTransaction(id, values);
  if (result.kind === "not_found") throw new AppError(404, "Event not found");
  if (result.kind === "seats_too_low") {
    throw new AppError(400, "total_seats cannot be lower than tickets already sold");
  }
  return result.event;
}

export async function removeEvent(idText: string, user: { id: number; role: string }) {
  const id = parseId(idText);
  const event = await selectEventOnly(id);
  if (!event) throw new AppError(404, "Event not found");
  if (user.role !== "organizer" || event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden");
  }

  const result = await deleteEventTransaction(id);
  if (result === "not_found") throw new AppError(404, "Event not found");
  if (result === "has_confirmed_bookings") {
    throw new AppError(400, "Event has confirmed bookings and cannot be deleted");
  }
}
