// Draws a page's Payload blocks in their order. Field names are Payload's
// (docs/partners/payload-blocks-mapping.md); images may be the template's own
// paths or Payload media objects ({ url }). Unknown blocks are skipped.
import {
  About,
  Audience,
  Cta,
  Faq,
  Features,
  PersonSpotlight,
  Process,
  SectionHead,
  Stats,
  Testimonials,
} from "@/components/blocks";
import { DynamicForm } from "@/components/dynamic-form";
import { HeroSlider, type HeroSlide } from "@/components/hero-slider";
import { Icon } from "@/components/icon";
import { Cards } from "@/components/sections";
import type { PageBlock } from "@/lib/blocks";
import {
  formFromBlock,
  imageUrl,
  loadForm,
  resolveLink,
  telHref,
  type SiteData,
} from "@/lib/data";
import { RichText } from "@/lib/vibevn/lexical";
import { brandOf } from "@/lib/home-seo";

const str = (value: unknown) => (typeof value === "string" ? value : "");
const arr = (value: unknown): Record<string, any>[] =>
  Array.isArray(value)
    ? value.filter((item) => item && typeof item === "object")
    : [];
const limitOf = (value: unknown, fallback: number, max: number) =>
  Math.max(
    1,
    Math.min(
      max,
      Math.round(typeof value === "number" ? value : fallback) || fallback,
    ),
  );

// Payload list filters: latest, featured, best_seller.
function filterOf(type: unknown) {
  if (type === "featured") return { isFeatured: { equals: true } };
  if (type === "best_seller") return { isBestSeller: { equals: true } };
  return undefined;
}

async function ListBlock({
  block,
  data,
  module,
}: {
  block: PageBlock;
  data: SiteData;
  module: "services" | "products" | "news" | "videos" | "projects";
}) {
  const base = data.routes[module];
  if (!base) return null;
  const { client, site } = data;
  const spec = {
    services: { collection: "services", sort: "sort", fallback: 6 },
    products: { collection: "products", sort: "-createdAt", fallback: 8 },
    news: { collection: "news-posts", sort: "-publishedDate", fallback: 3 },
    videos: { collection: "videos", sort: "-publishedDate", fallback: 3 },
    projects: { collection: "projects", sort: "-publishedDate", fallback: 4 },
  }[module];
  const limit = limitOf(block.limit, spec.fallback, 12);
  const where =
    module === "services"
      ? undefined
      : module !== "products" && block.filterType === "featured"
        ? { isFeatured: { equals: true } }
        : module === "products"
          ? filterOf(block.filterType)
          : undefined;
  const latest = () =>
    client.find(spec.collection, {
      sort: spec.sort,
      limit,
      locale: site.locale,
    });
  const list = where
    ? await client
        .find(spec.collection, {
          where,
          sort: spec.sort,
          limit,
          locale: site.locale,
        })
        // A filter with nothing in it yet shows the latest instead.
        .then((result) => (result?.docs.length ? result : latest()))
        .catch(() => null)
    : await latest().catch(() => null);
  if (!list?.docs.length) return null;
  return (
    <section
      className={module === "products" ? "section band" : "section"}
      key={block.id}
    >
      <div className="container">
        <SectionHead
          tagline={str(block.tagline)}
          title={str(block.title)}
          description={str(block.description)}
          action={
            <a className="text-link" href={`/${base}`}>
              Xem tất cả <Icon name="arrow" size={18} />
            </a>
          }
        />
        <Cards
          docs={list.docs}
          base={base}
          showPrice={module === "products"}
          showDate={module === "news"}
          video={module === "videos"}
        />
      </div>
    </section>
  );
}

async function ContactBlock({
  block,
  data,
}: {
  block: PageBlock;
  data: SiteData;
}) {
  if (!data.routes.contact) return null;
  const hotline = data.contact.hotline || data.contact.phone;
  // The block's own fields, else the contact page's form.
  const form = arr(block.formFields).length
    ? formFromBlock(block)
    : await loadForm(data, "contact");
  return (
    <section className="section" id="lien-he">
      <div className="container split contact-panel">
        <div>
          {str(block.title) && <h2>{str(block.title)}</h2>}
          {str(block.description) && <p>{str(block.description)}</p>}
          {hotline && (
            <a className="button ghost" href={telHref(hotline)}>
              <Icon name="phone" size={18} /> Gọi {hotline}
            </a>
          )}
        </div>
        <DynamicForm
          form={form}
          kind="contact"
          {...(data.contact.successTitle
            ? { success: data.contact.successTitle }
            : {})}
          {...(data.contact.errorMsg ? { failure: data.contact.errorMsg } : {})}
        />
      </div>
    </section>
  );
}

