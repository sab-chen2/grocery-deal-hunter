import { registerSchema } from "../validation/register.ts";
import { loginSchema } from "../validation/login.ts";

export type AuthState = {
  error?: string;
  message?: string;
};

export function readCredentials(
  formData: FormData,
  signup = false
) {
  const schema = signup ? registerSchema : loginSchema;

  const result = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!result.success) {
    const emailError = result.error.issues.some(
      (issue) => issue.path[0] === "email"
    );

    if (emailError) {
      return {
        error: "Enter a valid email address.",
      } as const;
    }

    return {
      error: signup
        ? "Use a password between 12 and 128 characters."
        : "Enter your password (up to 128 characters).",
    } as const;
  }

  if (
    signup &&
    formData.get("confirmPassword") !== result.data.password
  ) {
    return {
      error: "Your passwords do not match.",
    } as const;
  }

  return result.data;
}
