import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

import { usePageMeta } from "../../hooks/usePageMeta";
import { forgotPassword } from "../../services/auth.service";
import { Logo } from "../../components/Logo";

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
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#f8fafc_36%,#eff6ff_68%,#f8fafc_100%)] px-4 py-8">
      <div className="w-full max-w-lg">
        <div className="rounded-[32px] border border-white/80 bg-white/90 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
          <div className="mb-6">
            <Logo />
          </div>

          <h1 className="text-3xl font-black text-slate-950">Forgot password</h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            Enter your account email and BorrowBox will try to send a reset link. If email
            delivery is unavailable, the request is still recorded so support can help you.
          </p>

          {submitted ? (
            <div className="mt-6">
              <p className="rounded-2xl bg-emerald-50 p-4 text-sm leading-7 text-emerald-800">
                If that email exists, a reset link was sent. If you do not receive it shortly,
                contact BorrowBox support from the same email address.
              </p>
              <Link
                to="/login"
                className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
              >
                Back to sign in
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
                  className={`mt-1 block w-full rounded-2xl border px-4 py-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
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
                className="flex w-full items-center justify-center rounded-2xl bg-primary px-4 py-3 font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Sending...
                  </span>
                ) : (
                  "Send reset help"
                )}
              </button>
            </form>
          )}

          <Link
            to="/login"
            className="mt-6 block text-center text-sm text-slate-600 hover:text-primary"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
