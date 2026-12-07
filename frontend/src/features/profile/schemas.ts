import { z } from "zod";

export const profileSchema = z.object({
  first_name: z.string().trim().max(150, "At most 150 characters"),
  last_name: z.string().trim().max(150, "At most 150 characters"),
  bio: z.string().trim().max(500, "At most 500 characters"),
  birth_date: z
    .string()
    .refine(
      (value) => !value || new Date(value) <= new Date(),
      "Date can't be in the future",
    ),
});

export const passwordSchema = z
  .object({
    password: z.string().min(8, "At least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });

export type ProfileValues = z.infer<typeof profileSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
