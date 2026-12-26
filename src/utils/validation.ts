import { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { AppError } from "./AppError";

const requiredString = z.string({ error: "Required" }).trim().min(1, "Must not be empty");
const eventDate = z.string({ error: "Required" }).datetime({
  offset: true,
  error: "Must be a valid ISO date string",
});
const totalSeats = z.number({ error: "Required" }).int("Must be an integer")
  .min(1, "Must be greater than 0")
  .max(2147483647, "Must be within PostgreSQL int4 range");
const eventPrice = z.number({ error: "Required" }).finite("Must be a valid number")
  .min(0, "Must be at least 0");

export const signupSchema = z.object({
  name: requiredString.max(255, "Must be at most 255 characters"),
  email: z.string({ error: "Required" }).trim()
    .max(255, "Must be at most 255 characters")
    .email("Must be a valid email address"),
  password: z.string({ error: "Required" }).min(6, "Must be at least 6 characters"),
  role: z.enum(["attendee", "organizer"]).default("attendee"),
});

export const loginSchema = z.object({
  email: z.string({ error: "Required" }).trim().email("Must be a valid email address"),
  password: z.string({ error: "Required" }).min(1, "Required"),
});

const eventFields = {
  title: requiredString.max(255, "Must be at most 255 characters"),
  description: requiredString,
  category: requiredString.max(100, "Must be at most 100 characters"),
  date: eventDate,
  location: requiredString.max(255, "Must be at most 255 characters"),
  total_seats: totalSeats,
  price: eventPrice,
};

export const createEventSchema = z.object(eventFields);

export const updateEventSchema = z.object({
  title: eventFields.title.optional(),
  description: requiredString.optional(),
  category: eventFields.category.optional(),
  date: eventDate.optional(),
  location: eventFields.location.optional(),
  total_seats: totalSeats.optional(),
  price: eventPrice.optional(),
}).refine((body) => Object.keys(body).length > 0, {
  message: "At least one updatable field is required",
});

export const createBookingSchema = z.object({
  event_id: z.number({ error: "Required" }).int("Must be an integer")
    .min(1, "Must be a positive integer")
    .max(2147483647, "Must be within PostgreSQL int4 range"),
  tickets_booked: z.number({ error: "Required" }).int("Must be an integer")
    .min(1, "Must be at least 1")
    .max(2147483647, "Must be within PostgreSQL int4 range"),
});

export const idParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, "Invalid id").refine((value) => Number(value) > 0, "Invalid id")
    .refine((value) => Number(value) <= 2147483647, "Invalid id"),
});

function validationErrors(error: z.ZodError): Array<{ field: string; message: string }> {
  return error.issues.flatMap((issue) => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({ field: key, message: "Unrecognized field" }));
    }
    return [{
      field: issue.path.length > 0 ? issue.path.join(".") : "body",
      message: issue.message,
    }];
  });
}

export function parseBody<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const body = typeof input === "object" && input !== null && !Array.isArray(input) ? input : {};
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(400, "Validation Error", validationErrors(result.error));
  }
  return result.data;
}

function validate<T extends z.ZodType>(schema: T, source: "body" | "params"): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (source === "body") {
      req.body = parseBody(schema, req.body);
      next();
      return;
    }

    const result = schema.safeParse(req.params);
    if (!result.success) {
      if (source === "params") {
        throw new AppError(400, "Invalid id", [{ field: "id", message: "Invalid id" }]);
      }
      throw new AppError(400, "Validation Error", validationErrors(result.error));
    }
    next();
  };
}

export const validateBody = <T extends z.ZodType>(schema: T): RequestHandler =>
  validate(schema, "body");
export const validateParams = <T extends z.ZodType>(schema: T): RequestHandler =>
  validate(schema, "params");

export function parseId(value: string): number {
  if (!/^\d+$/.test(value) || Number(value) <= 0 || Number(value) > 2147483647) {
    throw new AppError(400, "Invalid id", [{ field: "id", message: "Invalid id" }]);
  }
  return Number(value);
}
