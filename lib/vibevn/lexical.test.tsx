import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CategoryIntro,
  ProductSpecifications,
  richField,
} from "@/components/rich-sections";
import { RichText, hasRichText } from "./lexical";
import { videoSrc } from "./lexical-blocks";
import type { Json } from "./payload-client";

type J = { [key: string]: Json };

const text = (value: string, format = 0): J => ({
  type: "text",
  text: value,
  format,
});
const para = (...kids: J[]): J => ({ type: "paragraph", children: kids });
const doc = (...kids: J[]): J => ({
  root: { type: "root", children: kids },
});
const block = (fields: J): J => ({ type: "block", version: 2, fields });
const html = (value: Json) => renderToStaticMarkup(<RichText value={value} />);
const count = (markup: string, needle: string) =>
  markup.split(needle).length - 1;

const photo = (name: string, extra: J = {}): J => ({
  id: name,
  url: `https://cdn.infocom.vn/t/${name}.jpg`,
  alt: `Ảnh ${name}`,
  width: 960,
  height: 1280,
  ...extra,
});

const twoCol = (col1: Json, col2: Json, extra: J = {}): J =>
  doc(block({ blockType: "mediaContent2Col", col1, col2, ...extra }));

describe("media content blocks", () => {
  it("draws two images side by side", () => {
    const out = html(
      twoCol(
        { type: "image", image: photo("a"), caption: "Không miết tay." },
        { type: "image", image: photo("b") },
      ),
    );
    expect(count(out, 'class="vv-mc vv-mc--2"')).toBe(1);
    expect(out).toContain("--vv-mc-cols:2");
    expect(count(out, 'class="vv-mc__figure"')).toBe(2);
    expect(count(out, 'class="vv-mc__frame"')).toBe(2);
    expect(out).toContain("aspect-ratio:4 / 3");
    expect(out).toContain('<figcaption class="vv-mc__caption">Không miết tay.</figcaption>');
    expect(out).toContain('alt="Ảnh a"');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain('decoding="async"');
    expect(out).toContain('sizes="(min-width: 768px) 50vw, 100vw"');
  });

  it("draws an image and a text column with nested rich text", () => {
    const out = html(
      twoCol(
        { type: "image", image: photo("a") },
        {
          type: "text",
          text: doc(
            { type: "heading", tag: "h3", children: [text("Lưu ý")] },
            para(text("Tắt máy ngay", 1)),
          ),
        },
      ),
    );
    expect(count(out, 'class="vv-mc__figure"')).toBe(1);
    expect(count(out, 'class="vv-mc__text"')).toBe(1);
    expect(out).toMatch(
      /class="vv-mc__text"><div class="prose"><h3>.*Lưu ý.*<\/h3><p>.*<strong>Tắt máy ngay<\/strong>/,
    );
  });

  it("uses column defaults: col1 image, col2 text", () => {
    const out = html(
      twoCol({ image: photo("a") }, { text: doc(para(text("Chữ"))) }),
    );
    expect(out).toContain("vv-mc__figure");
    expect(out).toContain("vv-mc__text");
  });

  it("gives each image mode the right attributes", () => {
    const contain = html(twoCol({ type: "image", image: photo("a") }, null));
    expect(contain).toContain("vv-mc__img--contain");
    expect(contain).toContain('class="vv-mc__backdrop"');
    expect(contain).toContain(
      'background-image:url(&quot;https://cdn.infocom.vn/t/a.jpg&quot;)',
    );

    const crop = html(
      twoCol(
        {
          type: "image",
          image: photo("a"),
          imageDisplay: "crop",
          focalPoint: "top",
          frameRatio: "16:9",
        },
        null,
      ),
    );
    expect(crop).toContain("vv-mc__img--cover");
    expect(crop).toContain("object-position:top");
    expect(crop).toContain("aspect-ratio:16 / 9");

    const natural = html(
      twoCol({ type: "image", image: photo("a"), imageDisplay: "natural" }, null),
    );
    expect(natural).toContain("vv-mc__img--natural");
    expect(natural).toContain('width="960"');
    expect(natural).toContain('height="1280"');
    expect(natural).not.toContain("vv-mc__frame");

    const auto = html(
      twoCol(
        {
          type: "image",
          image: { url: "https://cdn.infocom.vn/t/x.jpg" },
          frameRatio: "auto",
        },
        null,
      ),
    );
    expect(auto).toContain("vv-mc__img--natural");
    expect(auto).toContain('width="1600"');
    expect(auto).toContain('height="1200"');
    expect(auto).toContain('alt=""');
  });

  it("builds srcset from media sizes", () => {
    const out = html(
      twoCol(
        {
          type: "image",
          image: photo("a", {
            sizes: {
              thumbnail: { url: "https://cdn.infocom.vn/t/a-300.jpg", width: 300 },
              card_3x2: { url: "https://cdn.infocom.vn/t/a-600.jpg", width: 600 },
              broken: { url: "javascript:alert(1)", width: 900 },
              missing: { url: null },
            },
          }),
        },
        null,
      ),
    );
    expect(out).toContain(
      'srcSet="https://cdn.infocom.vn/t/a-300.jpg 300w, https://cdn.infocom.vn/t/a-600.jpg 600w, https://cdn.infocom.vn/t/a.jpg 960w"',
    );
    expect(out).not.toContain("javascript");
  });

  it("narrows and aligns a block that is not full width", () => {
    const out = html(
      twoCol({ type: "image", image: photo("a") }, null, {
        width: "50",
        align: "right",
      }),
    );
    expect(out).toContain("max-width:50%");
    expect(out).toContain("margin-left:auto;margin-right:0");
    const full = html(
      twoCol({ type: "image", image: photo("a") }, null, { align: "right" }),
    );
    expect(full).not.toContain("max-width");
    expect(full).toContain("margin-left:auto;margin-right:auto");
  });

  it("uses the column count from the block slug", () => {
    const out = html(
      doc(
        block({
          blockType: "mediaContent3Col",
          col1: { type: "image", image: photo("a") },
          col2: { type: "image", image: photo("b") },
          col3: { type: "image", image: photo("c") },
          col4: { type: "image", image: photo("d") },
        }),
      ),
    );
    expect(out).toContain("vv-mc--3");
    expect(count(out, "vv-mc__figure")).toBe(3);
    expect(out).toContain('sizes="(min-width: 768px) 33vw, 100vw"');
  });

  it("skips what it cannot draw, without throwing", () => {
    // depth 0: the image is only an id.
    expect(html(twoCol({ type: "image", image: "6b2390f5" }, null))).toBe(
      '<div class="prose"></div>',
    );
    // A bad URL drops the cell, the good one stays.
    const mixed = html(
      twoCol(
        { type: "image", image: { url: "javascript:alert(1)" } },
        { type: "image", image: photo("b") },
      ),
    );
    expect(count(mixed, "vv-mc__figure")).toBe(1);
    expect(mixed).not.toContain("javascript");
    expect(html(twoCol({ type: "image", image: { url: "data:x" } }, null))).not.toContain("img");
    // An empty text column is dropped.
    expect(
      html(twoCol(null, { type: "text", text: doc(para(text("  "))) })),
    ).not.toContain("vv-mc");
    // Unknown and broken blocks.
    expect(html(doc(block({ blockType: "contactForm" })))).toBe(
      '<div class="prose"></div>',
    );
    expect(html(doc({ type: "block" }))).toBe('<div class="prose"></div>');
    expect(html(doc(block({ blockType: "mediaContent2Col" })))).toBe(
      '<div class="prose"></div>',
    );
  });

  it("keeps text around a block", () => {
    const out = html(
      doc(
        para(text("Trước")),
        block({
          blockType: "mediaContent1Col",
          col1: { type: "image", image: photo("a") },
        }),
        para(text("Sau")),
      ),
    );
    expect(out).toMatch(/Trước.*vv-mc--1.*Sau/);
  });
});

