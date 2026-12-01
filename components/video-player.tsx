"use client";

// A video's picture with a play button; the player loads only after a click,
// so pages stay light and nothing from YouTube loads before it.
import { useState } from "react";

import { Icon } from "@/components/icon";

export function VideoPlayer({
  title,
  thumb,
  source,
  ratio,
}: {
  title: string;
  thumb?: string;
  source?: { embed: string } | { link: string };
  ratio: string;
}) {
  const [playing, setPlaying] = useState(false);
  if (playing && source && "embed" in source)
    return (
      <div className="video-frame" style={{ aspectRatio: ratio }}>
        <iframe
          src={source.embed}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  const poster = (
    <>
      {thumb ? <img src={thumb} alt="" /> : null}
      <span className="video-play" aria-hidden="true">
        <Icon name="play" size={28} />
      </span>
    </>
  );
  if (source && "link" in source)
    return (
      <a
        className="video-frame video-poster"
        style={{ aspectRatio: ratio }}
        href={source.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Xem video: ${title} (mở trang mới)`}
      >
        {poster}
      </a>
    );
  return (
    <button
      type="button"
      className="video-frame video-poster"
      style={{ aspectRatio: ratio }}
      onClick={() => setPlaying(true)}
      disabled={!source}
      aria-label={`Phát video: ${title}`}
    >
      {poster}
    </button>
  );
}
