"use client";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("light", theme === "light");
  localStorage.setItem("theme", theme);
}

export function ThemeToggle({ value, onChange }: { value?: "light" | "dark"; onChange?: (t: "light" | "dark") => void }) {
  const [theme, setTheme] = useState<"light" | "dark">(value ?? "dark");
  useEffect(() => {
    if (value) setTheme(value);
    else setTheme(document.documentElement.classList.contains("light") ? "light" : "dark");
  }, [value]);

  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
    onChange?.(next);
  }

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      title={theme === "light" ? "Switch to dark" : "Switch to light"}
      className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-line bg-card2 text-muted hover:text-fg cursor-pointer"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ y: 18, rotate: -90, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: -18, rotate: 90, opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
