"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Music, X, Play, Pause, Link2, ChevronDown } from "lucide-react";

const STATIONS = [
  { name: "Lofi hip hop radio", id: "jfKfPfyJRdk", emoji: "🎧" },
  { name: "Synthwave radio", id: "4xDzrJKXOOY", emoji: "🌆" },
];

/** Accepts a YouTube video/live/playlist URL or a bare id; returns an embed path. */
export function parseYouTube(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return `embed/${s}`;
  try {
    const u = new URL(s);
    const list = u.searchParams.get("list");
    const v = u.searchParams.get("v");
    if (v) return `embed/${v}`;
    if (u.hostname === "youtu.be") return `embed/${u.pathname.slice(1, 12)}`;
    const m = u.pathname.match(/\/(?:embed|live|shorts)\/([\w-]{11})/);
    if (m) return `embed/${m[1]}`;
    if (list) return `embed/videoseries?list=${list}`;
  } catch {}
  return null;
}

export function MusicPlayer() {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [playing, setPlaying] = useState(false);
  const [custom, setCustom] = useState("");
  const [err, setErr] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("pomotrack:music") ?? "null");
      if (saved?.path) { setSrc(saved.path); setLabel(saved.label); }
    } catch {}
  }, []);

  function play(path: string, name: string) {
    setSrc(path);
    setLabel(name);
    setPlaying(true);
    setErr("");
    localStorage.setItem("pomotrack:music", JSON.stringify({ path, label: name }));
  }

  function command(func: "playVideo" | "pauseVideo") {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
    setPlaying(func === "playVideo");
  }

  const url = src ? `https://www.youtube-nocookie.com/${src}${src.includes("?") ? "&" : "?"}enablejsapi=1&autoplay=${playing ? 1 : 0}&rel=0` : null;

  return (
    <div className="fixed bottom-24 right-4 z-40 sm:bottom-5 sm:right-5">
      {/* The iframe stays mounted (just hidden) so music keeps playing when the panel closes */}
      <motion.div
        initial={false}
        animate={open ? { opacity: 1, y: 0, scale: 1, pointerEvents: "auto" } : { opacity: 0, y: 12, scale: 0.96, pointerEvents: "none" }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className="card absolute bottom-16 right-0 w-[320px] space-y-3 !rounded-2xl !p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-medium"><Music size={15} className="text-mode" /> Focus music</h3>
          <button onClick={() => setOpen(false)} className="text-muted hover:text-fg cursor-pointer"><ChevronDown size={16} /></button>
        </div>
        <div className="aspect-video overflow-hidden rounded-xl border border-line bg-card2">
          {url ? (
            <iframe ref={frame} key={src} src={url} title="Music" className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">Pick a station below</div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {STATIONS.map((s) => (
            <button key={s.id} onClick={() => play(`embed/${s.id}`, s.name)}
              className={`rounded-xl border px-2.5 py-2 text-left text-xs cursor-pointer ${src === `embed/${s.id}` ? "border-[var(--mode)] text-fg" : "border-line text-muted hover:text-fg"}`}>
              <span className="mr-1">{s.emoji}</span>{s.name}
            </button>
          ))}
        </div>
        <form className="flex gap-1.5" onSubmit={(e) => {
          e.preventDefault();
          const p = parseYouTube(custom);
          if (!p) return setErr("Paste a YouTube video, live or playlist link.");
          play(p, "Custom");
          setCustom("");
        }}>
          <input className="input !py-2 !text-xs" placeholder="Paste a YouTube link…" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button className="btn-ghost !px-3"><Link2 size={14} /></button>
        </form>
        {err && <p className="text-xs text-red-500">{err}</p>}
        {src && (
          <button onClick={() => { setSrc(null); setPlaying(false); localStorage.removeItem("pomotrack:music"); }} className="text-xs text-muted hover:text-fg cursor-pointer">
            <X size={11} className="inline" /> Stop &amp; clear
          </button>
        )}
      </motion.div>

      <div className="flex items-center gap-2">
        <AnimatePresence>
          {src && !open && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}
              className="card flex items-center gap-2 !rounded-full !py-1.5 !pl-3 !pr-1.5 text-xs">
              <span className="max-w-[120px] truncate text-muted">{label}</span>
              <button onClick={() => command(playing ? "pauseVideo" : "playVideo")} className="flex h-7 w-7 items-center justify-center rounded-full bg-card2 cursor-pointer">
                {playing ? <Pause size={12} /> : <Play size={12} />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.button
          whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}
          onClick={() => setOpen((o) => !o)}
          className="relative flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg cursor-pointer"
          style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))", boxShadow: "0 10px 30px -8px var(--mode)" }}
          title="Focus music"
        >
          {playing && <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ background: "var(--mode)" }} />}
          <Music size={20} className="relative" />
        </motion.button>
      </div>
    </div>
  );
}