function Block({
  block,
  data,
  aboutHref,
}: {
  block: PageBlock;
  data: SiteData;
  aboutHref?: string;
}) {
  const link = (value: unknown) => resolveLink(str(value), data.routes, data.moduleOf, data.site.prefix);
  switch (block.blockType) {
    case "hero": {
      const slides: HeroSlide[] = arr(block.slides)
        .filter((slide) => str(slide.headline))
        .map((slide) => ({
          badge: str(slide.badge),
          headline: str(slide.headline),
          highlight: str(slide.highlight),
          headline2: str(slide.headline2),
          description: str(slide.description),
          ...(imageUrl(slide.image) ? { image: imageUrl(slide.image)! } : {}),
          specs: arr(slide.specs)
            .map((spec) => str(spec.text))
            .filter(Boolean),
          actions: [
            { href: link(slide.link), label: str(slide.ctaText) },
            { href: link(slide.link2), label: str(slide.ctaText2) },
          ].filter(
            (action): action is { href: string; label: string } =>
              !!action.href && !!action.label,
          ),
        }));
      return <HeroSlider
          brand={brandOf(block)?.name} slides={slides} />;
    }
    case "stats":
      return (
        <Stats
          stats={{
            show: true,
            items: arr(block.items).map((item) => ({
              icon: str(item.icon),
              value: str(item.value),
              label: str(item.label),
            })),
          }}
        />
      );
    case "featuresList":
      return block.compact ? (
        <Audience
          block={{
            tagline: str(block.tagline),
            title: str(block.title),
            items: arr(block.items).map((item) => ({ label: str(item.title) })),
          }}
        />
      ) : (
        <Features
          block={{
            tagline: str(block.tagline),
            title: str(block.title),
            description: str(block.description),
            items: arr(block.items).map((item) => ({
              icon: str(item.icon),
              title: str(item.title),
              desc: str(item.desc),
            })),
          }}
        />
      );
    case "features": {
      const content = (block.content ?? {}) as Record<string, unknown>;
      const badge = block.floatingBadge ?? {};
      return (
        <About
          brand={brandOf(block)}
          block={{
            tagline: str(content.tagline),
            title: str(content.title),
            description: str(content.description),
            image: imageUrl(arr(block.images)[0]?.image) ?? "",
            badgeText: badge.show
              ? [str(badge.line1), str(badge.line2)].filter(Boolean).join(" · ")
              : "",
          }}
          {...(aboutHref && block.aboutLink !== false
            ? { href: aboutHref }
            : {})}
        />
      );
    }
    case "personSpotlight": {
      const buttons = block.contactButtons ?? {};
      return (
        <PersonSpotlight
          block={{
            show: true,
            tagline: str(block.tagline),
            title: str(block.title),
            avatarImage: imageUrl(block.avatarImage) ?? "",
            name: str(block.name),
            role: str(block.role),
            roleSub: str(block.roleSub),
            quote: str(block.quote),
            badges: arr(block.badges).map((badge) => ({
              icon: str(badge.icon),
              title: str(badge.title),
            })),
            commitmentsTitle: str(block.commitmentsTitle),
            commitments: arr(block.commitments).map((item) => ({
              title: str(item.title),
              desc: str(item.desc),
            })),
            buttonText: str(buttons.customButtonText),
            buttonLink: str(buttons.customButtonLink),
          }}
          {...(link(buttons.customButtonLink)
            ? { href: link(buttons.customButtonLink)! }
            : {})}
        />
      );
    }
    case "timeline":
      return (
        <Process
          block={{
            tagline: str(block.tagline),
            title: str(block.headline),
            items: arr(block.milestones).map((item) => ({
              title: str(item.title),
              desc: str(item.content),
            })),
          }}
        />
      );
    case "testimonials":
      return (
        <Testimonials
          block={{
            show: true,
            tagline: str(block.tagline),
            title: str(block.title),
            items: arr(block.items).map((item) => ({
              rating: typeof item.rating === "number" ? item.rating : 5,
              content: str(item.content),
              authorName: str(item.authorName),
              authorRole: str(item.authorRole),
              avatar: imageUrl(item.avatar) ?? null,
            })),
          }}
        />
      );
    case "faq":
      return (
        <Faq
          block={{
            tagline: str(block.tagline),
            title: str(block.title),
            items: arr(block.items).map((item) => ({
              question: str(item.question),
              answer: str(item.answer),
            })),
          }}
        />
      );
    case "cta": {
      const links = arr(block.links).filter(
        (item) => str(item.label) && link(item.url),
      );
      const primary = links.find((item) => item.type === "primary") ?? links[0];
      const secondary = links.find((item) => item !== primary);
      return (
        <Cta
          block={{
            tagline: str(block.tagline),
            headline: str(block.headline),
            highlight: str(block.highlight),
            headline2: str(block.headline2),
            description: str(block.description),
            primaryLabel: str(primary?.label),
            primaryLink: str(primary?.url),
            secondaryLabel: str(secondary?.label),
            secondaryLink: str(secondary?.url),
          }}
          {...(primary ? { primary: link(primary.url)! } : {})}
          {...(secondary ? { secondary: link(secondary.url)! } : {})}
        />
      );
    }
    case "serviceList":
      return <ListBlock block={block} data={data} module="services" />;
    case "productList":
      return <ListBlock block={block} data={data} module="products" />;
    case "newsList":
      return <ListBlock block={block} data={data} module="news" />;
    case "videoList":
      return <ListBlock block={block} data={data} module="videos" />;
    case "projectList":
      return <ListBlock block={block} data={data} module="projects" />;
    case "contactForm":
      return <ContactBlock block={block} data={data} />;
    case "richText":
      return block.content ? (
        <section className="section">
          <div className="container narrow article">
            <RichText value={block.content} />
          </div>
        </section>
      ) : null;
    default:
      return null;
  }
}

export function PageBlocks({
  blocks,
  data,
  aboutHref,
}: {
  blocks: PageBlock[];
  data: SiteData;
  aboutHref?: string;
}) {
  return (
    <>
      {blocks.map((block, index) => (
        <Block
          key={`${block.blockType}-${block.id ?? index}`}
          block={block}
          data={data}
          {...(aboutHref ? { aboutHref } : {})}
        />
      ))}
    </>
  );
}
