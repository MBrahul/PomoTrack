"use client";
import { AuthShell, Alert } from "@/components/AuthShell";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    setMsg(error ? { kind: "error", text: error.message } : { kind: "ok", text: "If that email has an account, a reset link is on its way." });
  }

  return (
    <AuthShell title="Reset password" subtitle="We'll email you a reset link." showGoogle={false}>
      <form onSubmit={submit} className="space-y-3">
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <input className="input" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-primary w-full" disabled={loading}>Send reset link</button>
      </form>
      <Link href="/login" className="block text-center text-sm text-muted hover:text-fg">Back to login</Link>
    </AuthShell>
  );
}
