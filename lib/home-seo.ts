// Home page SEO, from what Payload returns on each request (nothing fixed in
// the template): the H1 is the business name, placed in the first "features"
// block (about) of the home page, else in the hero; the title and the
// description come from the page's SEO tab, or are made from the name, the
// search keywords (custom-data) and the about text when that tab is empty or
// still holds Payload's own "Trang chủ".

type Block = { blockType?: string; [key: string]: unknown };

const rec = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const fold = (text: string) => oneLine(text).toLocaleLowerCase("vi");

// The page name Payload gives a new home page in each language: a title that
// is only this says nothing about the business.
const homeNames = new Set([
  "trang chủ",
  "trang chu",
  "home",
  "home page",
  "homepage",
  "홈",
  "메인",
  "首页",
  "ホーム",
]);

export function isPlaceholderTitle(title: string | undefined): boolean {
  const text = fold(title ?? "").replace(/^[\s|–-]+|[\s|–-]+$/g, "");
  return !text || homeNames.has(text);
}

// Where the home page's H1 goes: the first features block that shows (it
// needs a title or a text), else the first hero with a slide, else nowhere
// (the page draws a hidden H1).
export function brandHeadingPlace(
  blocks: Block[],
): { kind: "about" | "hero"; index: number } | undefined {
  const about = blocks.findIndex((block) => {
    if (block.blockType !== "features") return false;
    const content = rec(block.content);
    return !!(str(content.title) || str(content.description));
  });
  if (about >= 0) return { kind: "about", index: about };
  const hero = blocks.findIndex(
    (block) =>
      block.blockType === "hero" &&
      Array.isArray(block.slides) &&
      block.slides.some((slide) => str(rec(slide).headline)),
  );
  return hero >= 0 ? { kind: "hero", index: hero } : undefined;
}

// The business name the home page's H1 shows, and every spelling of it
// (taken out of the old block title shown under the H1).
export type Brand = { name: string; names: string[] };

// The home page's blocks with the H1 block marked (field "brandHeading"),
// so the block's own component draws it wherever the template puts it.
export function withBrand<T extends Block>(blocks: T[], brand: Brand): T[] {
  const place = brandHeadingPlace(blocks);
  return place
    ? blocks.map((block, index) =>
        index === place.index ? { ...block, brandHeading: brand } : block,
      )
    : blocks;
}

