import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

export interface FigureInfo {
  src: string;
  title: string;
  caption: string;
  alt: string;
  wide?: boolean;
}

// A notebook figure. Click opens a full-screen viewer; click the image there to zoom to 2x.
// The viewer is portaled to <body>: page transitions transform the page, which would trap position: fixed.
export function Figure({ fig }: { fig: FigureInfo }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener.current?.focus();
    };
  }, [open]);

  return (
    <figure className="fig">
      <button
        ref={opener}
        type="button"
        onClick={() => {
          setZoom(false);
          setOpen(true);
        }}
        aria-label={`Open larger view: ${fig.title}`}
      >
        <img src={fig.src} alt={fig.alt} loading="lazy" />
      </button>
      <figcaption>
        <b>{fig.title}</b>
        {fig.caption}
      </figcaption>

      {createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={fig.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <div className="lightbox-bar">
              <span>{fig.title}</span>
              <span style={{ display: "flex", gap: ".5rem" }}>
                <button type="button" className="btn" onClick={() => setZoom((z) => !z)}>
                  {zoom ? "Fit to screen" : "Zoom 2×"}
                </button>
                <button ref={closeBtn} type="button" className="btn" onClick={() => setOpen(false)}>
                  Close (Esc)
                </button>
              </span>
            </div>
            <div className={`lightbox-stage${zoom ? " zoomed" : ""}`}>
              <motion.img
                src={fig.src}
                alt={fig.alt}
                onClick={() => setZoom((z) => !z)}
                initial={{ scale: 0.96 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
              />
            </div>
            <p>{fig.caption}</p>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </figure>
  );
}
