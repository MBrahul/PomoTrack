"use client";
import { createClient } from "@/lib/supabase/client";
import type { SessionRow } from "@/lib/types";

const KEY = "pomotrack:pending-sessions";

function read(): SessionRow[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
function write(rows: SessionRow[]) {
  localStorage.setItem(KEY, JSON.stringify(rows));
}

/** Saves a session; if offline or the insert fails it is queued and retried later. */
export async function saveSession(row: SessionRow): Promise<boolean> {
  const { error } = await createClient().from("sessions").insert(row);
  if (error) { write([...read(), row]); return false; }
  return true;
}

export async function flushQueue() {
  const rows = read();
  if (!rows.length) return;
  const { error } = await createClient().from("sessions").insert(rows);
  if (!error) write([]);
}