// The mark withBrand left on a block, if any.
export function brandOf(block: unknown): Brand | undefined {
  const brand = rec(rec(block).brandHeading);
  const name = str(brand.name);
  return name
    ? {
        name,
        names: Array.isArray(brand.names)
          ? brand.names.filter((item): item is string => typeof item === "string")
          : [name],
      }
    : undefined;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const capital = (text: string) =>
  text ? text.charAt(0).toLocaleUpperCase("vi") + text.slice(1) : text;

// The block's old title under the H1: the business name taken out, since
// the H1 right above already says it ("ULTRATEK uy tín và chuyên nghiệp" →
// "Uy tín và chuyên nghiệp"). Empty when nothing else is left.
export function subtitleWithoutName(title: string, names: string[]): string {
  let text = oneLine(title);
  for (const name of names.map(oneLine).filter(Boolean).sort((a, b) => b.length - a.length)) {
    text = text.replace(new RegExp(escape(name), "giu"), " ");
  }
  text = oneLine(text).replace(/^[\s,.:;|–—-]+|[\s,:;|–—-]+$/g, "");
  if (text === oneLine(title)) return text;
  // A name cut from the middle can leave a word that joined it.
  text = text.replace(/^(là|của|tại|with|at|of|is)\s+/iu, "");
  // One short word left ("Về …"): it reads as a fragment.
  if (!/\s/.test(text) && text.length <= 4) return "";
  return /[\p{L}\p{N}]/u.test(text) ? capital(text) : "";
}

// The province or city at the end of an address ("…, Thành phố Hải Phòng" →
// "Hải Phòng"), without the country.
export function areaOf(address: string | undefined): string {
  const parts = oneLine(address ?? "")
    .split(/\s*,\s*/)
    .filter(Boolean)
    .filter((part) => !/^(việt nam|viet nam|vietnam|vn)$/i.test(part))
    .filter((part) => !/^\d[\d\s-]*$/.test(part));
  const last = parts.at(-1) ?? "";
  return last
    .replace(/^(thành phố|tp\.?|tỉnh|t\.)\s*/i, "")
    .replace(/\s+\d{5,6}$/, "")
    .trim();
}

const TITLE_MAX = 60;

// "<Tên> – <ngành>", at most 60 characters: the first keyword that fits and
// does not repeat the name, then the short name with one, then the name.
export function homeTitle(
  name: string,
  keywords: string[],
  shortName = "",
): string {
  const words = keywords.map(oneLine).filter(Boolean);
  for (const brand of [oneLine(name), oneLine(shortName)].filter(Boolean)) {
    for (const word of words) {
      if (fold(brand).includes(fold(word))) continue;
      const title = `${brand} – ${capital(word)}`;
      if (title.length <= TITLE_MAX) return title;
    }
  }
  return oneLine(name) || oneLine(shortName);
}

const DESC_MIN = 140;
const DESC_MAX = 160;

const sentencesOf = (text: string) =>
  oneLine(text)
    .split(/(?<=[.!?…])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

// Cut at a word boundary to at most max characters, ending with a full stop
// or an ellipsis.
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const end = cut.lastIndexOf(" ");
  return `${(end > 40 ? cut.slice(0, end) : cut).replace(/[\s,;:–-]+$/, "")}…`;
}

// 140–160 characters naming the business, its trade, services and area:
// the about text's first sentences, then the services and the area when
// they are not in it yet. Shorter only when Payload holds too little text.
export function homeDescription({
  name,
  text,
  keywords,
  area = "",
  locale = "vi",
}: {
  name: string;
  text: string;
  keywords: string[];
  area?: string;
  locale?: string;
}): string {
  const vi = locale === "vi";
  const brand = oneLine(name);
  const sentences = sentencesOf(text);
  let out = "";
  let used = 0;
  for (const sentence of sentences) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (out && next.length > DESC_MAX) break;
    out = next;
    used++;
  }
  if (brand && !fold(out).includes(fold(brand)))
    out = out ? `${brand}: ${out}` : brand;
  // Services and area in one sentence, as many services as fit: never cut
  // in the middle of a name the way a plain clip would.
  if (out.length < DESC_MIN) {
    const services = keywords
      .map(oneLine)
      .filter((word) => word && !fold(out).includes(fold(word)))
      .slice(0, 3);
    const place = area && !fold(out).includes(fold(area)) ? area : "";
    const stem = out.replace(/[.!?…]$/, "");
    const tries: string[] = [];
    for (let count = services.length; count >= 0; count--) {
      const list = services.slice(0, count).join(", ");
      for (const at of place ? [place, ""] : [""]) {
        if (!list && !at) continue;
        tries.push(
          list
            ? `${vi ? "Dịch vụ" : "Services"}: ${list}${at ? (vi ? ` tại ${at}` : ` in ${at}`) : ""}.`
            : vi
              ? `Phục vụ khách hàng tại ${at}.`
              : `Serving customers in ${at}.`,
        );
      }
    }
    const fitting = tries
      .map((part) => `${stem}. ${part}`)
      .filter((text) => text.length <= DESC_MAX);
    out = fitting.find((text) => text.length >= DESC_MIN) ?? fitting[0] ?? out;
  }
  // Still short with nothing else to add: run on into the next sentence.
  if (out.length < DESC_MIN && used < sentences.length)
    out = clip(`${out} ${sentences[used]}`, DESC_MAX);
  return clip(out, DESC_MAX);
}

// The about text Payload shows on the home page: the first features block's
// text, else the template's about text in custom-data, else the hero's.
export function homeText(blocks: Block[], fallbacks: string[]): string {
  const place = brandHeadingPlace(blocks);
  const block = place?.kind === "about" ? blocks[place.index] : undefined;
  const fromBlock = block ? str(rec(block.content).description) : "";
  return fromBlock || fallbacks.map(str).find(Boolean) || "";
}
