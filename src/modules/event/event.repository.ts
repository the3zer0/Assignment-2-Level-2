import { pool } from "../../config/db";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export async function insertEvent(input: {
  title: string; description: string; category: string; date: string;
  location: string; total_seats: number; price: number; organizer_id: number;
}): Promise<EventRow> {
  const result = await pool.query(
    `INSERT INTO events
      (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [input.title, input.description, input.category, input.date, input.location,
      input.total_seats, input.price, input.organizer_id]
  );
  return result.rows[0] as EventRow;
}

export async function selectEvents(search?: string): Promise<EventRow[]> {
  const result = search
    ? await pool.query(
        `SELECT * FROM events
         WHERE title ILIKE $1 OR description ILIKE $1
         ORDER BY created_at DESC`,
        [`%${search.replace(/[\\%_]/g, "\\$&")}%`]
      )
    : await pool.query(`SELECT * FROM events ORDER BY created_at DESC`);
  return result.rows as EventRow[];
}

export async function selectEventById(id: number): Promise<(EventRow & {
  organizer: { id: number; name: string; email: string };
}) | null> {
  const result = await pool.query(
    `SELECT e.*, u.id AS organizer_id, u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  if (!result.rows[0]) return null;
  const row = result.rows[0] as EventRow & {
    organizer_name: string;
    organizer_email: string;
  };
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function selectEventOnly(id: number): Promise<EventRow | null> {
  const result = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  return (result.rows[0] as EventRow) || null;
}

export async function updateEventTransaction(
  id: number,
  values: Array<{ column: string; value: unknown }>
): Promise<
  | { kind: "updated"; event: EventRow }
  | { kind: "not_found" }
  | { kind: "seats_too_low" }
> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lockedEvent = await client.query(
      `SELECT id FROM events WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!lockedEvent.rows[0]) {
      await client.query("ROLLBACK");
      return { kind: "not_found" };
    }

    const seats = values.find((item) => item.column === "total_seats");
    if (seats) {
      const soldResult = await client.query(
        `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
         FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
        [id]
      );
      const sold = Number(soldResult.rows[0].sold);
      const totalSeats = seats.value as number;
      if (totalSeats < sold) {
        await client.query("ROLLBACK");
        return { kind: "seats_too_low" };
      }
      values.push({ column: "available_seats", value: totalSeats - sold });
    }

    const setParts = values.map((item, index) => `${item.column} = $${index + 1}`);
    setParts.push("updated_at = NOW()");
    const parameters = values.map((item) => item.value);
    parameters.push(id);
    const result = await client.query(
      `UPDATE events SET ${setParts.join(", ")} WHERE id = $${parameters.length} RETURNING *`,
      parameters
    );
    await client.query("COMMIT");
    return { kind: "updated", event: result.rows[0] as EventRow };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteEventTransaction(
  id: number
): Promise<"deleted" | "not_found" | "has_confirmed_bookings"> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Booking also locks the event row, so no booking can be added between the check and the delete.
    const lockedEvent = await client.query(
      `SELECT id FROM events WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!lockedEvent.rows[0]) {
      await client.query("ROLLBACK");
      return "not_found";
    }

    const confirmed = await client.query(
      `SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
      [id]
    );
    if (confirmed.rows[0]) {
      await client.query("ROLLBACK");
      return "has_confirmed_bookings";
    }

    await client.query(`DELETE FROM events WHERE id = $1`, [id]);
    await client.query("COMMIT");
    return "deleted";
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
