// Which of Payload's overlapping contact fields a page shows, per language.
// Shared by every VibeVN template: edit it in templates/payload-starter too.
import type { ContactInfo, Shell } from "./payload-client";

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

// The short text under the footer logo. Payload keeps it twice: the
// footer builder's footerBrand block (one text for every language) and
// footerData.description (translated per language). The default language
// prefers the block; another language prefers its translation.
export function footerBlurb(
  shell: Pick<Shell, "footerLayout" | "footerData">,
  isDefault: boolean,
): string | undefined {
  const block = text(
    shell.footerLayout?.find((item) => item?.blockType === "footerBrand")
      ?.description,
  );
  const translated = text(shell.footerData?.description);
  return isDefault ? block ?? translated : translated ?? block;
}

// The same number written "0962 783 986" or "0962.783.986".
const digits = (phone: string) => phone.replace(/[\s.\-()]/g, "");

// The numbers to show: the hotline first, then the other phone when it is
// a different number. Quick-call buttons keep using the hotline alone.
export function phoneNumbers(
  contact: Pick<ContactInfo, "hotline" | "phone">,
): string[] {
  const hotline = text(contact.hotline);
  const phone = text(contact.phone);
  if (!hotline) return phone ? [phone] : [];
  return phone && digits(phone) !== digits(hotline) ? [hotline, phone] : [hotline];
}

// "Giờ làm việc" of the contact page's form block (contact-configs), which
// Payload translates; the shared dictionary's workingHours is not.
export function configHours(
  layout: Array<Record<string, unknown>> | undefined | null,
): string | undefined {
  return text(
    layout?.find((block) => block?.blockType === "contactForm")?.businessHours,
  );
}

// The working hours to show: in another language the contact page's own
// (translated) hours when it has some; the default language is unchanged.
export function localHours(
  isDefault: boolean,
  fromConfig: string | undefined,
  workingHours: string | undefined,
): string | undefined {
  return isDefault ? workingHours : fromConfig ?? workingHours;
}
