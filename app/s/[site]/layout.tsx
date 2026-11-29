import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";

import { loadSite, telHref } from "@/lib/data";

// Pages are made on the first visit and kept 60 s per site (ISR); VibeVN's
// webhook refreshes a tenant's pages as soon as the customer publishes.
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Props = { children: ReactNode; params: Promise<{ site: string }> };

const color = (value: string | undefined, fallback: string) =>
  value && /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;

export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const data = await loadSite((await params).site);
  if (!data) return {};
  const { site, shell, content } = data;
  const name = shell.branding.fullName || shell.branding.shortName;
  return {
    metadataBase: new URL(site.siteUrl),
    title: {
      default: `${name}${shell.branding.slogan ? ` – ${shell.branding.slogan}` : ""}`,
      template: `%s | ${name}`,
    },
    description: content.heroSubtitle,
    ...(shell.branding.logoUrl
      ? { icons: { icon: shell.branding.logoUrl } }
      : {}),
    robots: site.demo
      ? { index: false, follow: false }
      : { index: true, follow: true },
    // VibeVN checks this before Infocom's own domain starts sending visitors here.
    other: { "vibevn-tenant": site.tenantId },
  };
}

export default async function SiteLayout({ children, params }: Props) {
  const data = await loadSite((await params).site);
  if (!data) notFound();
  const { shell, contact, content, nav, routes, policies } = data;
  const brand = shell.branding;
  const hotline = contact.hotline || contact.phone;
  const style = {
    "--primary": color(shell.themeSettings?.primaryColor, "#0e7490"),
    "--accent": color(shell.themeSettings?.secondaryColor, "#f59e0b"),
  } as CSSProperties;
  const socials = (shell.footerData?.socialLinks ?? []).filter((link) =>
    link.url?.startsWith("https://"),
  );

  return (
    <div className="site" style={style}>
      {content.noticeText ? (
        <div className="notice">{content.noticeText}</div>
      ) : null}
      <header className="header">
        <div className="container header-row">
          <a className="brand" href="/">
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt={brand.fullName} className="logo" />
            ) : (
              <span className="logo-mark" aria-hidden="true">
                {brand.fallbackInitials}
              </span>
            )}
            <span className="brand-text">
              <strong>{brand.shortName}</strong>
              {brand.slogan ? <small>{brand.slogan}</small> : null}
            </span>
          </a>
          <nav className="nav" aria-label="Menu chính">
            {nav.map((item) => (
              <a
                key={`${item.title}${item.url}`}
                href={item.url}
                {...(item.newTab ? { target: "_blank", rel: "noopener" } : {})}
              >
                {item.title}
              </a>
            ))}
          </nav>
          {hotline ? (
            <a className="button small" href={telHref(hotline)}>
              {hotline}
            </a>
          ) : null}
        </div>
      </header>

      {children}

      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <strong>{contact.companyName || brand.fullName}</strong>
            {brand.slogan ? <p>{brand.slogan}</p> : null}
            {contact.taxCode ? <p>MST: {contact.taxCode}</p> : null}
          </div>
          <div>
            {contact.address ? <p>{contact.address}</p> : null}
            {hotline ? (
              <p>
                Hotline: <a href={telHref(hotline)}>{hotline}</a>
              </p>
            ) : null}
            {contact.email ? (
              <p>
                Email: <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </p>
            ) : null}
            {contact.workingHours ? (
              <p>Giờ làm việc: {contact.workingHours}</p>
            ) : null}
          </div>
          <div>
            {routes.contact ? (
              <p>
                <a href={`/${routes.contact}`}>Liên hệ với chúng tôi</a>
              </p>
            ) : null}
            {policies.map((page) => (
              <p key={page.slug}>
                <a href={`/${page.slug}`}>{page.title}</a>
              </p>
            ))}
            {socials.map((link) => (
              <p key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.platform ?? link.url}
                </a>
              </p>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
