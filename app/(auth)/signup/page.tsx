"use client";
import { AuthShell, Alert } from "@/components/AuthShell";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setLoading(true);
    setError("");
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/timer`,
      },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) {
      router.replace("/timer");
      router.refresh();
    } else setSent(true);
  }

  if (sent)
    return (
      <AuthShell title="Check your email" showGoogle={false}>
        <Alert kind="ok">We sent a confirmation link to {email}. Open it to activate your account.</Alert>
        <Link href="/login" className="btn-ghost w-full">Back to login</Link>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="Start tracking your focus.">
      <form onSubmit={submit} className="space-y-3">
        {error && <Alert kind="error">{error}</Alert>}
        <input className="input" placeholder="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Password (min 8 chars)" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary w-full" disabled={loading}>{loading ? "Creating…" : "Sign up"}</button>
      </form>
      <p className="text-center text-sm text-muted">
        Have an account? <Link href="/login" className="text-accent">Log in</Link>
      </p>
    </AuthShell>
  );
}
