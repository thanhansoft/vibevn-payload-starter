import { DynamicForm } from "@/components/dynamic-form";
import { Icon } from "@/components/icon";
import { SelectedProducts } from "@/components/quote-cart";
import { telHref, type FormConfig } from "@/lib/data";
import { phoneNumbers } from "@/lib/vibevn/contact-facts";
import type { ContactInfo } from "@/lib/vibevn/payload-client";

// Contact details (each with its icon; hotline and email open the phone and
// mail apps) beside the form the business set up in Payload. The quote page
// adds the products the visitor picked.
export function ContactPage({
  contact,
  description,
  form,
  kind,
  productsBase,
}: {
  contact: ContactInfo;
  description: string;
  form: FormConfig | null;
  kind: "contact" | "quote";
  productsBase?: string;
}) {
  // Hotline first, then a second number when Payload has a different one.
  const phones = phoneNumbers(contact);
  const mapQuery =
    kind === "contact" && contact.address?.trim()
      ? encodeURIComponent(contact.address.trim())
      : null;
  const channels = [
    {
      label: "Hotline",
      icon: "phone",
      value: phones[0],
      href: phones[0] ? telHref(phones[0]) : undefined,
      more: phones.slice(1),
    },
    {
      label: "Email",
      icon: "mail",
      value: contact.email,
      href: contact.email ? `mailto:${contact.email}` : undefined,
    },
    { label: "Địa chỉ", icon: "pin", value: contact.address },
    { label: "Giờ làm việc", icon: "clock", value: contact.workingHours },
  ];
  const visibleChannels = channels.filter((channel) => channel.value);
  return (
    <div className="container page contact-page">
      {!!visibleChannels.length && (
        <section className="contact-channels">
          <h2>Thông tin liên hệ</h2>
          <dl>
            {visibleChannels.map((channel) => (
              <div className="contact-channel" key={channel.label}>
                <span className="contact-channel-icon">
                  <Icon name={channel.icon} />
                </span>
                <div>
                  <dt>{channel.label}</dt>
                  <dd>
                    {channel.href ? (
                      <a href={channel.href}>{channel.value}</a>
                    ) : (
                      channel.value
                    )}
                    {"more" in channel &&
                      channel.more?.map((phone) => (
                        <a key={phone} className="contact-channel-more" href={telHref(phone)}>
                          {phone}
                        </a>
                      ))}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="contact-message">
        {kind === "quote" && (
          <SelectedProducts
            title={form?.selectedTitle ?? ""}
            empty={form?.selectedEmpty ?? ""}
            {...(productsBase ? { productsBase } : {})}
          />
        )}
        <h2>
          {kind === "quote" ? "Thông tin yêu cầu báo giá" : "Gửi lời nhắn"}
        </h2>
        {description && <p>{description}</p>}
        {kind === "quote" && form?.estimate && (
          <section className="estimate">
            {form.estimate.title && <h2>{form.estimate.title}</h2>}
            {form.estimate.description && <p>{form.estimate.description}</p>}
            <ul>
              {form.estimate.items.map((item) => (
                <li key={item.title}>
                  <Icon name="check" size={18} />
                  <span>
                    <strong>{item.title}</strong>
                    {item.description && <small>{item.description}</small>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <DynamicForm
          form={form}
          kind={kind}
          {...(contact.successTitle ? { success: contact.successTitle } : {})}
          {...(contact.errorMsg ? { failure: contact.errorMsg } : {})}
        />
      </section>
      {mapQuery && (
        <section className="contact-map" aria-labelledby="contact-map-title">
          <h2 id="contact-map-title">Bản đồ</h2>
          <iframe
            title="Bản đồ địa chỉ liên hệ"
            src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <a
            className="text-link"
            href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Mở trên Google Maps <Icon name="arrow" size={18} />
          </a>
        </section>
      )}
    </div>
  );
}
