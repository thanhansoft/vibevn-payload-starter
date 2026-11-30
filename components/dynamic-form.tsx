"use client";

// The contact or quote form exactly as the business set it up in Payload
// (fields, labels, required, half/full width, choices). Sent to this app's
// own route, which passes it on to Payload from the server.
import { useState, type FormEvent } from "react";

import { clearQuote, readQuote } from "@/components/quote-cart";
import type { FormConfig } from "@/lib/data";

type Field = FormConfig["fields"][number];

// Used when the business has no form set up yet.
const fallbackFields: Field[] = [
  {
    name: "name",
    label: "Họ và tên",
    type: "text",
    width: "half",
    required: true,
    options: [],
    placeholder: "",
  },
  {
    name: "phone",
    label: "Số điện thoại",
    type: "tel",
    width: "half",
    required: true,
    options: [],
    placeholder: "",
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    width: "full",
    required: false,
    options: [],
    placeholder: "",
  },
  {
    name: "message",
    label: "Nội dung",
    type: "textarea",
    width: "full",
    required: false,
    options: [],
    placeholder: "",
  },
];

const autocomplete: Record<string, string> = {
  name: "name",
  phone: "tel",
  email: "email",
  company: "organization",
};

export function DynamicForm({
  form,
  kind,
  success,
  failure,
}: {
  form: FormConfig | null;
  kind: "contact" | "quote";
  success?: string;
  failure?: string;
}) {
  const fields = form?.fields.length ? form.fields : fallbackFields;
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const values = Object.fromEntries(
      [...new FormData(element).entries()].map(([key, value]) => [
        key,
        String(value),
      ]),
    );
    if (!values.email?.trim() && !values.phone?.trim()) {
      setState("error");
      setMessage("Vui lòng để lại số điện thoại hoặc email.");
      return;
    }
    setState("sending");
    try {
      const response = await fetch(
        kind === "quote" ? "/api/quote" : "/api/contact",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            values,
            ...(kind === "quote" ? { products: readQuote() } : {}),
          }),
        },
      );
      if (!response.ok) throw new Error(String(response.status));
      element.reset();
      if (kind === "quote") clearQuote();
      setState("sent");
      setMessage(success || "Đã gửi. Chúng tôi sẽ liên hệ lại sớm.");
    } catch {
      setState("error");
      setMessage(
        failure || "Chưa gửi được, vui lòng thử lại hoặc gọi hotline.",
      );
    }
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="form-grid">
        {fields.map((field) => {
          const id = `${kind}-${field.name}`;
          const common = {
            id,
            name: field.name,
            required: field.required,
            autoComplete: autocomplete[field.name],
            ...(field.placeholder ? { placeholder: field.placeholder } : {}),
          };
          return (
            <div
              className={field.width === "half" ? "field half" : "field"}
              key={field.name}
            >
              <label htmlFor={id}>
                {field.label}
                {field.required && <span aria-hidden="true"> *</span>}
              </label>
              {field.type === "textarea" ? (
                <textarea {...common} rows={4} maxLength={3000} />
              ) : field.type === "select" ? (
                <select {...common} defaultValue="">
                  <option value="" disabled>
                    Chọn…
                  </option>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...common}
                  type={
                    ["email", "tel", "number", "date"].includes(field.type)
                      ? field.type
                      : "text"
                  }
                  maxLength={field.type === "number" ? undefined : 300}
                />
              )}
            </div>
          );
        })}
      </div>
      {/* Left empty by people; bots fill it. */}
      <input
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="trap"
        aria-hidden="true"
      />
      <button className="button" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Đang gửi…" : form?.submitText || "Gửi yêu cầu"}
      </button>
      {message && (
        <p
          className={state === "sent" ? "form-ok" : "form-error"}
          role="status"
        >
          {message}
        </p>
      )}
    </form>
  );
}
