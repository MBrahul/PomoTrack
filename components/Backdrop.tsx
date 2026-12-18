export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="grid-overlay absolute inset-0" />
      <div className="blob" style={{ width: "42vw", height: "42vw", top: "-12vw", left: "-8vw", background: "var(--mode)", animation: "drift1 22s ease-in-out infinite" }} />
      <div className="blob" style={{ width: "36vw", height: "36vw", top: "10vh", right: "-10vw", background: "var(--mode-2)", animation: "drift2 26s ease-in-out infinite" }} />
      <div className="blob" style={{ width: "30vw", height: "30vw", bottom: "-12vw", left: "30vw", background: "var(--long)", opacity: "calc(var(--blob-opacity) * 0.6)", animation: "drift3 30s ease-in-out infinite" }} />
    </div>
  );
}
