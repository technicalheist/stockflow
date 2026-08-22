import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, Input } from "@stockflow/ui";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api";
import { useState } from "react";

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
    businessName: z.string().trim().min(1, "Business name is required")
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", businessName: "" }
  });

  async function onSubmit(values: RegisterForm) {
    setError(null);
    try {
      await registerFn({
        name: values.name,
        email: values.email,
        password: values.password,
        businessName: values.businessName
      });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to create account");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">
            SF
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900">StockFlow</span>
        </div>
        <Card>
          <h1 className="text-lg font-semibold text-slate-900">Create your account</h1>
          <p className="mt-1 text-sm text-slate-500">Set up your business workspace in under a minute.</p>
          <form className="mt-5 flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}
            <Input label="Your name" placeholder="Aarav Sharma" error={errors.name?.message} {...register("name")} />
            <Input label="Business name" placeholder="Sharma Traders" error={errors.businessName?.message} {...register("businessName")} />
            <Input label="Email" type="email" placeholder="you@company.com" error={errors.email?.message} {...register("email")} />
            <Input
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              hint="Min 8 characters"
              error={errors.password?.message}
              {...register("password")}
            />
            <Input
              label="Confirm password"
              type="password"
              placeholder="Repeat your password"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />
            <Button type="submit" loading={isSubmitting} className="mt-1 w-full">
              Create account
            </Button>
          </form>
        </Card>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}