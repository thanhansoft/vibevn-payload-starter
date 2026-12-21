"use client";

import { useRef } from "react";

import { Icon } from "@/components/icon";

// Header search: a large input in a dialog, with popular keywords below.
// Results are on /tim-kiem (Payload's search across the site).
export function SearchDialog({
  keywords,
  action = "/tim-kiem",
}: {
  keywords: string[];
  // The search page in the language being viewed ("/ko/tim-kiem").
  action?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Tìm kiếm"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          input.current?.focus();
        }}
      >
        <Icon name="search" />
      </button>
      <dialog
        ref={dialog}
        className="search-dialog"
        aria-label="Tìm kiếm"
        onClick={(event) => {
          // A click on the backdrop closes it.
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        <form action={action} method="get" role="search">
          <label className="visually-hidden" htmlFor="site-search">
            Tìm kiếm
          </label>
          <div className="search-field">
            <input
              ref={input}
              id="site-search"
              name="q"
              type="search"
              placeholder="Bạn đang tìm gì?"
              maxLength={100}
              required
            />
            <button type="submit" aria-label="Tìm">
              <Icon name="search" />
            </button>
          </div>
          {keywords.length > 0 && (
            <div className="search-keywords">
              <p>Từ khoá tìm kiếm phổ biến</p>
              {keywords.map((keyword) => (
                <a
                  key={keyword}
                  href={`${action}?q=${encodeURIComponent(keyword)}`}
                >
                  #{keyword}
                </a>
              ))}
            </div>
          )}
        </form>
        <button
          type="button"
          className="icon-button search-close"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </dialog>
    </>
  );
}
