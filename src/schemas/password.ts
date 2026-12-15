import { z } from "zod";

export const passwordSchema = z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(30, "Password must be at most 30 characters")
    .regex(/^[\x21-\x7E]+$/, "Password may only contain standard keyboard characters (excluding spaces)");

export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, "Enter your current password"),
        newPassword: passwordSchema,
    })
    .refine((v) => v.newPassword !== v.currentPassword, {
        message: "New password must be different from your current password",
        path: ["newPassword"],
    });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;