"use client";

// A product's price and buttons. Products with options show one button per
// value; the chosen combination sets the price, the stock state and the
// picture. "Thêm vào giỏ hàng" when the shop is on, "Thêm vào báo giá" when
// the site has quotes.
import { useMemo, useState } from "react";

import { addToCart, moneyText } from "@/components/cart";
import { Icon } from "@/components/icon";
import { AddToQuote } from "@/components/quote-cart";
import {
  canBuy,
  findVariant,
  firstChoice,
  lowestPrice,
  type Attribute,
  type Variant,
} from "@/lib/variants";

export interface BuyProduct {
  id: string;
  slug: string;
  title: string;
  image?: string;
  // Simple products.
  price?: number;
  originalPrice?: number;
  soldOut?: boolean;
  priceLabel: string;
}

export function BuyBox({
  product,
  attributes,
  variants,
  shop,
  quoteHref,
}: {
  product: BuyProduct;
  attributes: Attribute[];
  variants: Variant[];
  shop: boolean;
  quoteHref?: string;
}) {
  const withOptions = attributes.length > 0 && variants.length > 0;
  const [chosen, setChosen] = useState(() =>
    withOptions ? firstChoice(attributes, variants) : {},
  );
  const [quantity, setQuantity] = useState(1);
  const variant = withOptions ? findVariant(variants, chosen) : undefined;
  const from = useMemo(() => lowestPrice(variants), [variants]);

  const price = withOptions ? variant?.price : product.price;
  const buyable = withOptions
    ? canBuy(variant)
    : price !== undefined && !product.soldOut;
  const soldOut = withOptions ? variant?.stock === 0 : product.soldOut;
  const image = variant?.image ?? product.image;
  const title = variant ? `${product.title} (${variant.name})` : product.title;

  return (
    <div className="product-buy">
      <p className="price big">
        <strong>
          {price !== undefined ? moneyText(price) : product.priceLabel}
        </strong>
        {!withOptions &&
          product.originalPrice !== undefined &&
          price !== undefined &&
          product.originalPrice > price && (
            <s>{moneyText(product.originalPrice)}</s>
          )}
      </p>
      {withOptions && from !== undefined && (
        <p className="muted small">Giá từ {moneyText(from)} tùy lựa chọn.</p>
      )}
      {withOptions &&
        attributes.map((attribute) => (
          <fieldset key={attribute.name} className="option-group">
            <legend>{attribute.name}</legend>
            <div>
              {attribute.values.map((value) => {
                const next = { ...chosen, [attribute.name]: value };
                const target = findVariant(variants, next);
                const selected = chosen[attribute.name] === value;
                return (
                  <button
                    key={value}
                    type="button"
                    className={selected ? "option selected" : "option"}
                    aria-pressed={selected}
                    disabled={!target}
                    onClick={() => setChosen(next)}
                  >
                    {value}
                    {target?.stock === 0 ? " (hết hàng)" : ""}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      {variant?.image && (
        <img
          className="variant-image"
          src={variant.image}
          alt={title}
          width="160"
          height="120"
          loading="lazy"
        />
      )}
      {soldOut && <p className="tag">Hết hàng</p>}
      {shop && buyable && (
        <div className="buy-row">
          <span className="stepper">
            <button
              type="button"
              aria-label="Giảm số lượng"
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
              disabled={quantity <= 1}
            >
              −
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label="Tăng số lượng"
              onClick={() => setQuantity((value) => Math.min(99, value + 1))}
            >
              +
            </button>
          </span>
          {price !== undefined && (
            <span className="muted">
              Tạm tính <strong>{moneyText(price * quantity)}</strong>
            </span>
          )}
        </div>
      )}
      <div className="actions">
        {shop && buyable && (
          <button
            type="button"
            className="button"
            onClick={() =>
              addToCart({
                id: product.id,
                slug: product.slug,
                title: product.title,
                ...(variant ? { variant: variant.name } : {}),
                ...(price !== undefined ? { price } : {}),
                ...(image ? { image } : {}),
                quantity,
              })
            }
          >
            <Icon name="cart" size={18} /> Thêm vào giỏ hàng
          </button>
        )}
        {quoteHref && (
          <AddToQuote
            item={{
              id: product.id,
              title,
              slug: product.slug,
              ...(image ? { image } : {}),
            }}
          />
        )}
        {quoteHref && (
          <a className="text-link" href={quoteHref}>
            Xem báo giá <Icon name="arrow" size={16} />
          </a>
        )}
      </div>
    </div>
  );
}
