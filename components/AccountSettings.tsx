"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { KeyRound, Mail, Trash2, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/stores/toast";

export function AccountSettings({ email }: { email: string | null }) {
  const sb = createClient();
  const [providers, setProviders] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    sb.auth.getUser().then(({ data }) => setProviders((data.user?.app_metadata?.providers as string[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hasPassword = providers.includes("email");

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    const { error } = await sb.auth.updateUser({ email: newEmail }, { emailRedirectTo: `${window.location.origin}/auth/callback?next=/settings` });
    setBusy(null);
    if (error) return toast({ kind: "error", title: "Couldn't change email", body: error.message });
    toast({ icon: "📬", title: "Check your inbox", body: `Confirm the change from ${newEmail} (and your current address, if asked).` }, 9000);
    setNewEmail("");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast({ kind: "error", title: "Password must be at least 8 characters" });
    if (pw !== pw2) return toast({ kind: "error", title: "Passwords don't match" });
    setBusy("pw");
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(null);
    if (error) return toast({ kind: "error", title: "Couldn't update password", body: error.message });
    toast({ icon: "🔐", title: hasPassword ? "Password updated" : "Password set. You can now also log in with email." });
    setPw(""); setPw2("");
    if (!hasPassword) setProviders((p) => [...p, "email"]);
  }

  async function deleteAccount() {
    setBusy("delete");
    const { error } = await sb.rpc("delete_my_account");
    if (error) { setBusy(null); return toast({ kind: "error", title: "Couldn't delete account", body: error.message }); }
    await sb.auth.signOut();
    localStorage.clear();
    window.location.href = "/login";
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Signed in as <span className="text-fg">{email}</span>
        {providers.length > 0 && <> via {providers.map((p) => (p === "email" ? "email" : p[0].toUpperCase() + p.slice(1))).join(" + ")}</>}
      </p>

      <form onSubmit={changeEmail} className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium"><Mail size={14} /> Change email</label>
        <div className="flex gap-2">
          <input className="input" type="email" required placeholder="new@email.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <button className="btn-ghost shrink-0" disabled={busy === "email"}>Update</button>
        </div>
      </form>

      <form onSubmit={changePassword} className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium"><KeyRound size={14} /> {hasPassword ? "Change password" : "Set a password"}</label>
        {!hasPassword && <p className="text-xs text-muted">You signed in with Google. Setting a password lets you also log in with email.</p>}
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input className="input" type="password" placeholder="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <input className="input" type="password" placeholder="Confirm password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <button className="btn-ghost" disabled={busy === "pw" || !pw}>Save</button>
        </div>
      </form>

      <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-red-500"><AlertTriangle size={14} /> Delete account</div>
            <p className="mt-1 text-xs text-muted">Permanently deletes your account, sessions, tasks, badges, friends and rooms you host. This cannot be undone.</p>
          </div>
          {!showDelete && <button onClick={() => setShowDelete(true)} className="btn shrink-0 !py-2 text-red-500 hover:bg-red-500/10"><Trash2 size={14} /> Delete</button>}
        </div>
        <AnimatePresence>
          {showDelete && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <p className="mt-3 text-xs">Type <span className="font-mono font-semibold">DELETE</span> to confirm:</p>
              <div className="mt-2 flex gap-2">
                <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
                <button onClick={deleteAccount} disabled={confirmText !== "DELETE" || busy === "delete"} className="btn shrink-0 bg-red-500 text-white hover:bg-red-600">
                  {busy === "delete" ? "Deleting…" : "Delete forever"}
                </button>
                <button onClick={() => { setShowDelete(false); setConfirmText(""); }} className="btn-ghost shrink-0">Cancel</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
