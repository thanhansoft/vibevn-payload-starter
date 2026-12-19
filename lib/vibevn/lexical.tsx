// Payload stores rich text as Lexical JSON. This draws the nodes a customer
// can make in the editor as React elements (no raw HTML), and skips the rest.
// Layout and video blocks live in lexical-blocks.tsx. Edit lib/vibevn only in
// templates/payload-starter, then copy it to every template.
import type { CSSProperties, ReactNode } from "react";

import { renderBlock, safeSrc } from "./lexical-blocks";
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
const SUB = 32;
const SUP = 64;

// Element nodes keep their alignment in `format` (text nodes use bits there).
function align(node: Node): CSSProperties | undefined {
  const format = node.format;
  return format === "center" || format === "right" || format === "justify"
    ? { textAlign: format }
    : undefined;
}

const span = (value: Json | undefined): number | undefined =>
  typeof value === "number" && value > 1 ? Math.floor(value) : undefined;

function safeHref(value: Json | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url) ? url : undefined;
}

function text(node: Node, key: string): ReactNode {
  const raw = typeof node.text === "string" ? node.text : "";
  // Soft line breaks (shift+enter) may arrive inside the text itself.
  let out: ReactNode = raw.includes("\n")
    ? raw.split("\n").flatMap((line, index) =>
        index ? [<br key={`${key}n${index}`} />, line] : [line],
      )
    : raw;
  const format = typeof node.format === "number" ? node.format : 0;
  if (format & SUB) out = <sub key={`${key}d`}>{out}</sub>;
  if (format & SUP) out = <sup key={`${key}p`}>{out}</sup>;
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
      return children(node).length ? (
        <p key={key} style={align(node)}>
          {inner()}
        </p>
      ) : null;
    case "heading": {
      const tag =
        typeof node.tag === "string" && /^h[1-6]$/.test(node.tag)
          ? node.tag
          : "h2";
      // A page has one h1: the title.
      const Tag = (tag === "h1" ? "h2" : tag) as "h2";
      return (
        <Tag key={key} style={align(node)}>
          {inner()}
        </Tag>
      );
    }
    case "list":
      return node.listType === "number" || node.tag === "ol" ? (
        <ol key={key}>{inner()}</ol>
      ) : (
        <ul key={key}>{inner()}</ul>
      );
    case "listitem":
      return (
        <li key={key} style={align(node)}>
          {inner()}
        </li>
      );
    case "quote":
      return (
        <blockquote key={key} style={align(node)}>
          {inner()}
        </blockquote>
      );
    case "table":
      return children(node).length ? (
        <div key={key} className="vv-table" style={{ overflowX: "auto" }}>
          <table>
            <tbody>{inner()}</tbody>
          </table>
        </div>
      ) : null;
    case "tablerow":
      return <tr key={key}>{inner()}</tr>;
    case "tablecell": {
      // headerState: 1 = row header, 2 = column header, 3 = both.
      const Cell =
        node.headerState === 1 || node.headerState === 3 ? "th" : "td";
      return (
        <Cell
          key={key}
          colSpan={span(node.colSpan)}
          rowSpan={span(node.rowSpan)}
        >
          {inner()}
        </Cell>
      );
    }
    case "block":
      return renderBlock(node.fields, key, nested);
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
      const src = safeSrc(value.url);
      if (!src) return null;
      const fields = isNode(node.fields) ? node.fields : {};
      const caption =
        typeof fields.caption === "string" ? fields.caption.trim() : "";
      const alt = typeof value.alt === "string" ? value.alt : caption;
      if (!caption)
        return (
          <img key={key} src={src} alt={alt} loading="lazy" decoding="async" />
        );
      return (
        <figure key={key} className="vv-figure">
          <img src={src} alt={alt} loading="lazy" decoding="async" />
          <figcaption>{caption}</figcaption>
        </figure>
      );
    }
    default:
      // Unknown blocks still show their text.
      return children(node).length ? <span key={key}>{inner()}</span> : null;
  }
}

// Something to show: text, an image, a table or a block (not empty paragraphs).
export function hasRichText(value: Json | undefined): boolean {
  const walk = (node: Json | undefined): boolean => {
    if (!isNode(node)) return false;
    if (node.type === "text")
      return typeof node.text === "string" && node.text.trim() !== "";
    if (node.type === "block" || node.type === "upload") return true;
    if (isNode(node.root)) return walk(node.root);
    return children(node).some(walk);
  };
  return walk(value);
}

// A text column inside a layout block: the same renderer, one level down.
function nested(value: Json | undefined): ReactNode {
  return hasRichText(value) ? <RichText value={value} /> : null;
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
