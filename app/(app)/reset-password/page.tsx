"use client";
import { Alert } from "@/components/AuthShell";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    const { error } = await createClient().auth.updateUser({ password });
    if (error) return setError(error.message);
    router.replace("/timer");
  }

  return (
    <div className="card mx-auto max-w-sm">
      <h1 className="text-xl font-semibold">Set a new password</h1>
      <form onSubmit={submit} className="mt-4 space-y-3">
        {error && <Alert kind="error">{error}</Alert>}
        <input className="input" type="password" placeholder="New password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary w-full">Update password</button>
      </form>
    </div>
  );
}
