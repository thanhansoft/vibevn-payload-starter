"use client";

// A project's photos in columns of different heights; a click opens the
// photo large (Esc or the close button to leave, arrows for previous/next).
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/icon";

export interface GalleryPhoto {
  url: string;
  caption?: string;
}

export function ProjectGallery({
  title,
  photos,
}: {
  title: string;
  photos: GalleryPhoto[];
}) {
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const move = useCallback(
    (step: number) =>
      setOpen((index) =>
        index === null ? null : (index + step + photos.length) % photos.length,
      ),
    [photos.length],
  );

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open !== null && !element.open) element.showModal();
    if (open === null && element.open) element.close();
  }, [open]);

  if (!photos.length) return null;
  const current = open === null ? undefined : photos[open];
  return (
    <>
      <ul className="masonry">
        {photos.map((photo, index) => (
          <li key={photo.url}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={`Xem ảnh ${index + 1}: ${photo.caption || title}`}
            >
              <img
                src={photo.url}
                alt={photo.caption || `${title} – ảnh ${index + 1}`}
                loading="lazy"
              />
            </button>
            {photo.caption ? <p>{photo.caption}</p> : null}
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={`Ảnh ${title}`}
        onClose={() => setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(-1);
          if (event.key === "ArrowRight") move(1);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(null);
        }}
      >
        {current ? (
          <figure>
            <img src={current.url} alt={current.caption || title} />
            <figcaption>
              {open! + 1} / {photos.length}
              {current.caption ? ` · ${current.caption}` : ""}
            </figcaption>
          </figure>
        ) : null}
        <button
          type="button"
          className="lightbox-close"
          onClick={() => setOpen(null)}
          aria-label="Đóng"
        >
          <Icon name="close" />
        </button>
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              className="lightbox-prev"
              onClick={() => move(-1)}
              aria-label="Ảnh trước"
            >
              <Icon name="chevron" />
            </button>
            <button
              type="button"
              className="lightbox-next"
              onClick={() => move(1)}
              aria-label="Ảnh sau"
            >
              <Icon name="chevron" />
            </button>
          </>
        ) : null}
      </dialog>
    </>
  );
}
