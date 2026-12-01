"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button, TextField, Alert } from "@/components/ui";

/**
 * Login page - skeleton form for Firebase authentication.
 * Client-side validation on email and password.
 * Backend team will integrate Firebase Auth and /api/v1/me endpoint.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  /**
   * Client-side validation.
   * Never pass unvalidated input to backend.
   */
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
      // TODO: Backend team - replace with actual Firebase Auth:
      // import { signInWithEmailAndPassword } from "firebase/auth";
      // import { getFirebaseAuth } from "@/lib/firebase";
      //
      // const userCredential = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      // const idToken = await userCredential.user.getIdToken();
      // 
      // Then call: GET /api/v1/me with Authorization: Bearer {idToken}
      // to get user role and complete authentication.
      
      console.log("Login attempt:", { email });
      
      // Mock: immediately redirect (backend team fills this in)
      router.push("/console");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Sign-in failed. Check your email and password.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-zinc-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-800 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
      </div>

      {/* Content */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-6">
          {/* Header */}
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <Image
                src="/logo.png"
                alt="FlowForge"
                width={64}
                height={64}
                className="h-16 w-16 object-contain"
                priority
              />
            </div>
            <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">FlowForge</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Warehouse Execution Control Tower</p>
          </div>

          {/* Form Card */}
          <form 
            onSubmit={handleSubmit} 
            className="space-y-4 rounded-xl border border-blue-100 dark:border-blue-900 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm p-6 shadow-lg"
          >
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Sign in</h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Enter your credentials to continue</p>
            </div>

            {/* Error alerts */}
            {submitError && <Alert variant="error" title="Login Failed">{submitError}</Alert>}

            {/* Email field */}
            <TextField
              id="email"
              label="Email Address"
              type="email"
              placeholder="supervisor@warehouse.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              disabled={isLoading}
              required
            />

            {/* Password field */}
            <TextField
              id="password"
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              disabled={isLoading}
              required
            />

            {/* Submit button */}
            <Button
              type="submit"
              fullWidth
              isLoading={isLoading}
              disabled={isLoading || !email || !password}
            >
              Sign In
            </Button>

            {/* Info text */}
            <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
              Credentials will be verified by Firebase and backend /api/v1/me endpoint
            </p>
          </form>

          {/* Backend Integration Info */}
          <div className="space-y-2 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/80 dark:bg-blue-950/40 backdrop-blur-sm p-4">
            <h3 className="font-medium text-sm text-blue-900 dark:text-blue-100">Backend Integration Needed</h3>
            <ul className="space-y-1 text-xs text-blue-800 dark:text-blue-200">
              <li>□ Firebase Auth: signInWithEmailAndPassword()</li>
              <li>□ Get ID token from user.getIdToken()</li>
              <li>□ Call GET /api/v1/me with Bearer token</li>
              <li>□ Store user role (admin/worker) in auth context</li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
