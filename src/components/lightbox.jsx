import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import AuthImage from "./AuthImage";

// Full-screen image preview — the photo is shown as large as the screen allows (both
// width and height) — with keyboard (Esc / arrow key) support.
// Rendered into <body> (like Modal) with a higher z-index than the modal, so a
// photo opened from inside a popup — e.g. the vehicle gallery — shows ON TOP of it.
// Before this it was drawn in the page itself, which put it behind the popup.
// `images` is an array of { src, label }; `index` is the currently shown one.
export default function Lightbox({ images, index, onClose, onIndexChange }) {
  const open = index !== null && index !== undefined && images?.length > 0;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndexChange((index + 1) % images.length);
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, images, onClose, onIndexChange]);

  if (!open) return null;
  const current = images[index];

  return createPortal(
    <div className="lightbox-overlay" onClick={onClose}>
      <button type="button" className="lightbox-close" onClick={onClose} title="Close">
        <X size={20} />
      </button>

      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav lightbox-prev"
          onClick={(e) => { e.stopPropagation(); onIndexChange((index - 1 + images.length) % images.length); }}
          title="Previous"
        >
          <ChevronLeft size={22} />
        </button>
      )}

      {/* The content box now covers the whole screen (the photo is as big as it can be), so
          only a click on the photo itself is swallowed; the empty space around it still
          closes the viewer like a click on the dark backdrop used to. */}
      <div className="lightbox-content" onClick={(e) => { if (e.target.tagName === "IMG") e.stopPropagation(); }}>
        <AuthImage src={current.src} alt={current.label || "preview"} />
        {current.label && <p className="lightbox-caption">{current.label}</p>}
        {images.length > 1 && (
          <p className="lightbox-counter">{index + 1} / {images.length}</p>
        )}
      </div>

      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav lightbox-next"
          onClick={(e) => { e.stopPropagation(); onIndexChange((index + 1) % images.length); }}
          title="Next"
        >
          <ChevronRight size={22} />
        </button>
      )}
    </div>,
    document.body
  );
}
