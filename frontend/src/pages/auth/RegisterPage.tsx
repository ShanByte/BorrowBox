import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

import { register as registerUser } from "../../services/auth.service";

const registerSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address"),
    phone: z.string().min(10, "Phone must be at least 10 digits"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
    role: z.enum(["OWNER", "RENTER"])
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [registered, setRegistered] = useState(false);

  const {
    register: registerField,
    handleSubmit,
    formState: { errors }
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "RENTER" }
  });

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    try {
      await registerUser({
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
        roles: [data.role]
      });
      setRegistered(true);
      toast.success("OTP sent to your phone. Please verify to complete registration.");
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  if (registered) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-gray-900">Check your phone</h1>
          <p className="mt-2 text-gray-600">
            We&apos;ve sent a verification code to your phone. Enter it to complete registration.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-block font-medium text-primary hover:underline"
          >
            Back to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-lg font-bold text-white">
            BB
          </div>
          <span className="text-xl font-bold text-gray-900">BorrowBox</span>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">Create account</h1>
          <p className="mt-2 text-gray-600">Sign up to start renting or listing tools</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                Name
              </label>
              <input
                id="name"
                type="text"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.name ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.name}
                {...registerField("name")}
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.email ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.email}
                {...registerField("email")}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                Phone
              </label>
              <input
                id="phone"
                type="tel"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.phone ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.phone}
                {...registerField("phone")}
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-red-600">{errors.phone.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <input
                id="password"
                type="password"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.password ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.password}
                {...registerField("password")}
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.confirmPassword ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.confirmPassword}
                {...registerField("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="role" className="block text-sm font-medium text-gray-700">
                I want to
              </label>
              <select
                id="role"
                className={`mt-1 block w-full rounded-lg border px-4 py-2.5 ${
                  errors.role ? "border-red-500" : "border-gray-300"
                } focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary`}
                aria-invalid={!!errors.role}
                {...registerField("role")}
              >
                <option value="RENTER">Rent tools</option>
                <option value="OWNER">List my tools</option>
              </select>
              {errors.role && (
                <p className="mt-1 text-sm text-red-600">{errors.role.message}</p>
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
                  Creating account...
                </span>
              ) : (
                "Create account"
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
