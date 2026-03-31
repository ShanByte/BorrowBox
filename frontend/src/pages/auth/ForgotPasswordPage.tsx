import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { forgotPassword } from "../../services/auth.service";

const forgotSchema = z.object({
  email: z.string().email("Invalid email address")
});

type ForgotForm = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  usePageMeta({
    title: "Forgot password",
    description: "Request a secure BorrowBox password reset link.",
    noIndex: true,
    path: "/forgot-password"
  });

  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const {
    register: registerField,
    handleSubmit,
    formState: { errors }
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema)
  });

  const onSubmit = async (data: ForgotForm) => {
    setIsLoading(true);
    try {
      await forgotPassword(data.email);
      setSubmitted(true);
      toast.success("If that email exists, a reset link was sent.");
    } catch {
      setSubmitted(true);
      toast.success("If that email exists, a reset link was sent.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-lg font-bold text-white">
              BB
            </div>
            <span className="text-xl font-bold text-gray-900">BorrowBox</span>
          </div>

          <h1 className="text-2xl font-bold text-gray-900">Forgot password</h1>
          <p className="mt-2 text-gray-600">
            Enter your email and we&apos;ll send you a link to reset your password.
          </p>

          {submitted ? (
            <div className="mt-6">
              <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
                If that email exists, a reset link was sent. Check your inbox.
              </p>
              <Link
                to="/login"
                className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
              >
                Back to login
              </Link>
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className={`mt-1 block w-full rounded-lg border px-4 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                    errors.email ? "border-red-500" : "border-gray-300"
                  }`}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  {...registerField("email")}
                />
                {errors.email && (
                  <p id="email-error" className="mt-1 text-sm text-red-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Sending...
                  </span>
                ) : (
                  "Send reset link"
                )}
              </button>
            </form>
          )}

          <Link
            to="/login"
            className="mt-6 block text-center text-sm text-gray-600 hover:text-primary"
          >
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
