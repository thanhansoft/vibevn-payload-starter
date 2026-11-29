// Payload stores rich text as Lexical JSON. This draws the nodes a customer
// can make in the editor as React elements (no raw HTML), and skips the rest.
import type { ReactNode } from "react";

import type { Json } from "./payload-client";

type Node = { [key: string]: Json };

const isNode = (value: Json | undefined): value is Node =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const children = (node: Node): Node[] =>
  Array.isArray(node.children) ? node.children.filter(isNode) : [];

// Lexical text format bits.
const BOLD = 1;
const ITALIC = 2;
const STRIKE = 4;
const UNDERLINE = 8;
const CODE = 16;

function safeHref(value: Json | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url) ? url : undefined;
}

function text(node: Node, key: string): ReactNode {
  let out: ReactNode = typeof node.text === "string" ? node.text : "";
  const format = typeof node.format === "number" ? node.format : 0;
  if (format & CODE) out = <code key={`${key}c`}>{out}</code>;
  if (format & BOLD) out = <strong key={`${key}b`}>{out}</strong>;
  if (format & ITALIC) out = <em key={`${key}i`}>{out}</em>;
  if (format & UNDERLINE) out = <u key={`${key}u`}>{out}</u>;
  if (format & STRIKE) out = <s key={`${key}s`}>{out}</s>;
  return <span key={key}>{out}</span>;
}

function render(node: Node, key: string): ReactNode {
  const inner = () =>
    children(node).map((child, index) => render(child, `${key}.${index}`));
  switch (node.type) {
    case "root":
      return <>{inner()}</>;
    case "paragraph":
      return children(node).length ? <p key={key}>{inner()}</p> : null;
    case "heading": {
      const tag =
        typeof node.tag === "string" && /^h[1-6]$/.test(node.tag)
          ? node.tag
          : "h2";
      // A page has one h1: the title.
      const Tag = (tag === "h1" ? "h2" : tag) as "h2";
      return <Tag key={key}>{inner()}</Tag>;
    }
    case "list":
      return node.listType === "number" || node.tag === "ol" ? (
        <ol key={key}>{inner()}</ol>
      ) : (
        <ul key={key}>{inner()}</ul>
      );
    case "listitem":
      return <li key={key}>{inner()}</li>;
    case "quote":
      return <blockquote key={key}>{inner()}</blockquote>;
    case "linebreak":
      return <br key={key} />;
    case "horizontalrule":
      return <hr key={key} />;
    case "text":
      return text(node, key);
    case "link":
    case "autolink": {
      const fields = isNode(node.fields) ? node.fields : {};
      const href = safeHref(fields.url ?? node.url);
      if (!href) return <span key={key}>{inner()}</span>;
      const external = fields.newTab === true || /^https?:/i.test(href);
      return (
        <a
          key={key}
          href={href}
          {...(external
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          {inner()}
        </a>
      );
    }
    case "upload": {
      const value = isNode(node.value) ? node.value : {};
      const src = safeHref(value.url);
      if (!src) return null;
      return (
        <img
          key={key}
          src={src}
          alt={typeof value.alt === "string" ? value.alt : ""}
          loading="lazy"
        />
      );
    }
    default:
      // Unknown blocks still show their text.
      return children(node).length ? <span key={key}>{inner()}</span> : null;
  }
}

export function RichText({
  value,
  className,
}: {
  value: Json | undefined;
  className?: string;
}) {
  const root = isNode(value) && isNode(value.root) ? value.root : null;
  if (!root || children(root).length === 0) return null;
  return <div className={className ?? "prose"}>{render(root, "r")}</div>;
}

// Plain text of the first paragraphs, for descriptions.
export function plainText(value: Json | undefined, max = 160): string {
  const parts: string[] = [];
  const walk = (node: Json | undefined) => {
    if (!isNode(node)) return;
    if (node.type === "text" && typeof node.text === "string")
      parts.push(node.text);
    children(node).forEach(walk);
    if (isNode(node.root)) walk(node.root);
  };
  walk(value);
  const joined = parts.join(" ").replace(/\s+/g, " ").trim();
  return joined.length > max
    ? `${joined.slice(0, max - 1).trimEnd()}…`
    : joined;
}