describe("video embed", () => {
  it("turns links and embed codes into player URLs", () => {
    expect(videoSrc("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0",
    );
    expect(videoSrc("https://youtube.com/shorts/abcdefghijk?feature=share")).toBe(
      "https://www.youtube.com/embed/abcdefghijk?rel=0",
    );
    expect(videoSrc("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0",
    );
    expect(
      videoSrc(
        '<iframe width="560" src="https://www.youtube.com/embed/dQw4w9WgXcQ?si=x" allowfullscreen></iframe>',
      ),
    ).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0");
    expect(
      videoSrc("https://www.tiktok.com/@shop/video/7312345678901234567"),
    ).toBe(
      "https://www.tiktok.com/player/v1/7312345678901234567?rel=0&description=0&music_info=0",
    );
    expect(
      videoSrc(
        '<blockquote class="tiktok-embed" cite="x" data-video-id="7312345678901234567"></blockquote>',
        "tiktok",
      ),
    ).toContain("/player/v1/7312345678901234567");
    const fb = "https://www.facebook.com/shop/videos/123456789/";
    expect(videoSrc(fb)).toBe(
      `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fb)}&width=auto&show_text=false`,
    );
    expect(
      videoSrc(
        `<iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fb)}&show_text=0"></iframe>`,
      ),
    ).toContain(`href=${encodeURIComponent(fb)}&width=auto`);
  });

  it("rebuilds iframes only on known hosts", () => {
    expect(
      videoSrc('<iframe src="https://player.vimeo.com/video/123" frameborder="0"></iframe>'),
    ).toBe("https://player.vimeo.com/video/123");
    expect(
      videoSrc('<iframe src="https://www.google.com/maps/embed?pb=1"></iframe>'),
    ).toBe("https://www.google.com/maps/embed?pb=1");
    expect(videoSrc('<iframe src="https://evil.example/x"></iframe>')).toBeUndefined();
    expect(videoSrc('<iframe src="http://player.vimeo.com/video/1"></iframe>')).toBeUndefined();
    expect(videoSrc('<iframe src="https://www.google.com/search?q=1"></iframe>')).toBeUndefined();
    expect(videoSrc('<iframe src="https://vimeo.com.evil.io/x"></iframe>')).toBeUndefined();
    expect(videoSrc('<script>alert(1)</script>')).toBeUndefined();
    expect(videoSrc("https://example.com/video.mp4")).toBeUndefined();
  });

  it("draws the figure with ratio and caption", () => {
    const out = html(
      doc(
        block({
          blockType: "videoEmbed",
          platform: "auto",
          urlOrCode: "https://youtu.be/dQw4w9WgXcQ",
          caption: "Hướng dẫn",
          aspectRatio: "aspect-[9/16]",
        }),
      ),
    );
    expect(out).toContain('class="vv-video"');
    expect(out).toContain("vv-video__frame--portrait");
    expect(out).toContain("aspect-ratio:9 / 16");
    expect(out).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0"');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain('allowFullScreen=""');
    expect(out).toContain('<figcaption class="vv-video__caption">Hướng dẫn</figcaption>');
  });

  it("drops a raw script or unknown iframe", () => {
    for (const urlOrCode of [
      "<script>alert(1)</script>",
      '<iframe src="https://evil.example/x"></iframe>',
      "",
    ])
      expect(html(doc(block({ blockType: "videoEmbed", urlOrCode })))).toBe(
        '<div class="prose"></div>',
      );
  });
});

describe("text nodes", () => {
  it("keeps alignment on paragraphs, headings, list items and quotes", () => {
    const out = html(
      doc(
        { type: "paragraph", format: "center", children: [text("Giữa")] },
        { type: "heading", tag: "h1", format: "right", children: [text("Phải")] },
        {
          type: "list",
          listType: "bullet",
          children: [{ type: "listitem", format: "justify", children: [text("Đều")] }],
        },
        { type: "quote", format: "center", children: [text("Trích")] },
        { type: "paragraph", format: "left", children: [text("Trái")] },
      ),
    );
    expect(out).toContain('<p style="text-align:center">');
    expect(out).toContain('<h2 style="text-align:right">');
    expect(out).toContain('<li style="text-align:justify">');
    expect(out).toContain('<blockquote style="text-align:center">');
    expect(out).toContain("<p><span>Trái</span></p>");
  });

  it("draws tables with header cells and spans", () => {
    const cell = (value: string, extra: J = {}): J => ({
      type: "tablecell",
      headerState: 0,
      children: [para(text(value))],
      ...extra,
    });
    const out = html(
      doc({
        type: "table",
        children: [
          {
            type: "tablerow",
            children: [
              cell("Thông số", { headerState: 1 }),
              cell("Giá trị", { headerState: 3 }),
              cell("Cột", { headerState: 2 }),
            ],
          },
          {
            type: "tablerow",
            children: [cell("Pin", { colSpan: 2 }), cell("5000", { rowSpan: 1 })],
          },
        ],
      }),
    );
    expect(out).toContain('<div class="vv-table" style="overflow-x:auto"><table><tbody>');
    expect(count(out, "<th")).toBe(2);
    expect(count(out, "<td")).toBe(3);
    expect(out).toContain('<td colSpan="2">');
    expect(out).not.toContain("rowSpan");
  });

  it("formats sub, sup and line breaks", () => {
    const out = html(doc(para(text("H", 0), text("2", 32), text("m", 0), text("3", 64), text("a\nb"))));
    expect(out).toContain("<sub>2</sub>");
    expect(out).toContain("<sup>3</sup>");
    expect(out).toContain("a<br/>b");
  });

  it("wraps captioned uploads in a figure", () => {
    const out = html(
      doc(
        {
          type: "upload",
          value: { url: "https://cdn.infocom.vn/t/a.jpg", alt: "A" },
          fields: { caption: "Chú thích" },
        },
        { type: "upload", value: { url: "https://cdn.infocom.vn/t/b.jpg" } },
        { type: "upload", value: { url: "javascript:alert(1)" } },
      ),
    );
    expect(out).toContain(
      '<figure class="vv-figure"><img src="https://cdn.infocom.vn/t/a.jpg" alt="A" loading="lazy" decoding="async"/><figcaption>Chú thích</figcaption></figure>',
    );
    expect(out).toContain('<img src="https://cdn.infocom.vn/t/b.jpg" alt=""');
    expect(out).not.toContain("javascript");
  });

  it("keeps the old safety rules", () => {
    const out = html(
      doc(
        { type: "heading", tag: "h1", children: [text("Tiêu đề")] },
        para({
          type: "link",
          fields: { url: "javascript:alert(1)" },
          children: [text("x")],
        }),
        { type: "html", html: "<script>alert(1)</script>" },
      ),
    );
    expect(out).toContain("<h2>");
    expect(out).not.toContain("<h1");
    expect(out).not.toContain("javascript");
    expect(out).not.toContain("<script");
  });

  it("tells whether a field has something to show", () => {
    expect(hasRichText(undefined)).toBe(false);
    expect(hasRichText(doc(para(text(" "))))).toBe(false);
    expect(hasRichText(doc(para(text("Có"))))).toBe(true);
    expect(hasRichText(doc(block({ blockType: "videoEmbed" })))).toBe(true);
  });
});

describe("fields shown on their own", () => {
  it("product specifications: heading + text when filled, nothing when empty", () => {
    const filled = renderToStaticMarkup(
      <ProductSpecifications
        value={richField({ specifications: doc(para(text("Pin 5000mAh"))) }, "specifications")}
      />,
    );
    expect(filled).toContain('<section class="product-specifications"><h2>Thông số kỹ thuật</h2>');
    expect(filled).toContain("Pin 5000mAh");
    for (const value of [undefined, null, doc(), doc(para(text("")))])
      expect(
        renderToStaticMarkup(<ProductSpecifications value={value as Json} />),
      ).toBe("");
    expect(richField(undefined, "specifications")).toBeUndefined();
  });

  it("category intro: text when filled, nothing when empty", () => {
    expect(
      renderToStaticMarkup(<CategoryIntro value={doc(para(text("Giới thiệu danh mục")))} />),
    ).toContain('<section class="category-intro"><div class="prose">');
    expect(renderToStaticMarkup(<CategoryIntro value={undefined} />)).toBe("");
    expect(renderToStaticMarkup(<CategoryIntro value={doc(para())} />)).toBe("");
  });
});
