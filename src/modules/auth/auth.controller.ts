import { Request, Response } from "express";
import { login, signup } from "./auth.service";

export async function signupController(req: Request, res: Response): Promise<void> {
  const data = await signup(req.body);
  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data,
  });
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const data = await login(req.body);
  res.status(200).json({
    success: true,
    message: "Login successful",
    data,
  });
}
