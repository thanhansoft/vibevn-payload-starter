// The footer's columns, the same on every VibeVN template (owner, 2026-12-20):
//   1. the company, for Bộ Công Thương: name, tax code, address, hotline,
//      email, working hours, social links (each only when Payload has it);
//   2. the links of Payload's footer menu;
//   3–4. the policy pages, two columns.
// The template keeps its own <footer> (colours, fonts, decoration, bottom
// line) and passes its logo; headings are <h2>, links <a>, so the
// template's footer styles apply. Layout: app/vibevn-richtext.css.
// Shared by every VibeVN template: edit it in templates/payload-starter only.
import type { ReactNode } from "react";

import type { SiteData } from "@/lib/data";
import {
  footerMenu,
  footerTitle,
  policyTitle,
} from "@/lib/vibevn/fit-menu";
import type { MenuItem } from "@/lib/vibevn/payload-client";

const words = {
  vi: {
    tax: "Mã số thuế",
    address: "Địa chỉ",
    hotline: "Hotline",
    email: "Email",
    hours: "Giờ làm việc",
    links: "Liên kết nhanh",
    policies: "Chính sách",
    social: "Mạng xã hội",
  },
  en: {
    tax: "Tax ID",
    address: "Address",
    hotline: "Phone",
    email: "Email",
    hours: "Opening hours",
    links: "Quick links",
    policies: "Policies",
    social: "Social media",
  },
};

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export function SiteFooterColumns({
  data,
  nav,
  logo,
  english = false,
}: {
  data: SiteData;
  // The header menu: the link column falls back to it.
  nav: MenuItem[];
  // The template's logo, drawn above the company's name.
  logo?: ReactNode;
  english?: boolean;
}) {
  const text = words[english ? "en" : "vi"];
  const { contact, shell, policies } = data;
  const footer = shell.menus?.footer;
  const name =
    contact.companyName?.trim() ||
    shell.branding?.fullName?.trim() ||
    shell.branding?.shortName?.trim();
  const hotline = (contact.hotline || contact.phone)?.trim();
  const socials = (shell.footerData?.socialLinks ?? []).filter(
    (link): link is { platform?: string; url: string } =>
      typeof link.url === "string" && link.url.startsWith("https://"),
  );
  const links = footerMenu(footer, nav).filter((item) => item.url);
  const facts: Array<[string, ReactNode]> = [
    ...(contact.taxCode?.trim()
      ? ([[text.tax, contact.taxCode.trim()]] as Array<[string, ReactNode]>)
      : []),
    ...(contact.address?.trim()
      ? ([[text.address, contact.address.trim()]] as Array<[string, ReactNode]>)
      : []),
    ...(hotline
      ? ([[text.hotline, <a href={tel(hotline)}>{hotline}</a>]] as Array<
          [string, ReactNode]
        >)
      : []),
    ...(contact.email?.trim()
      ? ([
          [
            text.email,
            <a href={`mailto:${contact.email.trim()}`}>{contact.email.trim()}</a>,
          ],
        ] as Array<[string, ReactNode]>)
      : []),
    ...(contact.workingHours?.trim()
      ? ([[text.hours, contact.workingHours.trim()]] as Array<
          [string, ReactNode]
        >)
      : []),
  ];
  return (
    <div className="vv-footer">
      <div className="vv-footer__col vv-footer__company">
        {logo ? <div className="vv-footer__logo">{logo}</div> : null}
        {name ? <p className="vv-footer__name">{name}</p> : null}
        {facts.length > 0 && (
          <ul className="vv-footer__facts">
            {facts.map(([label, value]) => (
              <li key={label}>
                <span className="vv-footer__label">{label}:</span> {value}
              </li>
            ))}
          </ul>
        )}
        {socials.length > 0 && (
          <ul className="vv-footer__socials" aria-label={text.social}>
            {socials.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.platform?.trim() || new URL(link.url).hostname}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {links.length > 0 && (
        <nav
          className="vv-footer__col vv-footer__links"
          aria-label={footerTitle(footer) || text.links}
        >
          <h2 className="vv-footer__title">
            {footerTitle(footer) || text.links}
          </h2>
          <ul>
            {links.map((item) => (
              <li key={`${item.url}-${item.title}`}>
                <a
                  href={item.url}
                  {...(item.newTab
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {policies.length > 0 && (
        <nav
          className="vv-footer__col vv-footer__policies"
          aria-label={policyTitle(footer) || text.policies}
        >
          <h2 className="vv-footer__title">
            {policyTitle(footer) || text.policies}
          </h2>
          <ul>
            {policies.map((page) => (
              <li key={page.slug}>
                <a href={`/${page.slug}`}>{page.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
