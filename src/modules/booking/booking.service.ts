import { AppError } from "../../utils/AppError";
import { parseId } from "../../utils/validation";
import {
  cancelBookingTransaction,
  createBookingTransaction,
  selectUserBookings,
} from "./booking.repository";

export async function bookTickets(input: unknown, attendeeId: number) {
  const body = input as { event_id: number; tickets_booked: number };

  const result = await createBookingTransaction(
    body.event_id,
    attendeeId,
    body.tickets_booked
  );
  if (result.kind === "not_found") throw new AppError(404, "Event not found");
  if (result.kind === "own_event") {
    throw new AppError(403, "Organizers cannot book their own events");
  }
  if (result.kind === "event_passed") {
    throw new AppError(400, "Event has already passed");
  }
  if (result.kind === "insufficient") {
    throw new AppError(400, "Insufficient available seats for this event");
  }
  return result.booking;
}

export async function getBookings(attendeeId: number) {
  return selectUserBookings(attendeeId);
}

export async function cancelBooking(idText: string, attendeeId: number) {
  const id = parseId(idText);
  const result = await cancelBookingTransaction(id, attendeeId);
  if (result.kind === "not_found") throw new AppError(404, "Booking not found");
  if (result.kind === "forbidden") throw new AppError(403, "Booking belongs to another user");
  if (result.kind === "already_cancelled") throw new AppError(409, "Booking is already cancelled");
  if (result.kind === "event_passed") {
    throw new AppError(400, "Booking cannot be cancelled after the event has started");
  }
  return result.booking;
}
