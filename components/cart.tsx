"use client";

// The shopping cart: kept in this browser (each site has its own), shown in a
// drawer from the header and on the cart page, ordered through /api/order.
// Prices here are only shown to the buyer; Payload prices the order itself.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Icon } from "@/components/icon";

export interface CartItem {
  id: string;
  slug: string;
  title: string;
  // The variant's name on Payload (products with options).
  variant?: string;
  price?: number;
  image?: string;
  quantity: number;
}

const key = "vibevn-cart";
const changed = "vibevn-cart-change";
const opened = "vibevn-cart-open";
const maxItems = 50;
const money = new Intl.NumberFormat("vi-VN");
export const moneyText = (value: number) => `${money.format(value)} ₫`;
const itemKey = (item: Pick<CartItem, "id" | "variant">) =>
  `${item.id}:${item.variant ?? ""}`;

export function readCart(): CartItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(items)
      ? items
          .filter(
            (item): item is CartItem =>
              !!item &&
              typeof item.id === "string" &&
              typeof item.title === "string" &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0,
          )
          .slice(0, maxItems)
      : [];
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, maxItems)));
  } catch {
    // Private mode or full storage.
  }
  window.dispatchEvent(new Event(changed));
}

export function addToCart(item: CartItem) {
  const items = readCart();
  const found = items.find((entry) => itemKey(entry) === itemKey(item));
  if (found) found.quantity = Math.min(999, found.quantity + item.quantity);
  else items.push(item);
  writeCart(items);
  window.dispatchEvent(new Event(opened));
}

function setQuantity(item: CartItem, quantity: number) {
  writeCart(
    readCart()
      .map((entry) =>
        itemKey(entry) === itemKey(item)
          ? { ...entry, quantity: Math.min(999, Math.max(1, quantity)) }
          : entry,
      )
      .filter((entry) => entry.quantity > 0),
  );
}

function removeItem(item: CartItem) {
  writeCart(readCart().filter((entry) => itemKey(entry) !== itemKey(item)));
}

