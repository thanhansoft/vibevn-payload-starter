import { Icon } from "@/components/icon";
import { here, t } from "@/lib/vibevn/request-language";

// One breadcrumb trail for every sub page (same look everywhere), with the
// matching schema.org BreadcrumbList for search engines.
export interface Crumb {
  label: string;
  // Absent on the last crumb (the current page).
  href?: string;
}

export function Breadcrumbs({
  items,
  siteUrl,
}: {
  items: Crumb[];
  siteUrl: string;
}) {
  const text = t();
  const trail: Crumb[] = [{ label: text.home, href: here("/") }, ...items];
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.href ? { item: `${siteUrl}${crumb.href}` } : {}),
    })),
  };
  return (
    <nav className="breadcrumbs" aria-label={text.breadcrumbs}>
      <ol role="list">
        {trail.map((crumb, index) => (
          <li key={`${index}-${crumb.label}`}>
            {index > 0 && <Icon name="chevron" />}
            {crumb.href && index < trail.length - 1 ? (
              <a href={crumb.href}>{crumb.label}</a>
            ) : (
              <span aria-current="page">{crumb.label}</span>
            )}
          </li>
        ))}
      </ol>
      <script
        type="application/ld+json"
        // JSON only; "<" escaped so text cannot close the script tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
    </nav>
  );
}
