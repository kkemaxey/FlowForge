"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";

/** Sign-in for supervisors and admins: Firebase email/password, then POST /auth/session. */
export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function validateForm(): boolean {
    const newErrors: typeof errors = {};

    if (!email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    try {
      await login(email.trim(), password);
      router.push("/console");
    } catch (err) {
      // 403 from /auth/session: valid Firebase account, but not allowed to use FlowForge.
      if (err instanceof ApiRequestError && err.status === 403) {
        setSubmitError("This account doesn't have access to FlowForge.");
      } else {
        setSubmitError("Sign-in failed. Check your email and password.");
      }
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-zinc-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-800 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <Image
                src="/logo.png"
                alt="FlowForge"
                width={64}
                height={64}
                className="h-16 w-16 object-contain"
                preload
              />
            </div>
            <h1 className="text-3xl font-bold text-white">FlowForge</h1>
            <p className="text-sm text-zinc-400">Warehouse Execution Control Tower</p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-4 rounded-xl border border-blue-100 dark:border-blue-900 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm p-6 shadow-lg"
          >
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Sign in</h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Enter your credentials to continue</p>
            </div>

            {submitError && <Alert variant="error" title="Login failed">{submitError}</Alert>}

            <TextField
              id="email"
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="supervisor@warehouse.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              disabled={isLoading}
              required
            />

            <TextField
              id="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              disabled={isLoading}
              required
            />

            <Button type="submit" fullWidth isLoading={isLoading} disabled={isLoading || !email || !password}>
              Sign In
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