export function useCart(): CartItem[] {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => {
    const update = () => setItems(readCart());
    update();
    window.addEventListener(changed, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(changed, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return items;
}

const subtotalOf = (items: CartItem[]) =>
  items.reduce((sum, item) => sum + (item.price ?? 0) * item.quantity, 0);

function CartLines({
  items,
  productsBase,
}: {
  items: CartItem[];
  productsBase?: string;
}) {
  return (
    <ul className="cart-lines">
      {items.map((item) => {
        const href =
          productsBase && item.slug
            ? `/${productsBase}/${encodeURIComponent(item.slug)}`
            : undefined;
        return (
          <li key={itemKey(item)} className="cart-line">
            {item.image ? (
              <img
                src={item.image}
                alt=""
                width="96"
                height="96"
                loading="lazy"
              />
            ) : (
              <span className="cart-thumb" aria-hidden="true" />
            )}
            <div>
              {href ? (
                <a href={href} className="cart-title">
                  {item.title}
                </a>
              ) : (
                <span className="cart-title">{item.title}</span>
              )}
              {item.variant ? (
                <span className="muted cart-variant">{item.variant}</span>
              ) : null}
              <span className="cart-unit">
                {item.price ? moneyText(item.price) : "Liên hệ"}
              </span>
              <div className="cart-row">
                <span className="stepper">
                  <button
                    type="button"
                    aria-label={`Giảm số lượng ${item.title}`}
                    onClick={() => setQuantity(item, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                  >
                    −
                  </button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Tăng số lượng ${item.title}`}
                    onClick={() => setQuantity(item, item.quantity + 1)}
                  >
                    +
                  </button>
                </span>
                <strong>
                  {item.price ? moneyText(item.price * item.quantity) : ""}
                </strong>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Xoá ${item.title}`}
                  onClick={() => removeItem(item)}
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function CartButton({
  href,
  productsBase,
}: {
  href: string;
  productsBase?: string;
}) {
  const items = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  useEffect(() => {
    const open = () => dialog.current?.showModal();
    window.addEventListener(opened, open);
    return () => window.removeEventListener(opened, open);
  }, []);
  return (
    <>
      <button
        type="button"
        className="icon-button quote-badge"
        aria-haspopup="dialog"
        aria-label={`Giỏ hàng: ${count} sản phẩm`}
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="cart" />
        {count > 0 && (
          <span className="badge-count" aria-hidden="true">
            {count}
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        className="quote-drawer"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="quote-drawer-panel">
          <div className="quote-drawer-header">
            <h2 id={titleId}>Giỏ hàng</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Đóng giỏ hàng"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" />
            </button>
          </div>
          {items.length ? (
            <>
              <CartLines
                items={items}
                {...(productsBase ? { productsBase } : {})}
              />
              <p className="cart-subtotal">
                Tạm tính <strong>{moneyText(subtotalOf(items))}</strong>
              </p>
            </>
          ) : (
            <p className="quote-drawer-empty muted">
              Giỏ hàng chưa có sản phẩm.
            </p>
          )}
          <div className="actions">
            <a className="button ghost" href={href}>
              Xem giỏ hàng
            </a>
            <a className="button" href={`${href}#dat-hang`}>
              Đặt hàng <Icon name="arrow" size={18} />
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}

interface Placed {
  code: string;
  total?: number;
  subtotal?: number;
  vatAmount?: number;
  vatRate?: number;
  shippingFee?: number;
}

// The cart page: lines, an estimate with the shop's VAT and shipping, and the
// order form. The totals shown after ordering are Payload's.
export function CartPage({
  productsBase,
  vatRate,
  shippingFee,
}: {
  productsBase?: string;
  vatRate: number;
  shippingFee: number;
}) {
  const items = useCart();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<{
    error: string;
    errors?: string[];
  }>();
  const [placed, setPlaced] = useState<Placed>();
  const subtotal = subtotalOf(items);
  const vat = Math.round((subtotal * vatRate) / 100);
  // The same rule as Payload: free shipping from 1.000.000 ₫.
  const shipping = subtotal >= 1_000_000 ? 0 : shippingFee;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setProblem(undefined);
    try {
      const response = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: form.get("customerName"),
          customerPhone: form.get("customerPhone"),
          customerAddress: form.get("customerAddress"),
          note: form.get("note"),
          website: form.get("website"),
          items: items.map((item) => ({
            product: item.id,
            ...(item.variant ? { variant: item.variant } : {}),
            quantity: item.quantity,
          })),
        }),
      });
      const answer = (await response.json().catch(() => ({}))) as Placed & {
        error?: string;
        errors?: string[];
      };
      if (!response.ok) {
        setProblem({
          error: answer.error ?? "Chưa gửi được đơn hàng.",
          ...(answer.errors ? { errors: answer.errors } : {}),
        });
        return;
      }
      setPlaced(answer);
      writeCart([]);
    } catch {
      setProblem({ error: "Không kết nối được, vui lòng thử lại." });
    } finally {
      setSending(false);
    }
  }

  if (placed)
    return (
      <div className="cart-done" role="status">
        <Icon name="check" size={32} />
        <h2>Đã nhận đơn hàng {placed.code}</h2>
        <p>Chúng tôi sẽ gọi lại để xác nhận đơn và thời gian giao hàng.</p>
        {placed.total !== undefined && (
          <dl className="cart-totals">
            {placed.subtotal !== undefined && (
              <div>
                <dt>Tạm tính</dt>
                <dd>{moneyText(placed.subtotal)}</dd>
              </div>
            )}
            {placed.vatAmount !== undefined && (
              <div>
                <dt>VAT {placed.vatRate ?? ""}%</dt>
                <dd>{moneyText(placed.vatAmount)}</dd>
              </div>
            )}
            {placed.shippingFee !== undefined && (
              <div>
                <dt>Phí giao hàng</dt>
                <dd>
                  {placed.shippingFee
                    ? moneyText(placed.shippingFee)
                    : "Miễn phí"}
                </dd>
              </div>
            )}
            <div>
              <dt>Tổng cộng</dt>
              <dd>
                <strong>{moneyText(placed.total)}</strong>
              </dd>
            </div>
          </dl>
        )}
      </div>
    );

  if (!items.length)
    return (
      <div className="cart-empty">
        <p className="muted">Giỏ hàng chưa có sản phẩm.</p>
        {productsBase && (
          <a className="button" href={`/${productsBase}`}>
            Xem sản phẩm <Icon name="arrow" size={18} />
          </a>
        )}
      </div>
    );

  return (
    <div className="cart-page">
      <section aria-label="Sản phẩm trong giỏ">
        <CartLines items={items} {...(productsBase ? { productsBase } : {})} />
        <dl className="cart-totals">
          <div>
            <dt>Tạm tính</dt>
            <dd>{moneyText(subtotal)}</dd>
          </div>
          {vatRate > 0 && (
            <div>
              <dt>VAT {vatRate}%</dt>
              <dd>{moneyText(vat)}</dd>
            </div>
          )}
          <div>
            <dt>Phí giao hàng</dt>
            <dd>{shipping ? moneyText(shipping) : "Miễn phí"}</dd>
          </div>
          <div>
            <dt>Tổng cộng (dự kiến)</dt>
            <dd>
              <strong>{moneyText(subtotal + vat + shipping)}</strong>
            </dd>
          </div>
        </dl>
      </section>
      <form className="cart-form" id="dat-hang" onSubmit={submit}>
        <h2>Thông tin đặt hàng</h2>
        <label>
          <span>
            Họ tên <span aria-hidden="true">*</span>
          </span>
          <input
            name="customerName"
            required
            maxLength={120}
            placeholder="VD: Nguyễn Văn A"
            autoComplete="name"
          />
        </label>
        <label>
          <span>
            Số điện thoại <span aria-hidden="true">*</span>
          </span>
          <input
            name="customerPhone"
            required
            type="tel"
            maxLength={20}
            placeholder="VD: 0901 234 567"
            autoComplete="tel"
          />
        </label>
        <label>
          <span>Địa chỉ giao hàng</span>
          <input
            name="customerAddress"
            maxLength={500}
            placeholder="VD: 12 Lê Lợi, Quận 1, TP.HCM"
            autoComplete="street-address"
          />
        </label>
        <label>
          <span>Ghi chú</span>
          <textarea
            name="note"
            rows={3}
            maxLength={2000}
            placeholder="VD: Giao giờ hành chính"
          />
        </label>
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          className="visually-hidden"
          aria-hidden="true"
        />
        {problem && (
          <div className="form-error" role="alert">
            <p>{problem.error}</p>
            {problem.errors?.length ? (
              <ul>
                {problem.errors.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
        <button type="submit" className="button" disabled={sending}>
          {sending ? "Đang gửi…" : "Đặt hàng"}
        </button>
        <p className="muted small">
          Giá, VAT và phí giao hàng được xác nhận lại khi chúng tôi nhận đơn.
        </p>
      </form>
    </div>
  );
}
