// Home page sections. Each takes the fields of the matching Payload block
// (vibevn.content.json) and hides itself when it has nothing to show.
import type { ReactNode } from "react";

import { Icon } from "@/components/icon";
import type { Content } from "@/lib/data";
import { BrandTitle } from "@/components/brand-title";
import type { Brand } from "@/lib/home-seo";

export function SectionHead({
  tagline,
  title,
  brand,
  description,
  action,
}: {
  tagline?: string;
  title?: string;
  // The home page's H1 (the business name) in place of the title, which
  // then shows below it as a smaller line.
  brand?: string | undefined;
  description?: string;
  action?: ReactNode;
}) {
  if (!tagline && !title && !description && !action && !brand) return null;
  return (
    <div className="section-head">
      <div>
        {tagline && <p className="tagline">{tagline}</p>}
        {brand ? (
          <BrandTitle brand={{ name: brand, names: [] }} title={title ?? ""} />
        ) : title && <h2>{title}</h2>}
        {description && <p className="lead">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stats({ stats }: { stats: Content["stats"] }) {
  const items = stats.items.filter((item) => item.value && item.label);
  if (!stats.show || !items.length) return null;
  return (
    <section className="stats-band" aria-label="Tổng quan triển khai">
      <dl className="container stats">
        {items.map((item) => (
          <div className="stat" key={item.label}>
            <dt>
              <span className="stat-icon">
                <Icon name={item.icon} />
              </span>
              {item.value}
            </dt>
            <dd>{item.label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Features({ block }: { block: Content["features"] }) {
  const items = block.items.filter((item) => item.title);
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="container">
        <SectionHead
          tagline={block.tagline}
          title={block.title}
          description={block.description}
        />
        <div className="feature-grid">
          {items.map((item) => (
            <div className="feature" key={item.title}>
              <span className="feature-icon">
                <Icon name={item.icon} />
              </span>
              <h3>{item.title}</h3>
              {item.desc && <p>{item.desc}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function About({
  block,
  brand,
  href,
}: {
  block: Content["about"];
  // The home page's H1: the business name, and the names taken out of the
  // old title shown under it.
  brand?: Brand | undefined;
  href?: string;
}) {
  if (!block.title && !block.description) return null;
  const paragraphs = block.description.split(/\n{2,}/).filter(Boolean);
  return (
    <section className="section band">
      <div className="container split about-block">
        {block.image && (
          <div className="about-media">
            <img
              src={block.image}
              alt=""
              width="1000"
              height="667"
              loading="lazy"
            />
            {block.badgeText && (
              <p className="about-badge">{block.badgeText}</p>
            )}
          </div>
        )}
        <div>
          {block.tagline && <p className="tagline">{block.tagline}</p>}
          {brand ? (
            <BrandTitle brand={brand} title={block.title} />
          ) : block.title && <h2>{block.title}</h2>}
          {paragraphs.slice(0, 2).map((text) => (
            <p key={text}>{text}</p>
          ))}
          {href && (
            <a className="text-link" href={href}>
              Tìm hiểu thêm <Icon name="arrow" size={18} />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

export function Process({ block }: { block: Content["process"] }) {
  const items = block.items.filter((item) => item.title);
  if (!items.length) return null;
  return (
    <section className="section band">
      <div className="container">
        <SectionHead tagline={block.tagline} title={block.title} />
        <ol className="process">
          {items.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3>{step.title}</h3>
              {step.desc && <p>{step.desc}</p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Audience({ block }: { block: Content["audience"] }) {
  const items = block.items.filter((item) => item.label);
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="container audience">
        <SectionHead tagline={block.tagline} title={block.title} />
        <ul>
          {items.map(({ label }) => (
            <li key={label}>
              <Icon name="people" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Off by default: only real reviews, turned on by the business in the admin.
export function Testimonials({ block }: { block: Content["testimonials"] }) {
  const items = block.items.filter((item) => item.content && item.authorName);
  if (!block.show || !items.length) return null;
  return (
    <section className="section band">
      <div className="container">
        <SectionHead tagline={block.tagline} title={block.title} />
        <div className="testimonials">
          {items.map((item, index) => {
            const rating = Math.max(0, Math.min(5, Math.round(item.rating)));
            return (
              <figure className="testimonial" key={index}>
                <span className="testimonial-quote">
                  <Icon name="quote" />
                </span>
                {rating > 0 && (
                  <p className="stars" aria-label={`${rating}/5 sao`}>
                    {Array.from({ length: rating }, (_, star) => (
                      <Icon key={star} name="star" size={16} />
                    ))}
                  </p>
                )}
                <blockquote>{item.content}</blockquote>
                <figcaption>
                  {item.avatar && (
                    <img
                      src={item.avatar}
                      alt=""
                      width="44"
                      height="44"
                      loading="lazy"
                    />
                  )}
                  <span>
                    <strong>{item.authorName}</strong>
                    {item.authorRole && <small>{item.authorRole}</small>}
                  </span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Faq({ block }: { block: Content["faq"] }) {
  const items = block.items.filter((item) => item.question && item.answer);
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="container faq">
        <SectionHead tagline={block.tagline} title={block.title} />
        <div>
          {items.map(({ question, answer }) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta({
  block,
  primary,
  secondary,
}: {
  block: Content["cta"];
  primary?: string;
  secondary?: string;
}) {
  if (!block.headline && !block.description) return null;
  return (
    <section className="cta-band">
      <div className="container cta">
        <div>
          {block.tagline && <p className="tagline">{block.tagline}</p>}
          <h2>
            {block.headline}{" "}
            {block.highlight && (
              <span className="highlight">{block.highlight}</span>
            )}{" "}
            {block.headline2}
          </h2>
          {block.description && <p>{block.description}</p>}
        </div>
        <div className="actions">
          {primary && block.primaryLabel && (
            <a className="button" href={primary}>
              {block.primaryLabel} <Icon name="arrow" size={18} />
            </a>
          )}
          {secondary && block.secondaryLabel && (
            <a className="button ghost-light" href={secondary}>
              {block.secondaryLabel}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

// One person the business wants to put forward (an advisor, a doctor…);
// off by default.
export function PersonSpotlight({
  block,
  href,
}: {
  block: Content["personSpotlight"];
  href?: string;
}) {
  if (!block.show || !block.name) return null;
  const badges = block.badges.filter((badge) => badge.title);
  const commitments = block.commitments.filter((item) => item.title);
  return (
    <section className="section">
      <div className="container">
        <SectionHead tagline={block.tagline} title={block.title} />
        <div className="spotlight">
          <div className="spotlight-person">
            {block.avatarImage && (
              <img
                src={block.avatarImage}
                alt={block.name}
                width="320"
                height="320"
                loading="lazy"
              />
            )}
            <h3>{block.name}</h3>
            {block.role && <p className="spotlight-role">{block.role}</p>}
            {block.roleSub && <p className="muted">{block.roleSub}</p>}
          </div>
          <div>
            {block.quote && (
              <blockquote className="spotlight-quote">{block.quote}</blockquote>
            )}
            {!!badges.length && (
              <ul className="spotlight-badges">
                {badges.map((badge) => (
                  <li key={badge.title}>
                    <Icon name={badge.icon} size={18} />
                    {badge.title}
                  </li>
                ))}
              </ul>
            )}
            {!!commitments.length && (
              <>
                {block.commitmentsTitle && <h4>{block.commitmentsTitle}</h4>}
                <ul className="spotlight-commitments">
                  {commitments.map((item) => (
                    <li key={item.title}>
                      <Icon name="check" size={18} />
                      <span>
                        <strong>{item.title}</strong>
                        {item.desc && ` ${item.desc}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {href && block.buttonText && (
              <a className="button" href={href}>
                {block.buttonText}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
