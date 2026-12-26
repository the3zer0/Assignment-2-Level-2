import { pool } from "../../config/db";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

export interface BookingWithEvent {
  id: number;
  event: { id: number; title: string; date: Date; location: string };
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
}

export async function createBookingTransaction(
  eventId: number,
  attendeeId: number,
  tickets: number
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [eventId]
    );
    if (!eventResult.rows[0]) {
      await client.query("ROLLBACK");
      return { kind: "not_found" as const };
    }
    const event = eventResult.rows[0] as {
      organizer_id: number; date: Date; available_seats: number; price: string;
    };
    if (event.organizer_id === attendeeId) {
      await client.query("ROLLBACK");
      return { kind: "own_event" as const };
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return { kind: "event_passed" as const };
    }
    if (event.available_seats < tickets) {
      await client.query("ROLLBACK");
      return { kind: "insufficient" as const };
    }
    const totalPrice = Number(event.price) * tickets;
    await client.query(
      `UPDATE events SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2`,
      [tickets, eventId]
    );
    const bookingResult = await client.query(
      `INSERT INTO bookings
        (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING *`,
      [eventId, attendeeId, tickets, totalPrice.toFixed(2)]
    );
    await client.query("COMMIT");
    return { kind: "created" as const, booking: bookingResult.rows[0] as BookingRow };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function selectUserBookings(attendeeId: number): Promise<BookingWithEvent[]> {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title, e.date AS event_date,
            e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [attendeeId]
  );
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
}

export async function cancelBookingTransaction(bookingId: number, attendeeId: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `SELECT b.*, e.date AS event_date, e.total_seats, e.available_seats
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bookingId]
    );
    if (!bookingResult.rows[0]) {
      await client.query("ROLLBACK");
      return { kind: "not_found" as const };
    }
    const booking = bookingResult.rows[0] as BookingRow & {
      event_date: Date; total_seats: number; available_seats: number;
    };
    if (booking.attendee_id !== attendeeId) {
      await client.query("ROLLBACK");
      return { kind: "forbidden" as const };
    }
    if (booking.status === "cancelled") {
      await client.query("ROLLBACK");
      return { kind: "already_cancelled" as const };
    }
    if (new Date(booking.event_date).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return { kind: "event_passed" as const };
    }

    await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
      [bookingId]
    );
    await client.query(
      `UPDATE events
       SET available_seats = LEAST(total_seats, available_seats + $1),
           updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );
    const result = await client.query(
      `SELECT * FROM bookings WHERE id = $1`,
      [bookingId]
    );
    await client.query("COMMIT");
    return { kind: "cancelled" as const, booking: result.rows[0] as BookingRow };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
