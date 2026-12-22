"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/icon";

export interface HeroAction {
  href: string;
  label: string;
}

// Payload's hero slide fields: badge, headline + highlight + headline2,
// description, image, specs[], two calls to action.
export interface HeroSlide {
  badge?: string;
  headline: string;
  highlight?: string;
  headline2?: string;
  description?: string;
  image?: string;
  specs: string[];
  actions: HeroAction[];
}

const interval = 5000;

export function HeroSlider({
  slides,
  brand,
}: {
  slides: HeroSlide[];
  // The home page's H1 when it has no about block: the business name in a
  // small line above the slogan.
  brand?: string | undefined;
}) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const count = slides.length;

  const go = useCallback(
    (index: number) => setCurrent(((index % count) + count) % count),
    [count],
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const change = () => setReduced(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);

  // Auto-advance; any manual change restarts the count (current changes).
  useEffect(() => {
    if (count < 2 || paused || reduced) return;
    timer.current = setTimeout(() => go(current + 1), interval);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [current, paused, reduced, count, go]);

  if (!count) return null;
  const slide = slides[current]!;

  return (
    <section
      className="hero"
      aria-label="Nội dung nổi bật"
      aria-roledescription="băng chuyền"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setPaused(false);
      }}
      onKeyDown={(event) => {
        if (count < 2) return;
        if (event.key === "ArrowRight") go(current + 1);
        if (event.key === "ArrowLeft") go(current - 1);
      }}
    >
      <div className="container hero-inner">
        <div
          className="hero-body"
          id="hero-slide"
          aria-live={paused ? "polite" : "off"}
          aria-roledescription="slide"
          aria-label={`${current + 1} / ${count}`}
        >
          {slide.badge && <p className="hero-badge">{slide.badge}</p>}
          {brand && <h1 className="hero-brand">{brand}</h1>}
          {/* The slogan looks like a heading; the page's H1 is the name. */}
          <p className="as-h1">
            {slide.headline}{" "}
            {slide.highlight && (
              <span className="highlight">{slide.highlight}</span>
            )}{" "}
            {slide.headline2}
          </p>
          {slide.description && <p className="lead">{slide.description}</p>}
          {slide.specs.length > 0 && (
            <ul className="hero-specs">
              {slide.specs.map((spec) => (
                <li key={spec}>
                  <Icon name="check" size={18} />
                  {spec}
                </li>
              ))}
            </ul>
          )}
          {slide.actions.length > 0 && (
            <div className="actions">
              {slide.actions.map(({ href, label }, index) => (
                <a
                  className={index === 0 ? "button" : "button ghost"}
                  href={href}
                  key={`${href}-${label}`}
                >
                  {label} {index === 0 && <Icon name="arrow" size={18} />}
                </a>
              ))}
            </div>
          )}
        </div>
        {slide.image && (
          <div className="hero-media">
            <img
              className="hero-photo"
              key={slide.image + current}
              src={slide.image}
              alt=""
              width="1000"
              height="667"
              fetchPriority={current === 0 ? "high" : "auto"}
            />
          </div>
        )}
      </div>
      {count > 1 && (
        <div className="container hero-controls">
          <button
            type="button"
            className="hero-arrow prev"
            aria-label="Slide trước"
            aria-controls="hero-slide"
            onClick={() => go(current - 1)}
          >
            <Icon name="chevronLeft" />
          </button>
          <div className="hero-dots" role="group" aria-label="Chọn slide">
            {slides.map((item, index) => (
              <button
                type="button"
                key={index}
                className="hero-dot"
                aria-label={`Slide ${index + 1}: ${item.headline}`}
                aria-pressed={index === current}
                aria-controls="hero-slide"
                onClick={() => go(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="hero-arrow next"
            aria-label="Slide sau"
            aria-controls="hero-slide"
            onClick={() => go(current + 1)}
          >
            <Icon name="chevron" />
          </button>
        </div>
      )}
    </section>
  );
}
