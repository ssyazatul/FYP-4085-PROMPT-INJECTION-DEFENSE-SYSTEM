// app/(auth)/signup/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { sanitizeInput } from "@/lib/sanitize";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Client-side validation
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // Security Measure #2: Sanitize inputs
      const cleanName = sanitizeInput(fullName);
      const cleanEmail = sanitizeInput(email).toLowerCase();

      const supabase = createClient();
      const { error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      // Supabase auto-creates profile via trigger (handle_new_user)
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='text-center space-y-2'>
        <div className='inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 mb-2'>
          <svg
            className='w-6 h-6 text-emerald-400'
            fill='none'
            viewBox='0 0 24 24'
            strokeWidth={1.5}
            stroke='currentColor'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              d='M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM4 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 10.374 21c-2.331 0-4.512-.645-6.374-1.766Z'
            />
          </svg>
        </div>
        <h1 className='text-2xl font-bold text-zinc-100'>Create account</h1>
        <p className='text-zinc-400 text-sm'>
          Get started with your secure invoice system
        </p>
      </div>

      {/* Form */}
      <div className='bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4'>
        {error && (
          <div className='bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-red-400 text-sm'>
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className='space-y-4'>
          <div className='space-y-2'>
            <label
              htmlFor='fullName'
              className='block text-sm font-medium text-zinc-300'
            >
              Full Name
            </label>
            <input
              id='fullName'
              type='text'
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
              placeholder='Jane Doe'
            />
          </div>

          <div className='space-y-2'>
            <label
              htmlFor='email'
              className='block text-sm font-medium text-zinc-300'
            >
              Email
            </label>
            <input
              id='email'
              type='email'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete='email'
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
              placeholder='you@example.com'
            />
          </div>

          <div className='space-y-2'>
            <label
              htmlFor='password'
              className='block text-sm font-medium text-zinc-300'
            >
              Password
            </label>
            <input
              id='password'
              type='password'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete='new-password'
              minLength={8}
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
              placeholder='••••••••'
            />
          </div>

          <div className='space-y-2'>
            <label
              htmlFor='confirmPassword'
              className='block text-sm font-medium text-zinc-300'
            >
              Confirm Password
            </label>
            <input
              id='confirmPassword'
              type='password'
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete='new-password'
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
              placeholder='••••••••'
            />
          </div>

          <button
            type='submit'
            disabled={loading}
            className='w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-sm font-semibold text-white transition-colors'
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>
      </div>

      <p className='text-center text-sm text-zinc-500'>
        Already have an account?{" "}
        <Link
          href='/login'
          className='text-emerald-400 hover:text-emerald-300 transition-colors'
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
