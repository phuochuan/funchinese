import { z } from "zod";

export const learnerRegistrationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
  hskLevel: z.enum(["HSK1", "HSK2", "HSK3", "HSK4", "HSK5", "HSK6"]).nullable().optional(),
});

export const learnerLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(72),
});

export function safeLearnerReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/learn") || value.startsWith("//")) {
    return "/learn/dashboard";
  }
  return value;
}
