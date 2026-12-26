import { ErrorRequestHandler } from "express";
import { AppError } from "../utils/AppError";

export const errorMiddleware: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    const body: Record<string, unknown> = {
      success: false,
      message: error.message,
    };
    if (error.errors) body.errors = error.errors;
    res.status(error.statusCode).json(body);
    return;
  }

  if (error instanceof SyntaxError) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: [{ field: "body", message: "Invalid JSON" }],
    });
    return;
  }

  if (typeof error === "object" && error !== null && "code" in error &&
    typeof (error as { code?: unknown }).code === "string" &&
    (error as { code: string }).code.startsWith("22")) {
    const outOfRange = (error as { code: string }).code === "22003";
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: [{
        field: "value",
        message: outOfRange ? "Value is out of range" : "Invalid value",
      }],
    });
    return;
  }

  if (typeof error === "object" && error !== null && "status" in error &&
    typeof (error as { status?: unknown }).status === "number" &&
    (error as { status: number }).status >= 400 &&
    (error as { status: number }).status < 500) {
    const status = (error as { status: number }).status;
    res.status(status).json({
      success: false,
      message: status === 413 ? "Request body too large" : "Invalid request",
      ...(status === 400 ? {
        errors: [{ field: "body", message: "Invalid request" }],
      } : {}),
    });
    return;
  }

  console.error(error);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
