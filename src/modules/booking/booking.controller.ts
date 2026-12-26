/// <reference path="../../types/express.d.ts" />
import { Request, Response } from "express";
import { bookTickets, cancelBooking, getBookings } from "./booking.service";

export async function bookTicketsController(req: Request, res: Response): Promise<void> {
  const data = await bookTickets(req.body, req.user!.id);
  res.status(201).json({
    success: true,
    message: "Tickets booked successfully",
    data,
  });
}

export async function getBookingsController(req: Request, res: Response): Promise<void> {
  const data = await getBookings(req.user!.id);
  res.status(200).json({
    success: true,
    message: "Bookings retrieved successfully",
    data,
  });
}

export async function cancelBookingController(req: Request, res: Response): Promise<void> {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const data = await cancelBooking(id, req.user!.id);
  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data,
  });
}
