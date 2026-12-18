"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Play, Trash2, Plus, ListTodo } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useData } from "@/stores/data";
import { useTimer } from "@/stores/timer";

export default function TasksPage() {
  const router = useRouter();
  const { tasks, subjects, addTask, updateTask, deleteTask } = useData();
  const setActiveTask = useTimer((s) => s.setActiveTask);
  const activeTaskId = useTimer((s) => s.activeTaskId);

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [est, setEst] = useState(1);
  const [due, setDue] = useState("");
  const [filter, setFilter] = useState<"todo" | "done" | "all">("todo");
  const [subjectFilter, setSubjectFilter] = useState("");

  const subjectMap = Object.fromEntries(subjects.map((s) => [s.id, s]));
  const visible = tasks.filter(
    (t) => (filter === "all" || t.status === filter) && (!subjectFilter || t.subject_id === subjectFilter)
  );
  const remainingPomos = tasks.filter((t) => t.status === "todo").reduce((n, t) => n + Math.max(0, t.est_pomos - t.done_pomos), 0);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await addTask({ title: title.trim(), subject_id: subjectId || null, est_pomos: est, due_date: due || null });
    setTitle(""); setEst(1); setDue("");
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted">{remainingPomos} pomodoros left across open tasks</p>
        </div>
        <div className="flex gap-2">
          <select className="input !w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div className="flex rounded-xl border border-line bg-card2 p-1 text-sm">
            {(["todo", "done", "all"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`relative rounded-lg px-3 py-1 capitalize cursor-pointer ${filter === f ? "text-fg" : "text-muted"}`}>
                {filter === f && <motion.span layoutId="task-filter" className="absolute inset-0 rounded-lg border border-line bg-card-solid" />}
                <span className="relative">{f === "todo" ? "To do" : f}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <form onSubmit={add} className="card grid gap-2 sm:grid-cols-[1fr_160px_90px_150px_auto]">
        <input className="input" placeholder="What do you need to study?" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">No subject</option>
          {subjects.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input className="input" type="number" min={1} max={50} title="Estimated pomodoros" value={est} onChange={(e) => setEst(+e.target.value || 1)} />
        <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="btn-primary"><Plus size={16} /> Add</button>
      </form>

      <ul className="space-y-2">
        {visible.length === 0 && (
          <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card flex flex-col items-center py-14 text-center text-muted">
            <ListTodo size={36} className="mb-3 opacity-50" />
            {filter === "done" ? "No completed tasks yet." : "Nothing to do. Add your first study task above."}
          </motion.li>
        )}
        <AnimatePresence initial={false}>
        {visible.map((t) => {
          const sub = t.subject_id ? subjectMap[t.subject_id] : null;
          const overdue = t.status === "todo" && t.due_date && t.due_date < today;
          return (
            <motion.li
              key={t.id} layout
              initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }}
              className={`card group flex items-center gap-3 !rounded-2xl !py-3 ${activeTaskId === t.id ? "!border-[var(--mode)]" : ""}`}
            >
              <button
                onClick={() => updateTask(t.id, { status: t.status === "done" ? "todo" : "done" })}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 cursor-pointer ${t.status === "done" ? "border-emerald-500 bg-emerald-500 text-white" : "border-line-strong hover:border-emerald-500"}`}
                title="Toggle done"
              >
                <AnimatePresence>{t.status === "done" && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check size={14} strokeWidth={3} /></motion.span>}</AnimatePresence>
              </button>
              <div className="min-w-0 flex-1">
                <div className={`truncate ${t.status === "done" ? "text-muted line-through" : ""}`}>{t.title}</div>
                <div className="mt-1.5 h-1 w-40 max-w-full overflow-hidden rounded-full bg-card2">
                  <motion.div className="h-full rounded-full" style={{ background: "linear-gradient(90deg, var(--mode), var(--mode-2))" }} initial={false} animate={{ width: `${Math.min(100, (t.done_pomos / t.est_pomos) * 100)}%` }} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                  {sub && <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />{sub.name}</span>}
                  <span>🍅 {t.done_pomos}/{t.est_pomos}</span>
                  {t.due_date && <span className={overdue ? "text-red-500" : ""}>Due {t.due_date}</span>}
                </div>
              </div>
              {t.status === "todo" && (
                <button
                  onClick={() => { setActiveTask(t.id, t.subject_id); router.push("/timer"); }}
                  className="btn-ghost !px-3" title="Focus on this"
                >
                  <Play size={14} /> Focus
                </button>
              )}
              <button onClick={() => { if (confirm("Delete this task?")) deleteTask(t.id); }} className="rounded-lg p-2 text-muted opacity-60 hover:bg-red-500/10 hover:text-red-500 group-hover:opacity-100 cursor-pointer" title="Delete">
                <Trash2 size={16} />
              </button>
            </motion.li>
          );
        })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
