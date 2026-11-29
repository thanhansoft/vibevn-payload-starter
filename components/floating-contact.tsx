import { Icon } from "@/components/icon";
import { telHref } from "@/lib/data";
import type { ContactInfo } from "@/lib/vibevn/payload-client";

// Zalo and call buttons fixed at the corner, from the business's contact
// details in Payload. Off when Payload's contact button is turned off.
export function FloatingContact({
  contact,
  enabled,
}: {
  contact: ContactInfo;
  enabled: boolean;
}) {
  const phone = contact.hotline || contact.phone;
  const zalo = (contact.zalo || "").replace(/[^\d]/g, "");
  if (!enabled || (!phone && !zalo)) return null;
  return (
    <div className="floating-contact" aria-label="Liên hệ nhanh">
      {zalo && (
        <a
          className="floating-zalo"
          href={`https://zalo.me/${zalo}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Nhắn Zalo"
        >
          <span aria-hidden="true">Zalo</span>
        </a>
      )}
      {phone && (
        <a
          className="floating-phone"
          href={telHref(phone)}
          aria-label={`Gọi ${phone}`}
        >
          <Icon name="phone" />
        </a>
      )}
    </div>
  );
}
