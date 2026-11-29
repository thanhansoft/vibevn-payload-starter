"use client";

import { useState, type FormEvent } from "react";

import type { ContactInfo } from "@/lib/vibevn/payload-client";

// Sent to this app's own /api/contact, which passes it to Payload from the
// server (Payload does not accept it from browsers on other domains).
export function ContactForm({ labels }: { labels: ContactInfo }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    if (
      !String(values.email ?? "").trim() &&
      !String(values.phone ?? "").trim()
    ) {
      setState("error");
      setMessage("Vui lòng để lại số điện thoại hoặc email.");
      return;
    }
    setState("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      setState("sent");
      setMessage(
        labels.successTitle || "Đã gửi. Chúng tôi sẽ liên hệ lại sớm.",
      );
    } catch {
      setState("error");
      setMessage(
        labels.errorMsg || "Chưa gửi được, vui lòng thử lại hoặc gọi hotline.",
      );
    }
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <label>
        {labels.labelName || "Họ và tên"}
        <input name="name" required maxLength={120} autoComplete="name" />
      </label>
      <label>
        {labels.labelPhone || "Số điện thoại"}
        <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
      </label>
      <label>
        {labels.labelEmail || "Email"}
        <input name="email" type="email" maxLength={200} autoComplete="email" />
      </label>
      <label>
        {labels.labelMessage || "Nội dung"}
        <textarea name="message" rows={4} maxLength={3000} />
      </label>
      {/* Left empty by people; bots fill it. */}
      <input
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="trap"
        aria-hidden="true"
      />
      <button className="button" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Đang gửi…" : labels.btnSubmit || "Gửi"}
      </button>
      {message ? (
        <p
          className={state === "sent" ? "form-ok" : "form-error"}
          role="status"
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
