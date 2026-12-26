import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { createUser, findUserByEmail } from "./auth.repository";

export async function signup(input: unknown) {
  const body = input as {
    name: string;
    email: string;
    password: string;
    role: "attendee" | "organizer";
  };
  const name = body.name.trim();
  const email = body.email.trim().toLowerCase();
  const password = body.password;
  const role = body.role;

  const existing = await findUserByEmail(email);
  if (existing) throw new AppError(409, "Email already registered");

  const hashedPassword = await bcrypt.hash(password, 10);
  try {
    const user = await createUser(name, email, hashedPassword, role);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  } catch (error: unknown) {
    if (typeof error === "object" && error !== null && "code" in error &&
      (error as { code: string }).code === "23505") {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
}

export async function login(input: unknown) {
  const body = input as { email: string; password: string };
  const email = body.email.trim().toLowerCase();
  const password = body.password;

  const user = await findUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"] }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}
