import { Brand } from "@/components/brand";
import { CartButton } from "@/components/cart";
import { FloatingContact } from "@/components/floating-contact";
import { QuoteBadge } from "@/components/quote-cart";
import { SearchDialog } from "@/components/search-dialog";
import { SiteMenu } from "@/components/site-menu";
import { headerMenu } from "@/lib/module-navigation";
import { Icon } from "@/components/icon";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";

import { loadSite, shopOf, telHref } from "@/lib/data";
import { fitMenu } from "@/lib/vibevn/fit-menu";

// Pages are made on the first visit and kept 60 s per site (ISR); VibeVN's
// webhook refreshes a tenant's pages as soon as the customer publishes.
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Props = { children: ReactNode; params: Promise<{ site: string }> };

const color = (value: string | undefined) =>
  value && /^#[0-9a-f]{3,8}$/i.test(value) ? value : undefined;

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
    description:
      content.hero.slides[0]?.description ||
      content.about.description.slice(0, 160),
    // Shared links: the home page's text unless a page gives its own.
    openGraph: {
      type: "website",
      siteName: name,
      title: `${name}${shell.branding.slogan ? ` – ${shell.branding.slogan}` : ""}`,
      description:
        content.hero.slides[0]?.description ||
        content.about.description.slice(0, 160),
    },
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
  const { shell, contact, content, routes, policies } = data;
  const brand = shell.branding;
  const hotline = contact.hotline || contact.phone;
  const style = {
    "--primary": color(shell.themeSettings?.primaryColor),
    // "auto" (or nothing) lets the template derive it from the primary.
    "--secondary": color(shell.themeSettings?.secondaryColor),
    "--tertiary": color(shell.themeSettings?.tertiaryColor),
  } as CSSProperties;
  const socials = (shell.footerData?.socialLinks ?? []).filter((link) =>
    link.url?.startsWith("https://"),
  );

  const nav = await headerMenu(data);
  // Popular searches on Payload first, then the template's suggestions.
  const keywords = [...(shell.popularKeywords ?? []), ...content.searchKeywords]
    .map((keyword) => keyword?.trim())
    .filter(
      (keyword, index, all): keyword is string =>
        !!keyword && all.indexOf(keyword) === index,
    )
    .slice(0, 3);
  const quoteHref = routes.quote ? `/${routes.quote}` : undefined;
  const shop = shopOf(data);
  return (
    <div className="site" style={style}>
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      {content.announcementText ? (
        <div className="notice">{content.announcementText}</div>
      ) : null}
      <header className="header">
        <div className="container header-row">
          <a className="brand" href="/">
            <Brand branding={brand} />
          </a>
          <div className="desktop-nav">
            <SiteMenu items={fitMenu(nav, data.routes, 8)} />
          </div>
          <div className="header-tools">
            <SearchDialog keywords={keywords} />
            {shop ? (
              <CartButton
                href={`/${shop.cartSlug}`}
                productsBase={routes.products}
              />
            ) : (
              quoteHref && (
                <QuoteBadge href={quoteHref} productsBase={routes.products} />
              )
            )}
            {quoteHref ? (
              <a className="button small header-cta" href={quoteHref}>
                Báo giá ngay
              </a>
            ) : (
              hotline && (
                <a className="button small header-cta" href={telHref(hotline)}>
                  <Icon name="phone" size={18} />
                  {hotline}
                </a>
              )
            )}
          </div>
          {(nav.length > 0 || hotline) && (
            <details className="mobile-nav">
              <summary aria-label="Menu chính">
                <Icon name="menu" />
                <Icon name="close" />
              </summary>
              <div className="mobile-panel">
                <SiteMenu items={nav} mobile />
                {quoteHref ? (
                  <a className="button" href={quoteHref}>
                    Báo giá ngay
                  </a>
                ) : (
                  hotline && (
                    <a className="button" href={telHref(hotline)}>
                      <Icon name="phone" />
                      {hotline}
                    </a>
                  )
                )}
              </div>
            </details>
          )}
        </div>
      </header>

      {children}

      <FloatingContact
        contact={contact}
        enabled={shell.contactFAB?.enabled !== false}
      />

      <footer className="footer">
        <div className="container footer-grid">
          <div>
            {/* The same logo and name as the header, on the dark footer. */}
            <div className="brand footer-brand">
              <Brand branding={brand} dark />
            </div>
            {contact.companyName || brand.fullName ? (
              <p className="footer-company">
                {contact.companyName || brand.fullName}
              </p>
            ) : null}
            {brand.slogan ? <p>{brand.slogan}</p> : null}
            {contact.taxCode ? <p>MST: {contact.taxCode}</p> : null}
          </div>
          {(contact.address ||
            hotline ||
            contact.email ||
            contact.workingHours) && (
            <div>
              <h2>Liên hệ</h2>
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
          )}
          {(routes.contact || policies.length > 0 || socials.length > 0) && (
            <div>
              <h2>Thông tin và chính sách</h2>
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
          )}
        </div>
      </footer>
    </div>
  );
}
