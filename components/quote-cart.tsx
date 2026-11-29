"use client";

// Products the visitor picked for a quote, kept in this browser (each site
// has its own, its domain being its own origin) and sent with the quote form.
import { useEffect, useState } from "react";

import { Icon } from "@/components/icon";

export interface QuoteItem {
  id: string;
  title: string;
  slug: string;
  image?: string;
}

const key = "vibevn-quote";
const event = "vibevn-quote-change";
const maxItems = 30;

export function readQuote(): QuoteItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(items)
      ? items
          .filter(
            (item): item is QuoteItem =>
              !!item &&
              typeof item.id === "string" &&
              typeof item.title === "string",
          )
          .slice(0, maxItems)
      : [];
  } catch {
    return [];
  }
}

function writeQuote(items: QuoteItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, maxItems)));
  } catch {
    // Private mode or full storage: the quote form still works without items.
  }
  window.dispatchEvent(new Event(event));
}

export function clearQuote() {
  writeQuote([]);
}

export function useQuote(): QuoteItem[] {
  const [items, setItems] = useState<QuoteItem[]>([]);
  useEffect(() => {
    const update = () => setItems(readQuote());
    update();
    window.addEventListener(event, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(event, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return items;
}

export function AddToQuote({ item }: { item: QuoteItem }) {
  const items = useQuote();
  const added = items.some((entry) => entry.id === item.id);
  return (
    <button
      type="button"
      className={added ? "button ghost" : "button"}
      aria-pressed={added}
      onClick={() =>
        writeQuote(
          added
            ? readQuote().filter((entry) => entry.id !== item.id)
            : [...readQuote().filter((entry) => entry.id !== item.id), item],
        )
      }
    >
      <Icon name={added ? "check" : "plus"} size={18} />
      {added ? "Đã thêm vào báo giá" : "Thêm vào báo giá"}
    </button>
  );
}

export function QuoteBadge({ href }: { href: string }) {
  const count = useQuote().length;
  return (
    <a
      className="icon-button quote-badge"
      href={href}
      aria-label={
        count ? `Yêu cầu báo giá: ${count} mục đã chọn` : "Yêu cầu báo giá"
      }
    >
      <Icon name="bag" />
      {count > 0 && (
        <span className="badge-count" aria-hidden="true">
          {count}
        </span>
      )}
    </a>
  );
}

export function SelectedProducts({
  title,
  empty,
  productsBase,
}: {
  title: string;
  empty: string;
  productsBase?: string;
}) {
  const items = useQuote();
  return (
    <section className="selected-products" aria-live="polite">
      <h2>{title || "Sản phẩm đã chọn"}</h2>
      {items.length === 0 ? (
        <p className="muted">
          {empty ||
            "Chưa chọn sản phẩm nào. Bạn vẫn có thể gửi yêu cầu bên dưới."}
          {productsBase && (
            <>
              {" "}
              <a href={`/${productsBase}`}>Xem sản phẩm</a>
            </>
          )}
        </p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              {item.image && (
                <img src={item.image} alt="" width="56" height="42" />
              )}
              <span>{item.title}</span>
              <button
                type="button"
                className="icon-button"
                aria-label={`Bỏ ${item.title}`}
                onClick={() =>
                  writeQuote(
                    readQuote().filter((entry) => entry.id !== item.id),
                  )
                }
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
