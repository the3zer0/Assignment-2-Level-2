import { pool } from "../../config/db";

export interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: "attendee" | "organizer";
  created_at: Date;
  updated_at: Date;
}

export async function createUser(
  name: string,
  email: string,
  password: string,
  role: "attendee" | "organizer"
): Promise<UserRow> {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, password, role, created_at, updated_at`,
    [name, email, password, role]
  );
  return result.rows[0] as UserRow;
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const result = await pool.query(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users WHERE email = $1`,
    [email]
  );
  return (result.rows[0] as UserRow) || null;
}
