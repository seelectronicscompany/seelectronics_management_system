import {
  isOwnImageKey,
  type BlockOf,
  type SiteBlock,
  type SiteContact,
  type SiteFooter,
  type SiteHero,
  type SiteTheme,
  type SiteTopbar,
} from "./types";

// ---------------------------------------------------------------------------
// Page Builder — public HTML renderer.
//
// Produces ONE self-contained HTML document (inline <style>, no client JS, no
// /_next assets) so the page also works when fetched through the reverse proxy
// on the main site (seelectronicsbd.com/page/<slug> -> admin.../p/<slug>).
// Every image URL is absolute (mediaBase). Pure: used by the route handler AND
// by the admin editor's live preview (iframe srcDoc).
//
// Every piece of user text goes through esc()/fmt(); colours are validated hex
// values; links/images go through safeHref()/imageUrl().
// ---------------------------------------------------------------------------

export type RenderablePage = {
  slug: string;
  title: string;
  description?: string | null;
  theme: SiteTheme;
  topbar: SiteTopbar;
  hero: SiteHero;
  blocks: SiteBlock[];
  footer: SiteFooter;
  contact: SiteContact;
};

export type RenderOptions = {
  /** Absolute origin that serves uploaded images (/api/page-media/...), e.g. https://admin.seelectronicsbd.com */
  mediaBase: string;
  /** Public canonical URL of this page (og:url / canonical). */
  canonicalUrl?: string;
  /** Show the "draft" strip (admin viewing an unpublished page). */
  draftNotice?: boolean;
  /** Editor preview: no canonical/og tags needed. */
  preview?: boolean;
};

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

/** Escape, then **bold** -> <b>, new line -> <br>. */
const fmt = (v: unknown) =>
  esc(v)
    .replace(/\*\*([^*\n]+?)\*\*/g, "<b>$1</b>")
    .replace(/\n/g, "<br>");

const HEX = /^#[0-9a-fA-F]{6}$/;
const hex = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v : fallback);

/** Only http(s), tel:, mailto:, in-page (#x) and same-site (/x) links. */
export function safeHref(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^(https?:\/\/|tel:|mailto:)[^\s<>"']+$/i.test(s)) return s;
  if (/^#[A-Za-z0-9_-]+$/.test(s)) return s;
  if (/^\/(?!\/)[^\s<>"']*$/.test(s)) return s;
  return "";
}

/** Uploaded key -> absolute media URL; https URL as-is; "/x" -> mediaBase + /x. */
export function imageUrl(v: unknown, mediaBase: string): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const base = mediaBase.replace(/\/+$/, "");
  if (isOwnImageKey(s)) return `${base}/api/page-media/${s}`;
  if (/^https?:\/\/[^\s<>"'()]+$/i.test(s)) return s;
  if (/^\/(?!\/)[^\s<>"'()]*$/.test(s)) return `${base}${s}`;
  return "";
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bnNum = (n: number) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

const telHref = (phone: string) => (phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "");

// ------------------------------- CSS ---------------------------------------

function themeVars(t: SiteTheme, hero: SiteHero) {
  const v: Record<string, string> = {
    "--green": hex(t.primary, "#0867b2"),
    "--deep": hex(t.deep, "#073b78"),
    "--orange": hex(t.accent, "#168bd0"),
    "--lime": hex(t.light, "#dcecff"),
    "--ink": hex(t.ink, "#173329"),
    "--muted": hex(t.muted, "#66766f"),
    "--heading": hex(t.heading, "#143d2c"),
    "--body1": hex(t.bodyFrom, "#061b45"),
    "--body2": hex(t.bodyVia, "#0b3978"),
    "--body3": hex(t.bodyTo, "#0876a8"),
    "--top1": hex(t.topbarFrom, "#061b45"),
    "--top2": hex(t.topbarVia, "#075da1"),
    "--top3": hex(t.topbarTo, "#0787b8"),
    "--card1": hex(t.heroCardFrom, "#0867b2"),
    "--card2": hex(t.heroCardTo, "#073b78"),
    "--hl": hex(t.heroHighlight, "#bfe1ff"),
    "--tile": hex(t.tileBg, "#fafdff"),
    "--tileb": hex(t.tileBorder, "#d4e4f5"),
    "--band": hex(t.bandBg, "#062b65"),
    "--bandt": hex(t.bandText, "#ffffff"),
    "--foot": hex(t.footerBg, "#062653"),
    "--foott": hex(t.footerText, "#d4e9dc"),
    "--herobg": hex(hero.bg, "#06285f"),
  };
  return `:root{${Object.entries(v)
    .map(([k, c]) => `${k}:${c}`)
    .join(";")}}`;
}

// Ported from the client's design (ips-care) with colours moved to variables.
const BASE_CSS = `
*{box-sizing:border-box}body{margin:0;background:linear-gradient(145deg,var(--body1) 0%,var(--body2) 42%,var(--body3) 100%);background-attachment:fixed;color:var(--ink);font-family:'Hind Siliguri',sans-serif}
img{max-width:100%}
.page{max-width:560px;margin:auto;background:var(--lime);background:linear-gradient(180deg,color-mix(in srgb,var(--lime) 55%,#fff) 0%,var(--lime) 48%,color-mix(in srgb,var(--lime) 45%,#fff) 100%);min-height:100vh;box-shadow:0 0 35px #001a3d30}
.topbar{height:58px;padding:0 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid #ffffff22;background:linear-gradient(105deg,var(--top1),var(--top2) 58%,var(--top3));position:sticky;top:0;z-index:5}
.brand{display:flex;align-items:center;gap:9px;font-weight:800;color:#fff;font-size:18px;text-decoration:none;min-width:0}.logo{flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:#ffffff20;color:white;border:1px solid #ffffff55;display:grid;place-items:center;font-weight:800;overflow:hidden}.logo img{width:100%;height:100%;object-fit:cover}
.top-tag{font-size:11px;color:#fff;background:#ffffff20;border:1px solid #ffffff55;padding:5px 9px;border-radius:20px;font-weight:700;white-space:nowrap}
.hero{position:relative;overflow:hidden;color:#fff;min-height:360px;padding:16px 12px 14px;display:flex;flex-direction:column;gap:12px;background:linear-gradient(125deg,var(--herobg),var(--orange))}
.hero.has-photo{background:var(--herobg)}
.hero:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;z-index:2;background:linear-gradient(90deg,var(--orange) 0 34%,var(--lime) 34% 66%,var(--green) 66%)}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#061b4533 0%,#061b4500 40%,#061b4566 100%)}
.hero>*{position:relative;z-index:1}
.hero>.hero-photo{position:absolute;z-index:0;inset:0;background-repeat:no-repeat;background-size:cover}
.hero-photo.side-right{left:28%;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 45%);mask-image:linear-gradient(90deg,transparent 0,#000 45%)}
.hero-photo.side-left{right:28%;-webkit-mask-image:linear-gradient(270deg,transparent 0,#000 45%);mask-image:linear-gradient(270deg,transparent 0,#000 45%)}
.hero-flag{align-self:flex-start;display:inline-flex;align-items:center;gap:7px;background:#fff;color:var(--deep);font-size:11px;font-weight:700;padding:4px 11px 4px 5px;border-radius:20px;box-shadow:0 2px 8px #00153a33}
.hero-flag i{width:20px;height:13px;border-radius:2px;background:linear-gradient(90deg,var(--green) 0 60%,var(--orange) 60%)}
.hero-row{display:flex;align-items:flex-end;gap:9px;margin-top:auto}
.hero-card{flex:1 1 auto;min-width:0;background:linear-gradient(160deg,var(--card1),var(--card2));border:1px solid #ffffff2e;border-radius:10px;padding:14px 14px 13px;box-shadow:0 10px 26px #00153a59}
.eyebrow{font-size:11px;color:#cbe8ff;font-weight:700;letter-spacing:.4px}
.hero h1{font-size:22px;line-height:1.45;margin:5px 0 4px;font-weight:700}
.hero-big{display:block;font-size:44px;line-height:1.4;font-weight:800;color:var(--hl);letter-spacing:-.5px;margin:6px 0 8px;text-shadow:0 2px 0 #00285a55}
.hero p{font-size:11.5px;line-height:1.6;color:#e3f1ff;margin:0}
.hero-list{flex:0 0 118px;list-style:none;margin:0;padding:9px 10px;background:#ffffffe6;border-radius:8px;box-shadow:0 6px 18px #00153a40;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.hero-list li{margin:0}
.hero-list a,.hero-list span{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#173b63;text-decoration:none;line-height:1.35;padding:3px 0}
.hero-list a:hover{color:var(--green)}
.hero-list i{flex:0 0 8px;height:8px;border-radius:2px}
.hero-pill{align-self:flex-start;display:inline-block;background:var(--orange);padding:5px 12px;border-radius:20px;font-weight:700;font-size:11.5px;color:#fff;box-shadow:0 3px 10px #00153a44}
@media(min-width:440px){.hero{min-height:390px;padding:18px 16px 16px}.hero h1{font-size:25px}.hero-big{font-size:52px}.hero p{font-size:12.5px}.hero-list{flex-basis:142px;padding:11px 12px}.hero-list a,.hero-list span{font-size:12px}}
.fab{position:fixed;right:14px;bottom:16px;z-index:30;display:flex;flex-direction:column;gap:10px}
.fab a{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.28);text-decoration:none}
.fab .wa{background:#25d366}.fab .ph{background:var(--green)}
.fab svg{width:26px;height:26px;fill:#fff}
.section{padding:10px 16px 4px}.section-head{display:flex;align-items:end;justify-content:space-between;gap:10px;margin:10px 0 13px}.section h2,.faq h2{font-size:20px;margin:0;color:var(--heading)}.section-head small{font-size:11px;color:var(--muted);white-space:nowrap}
.section.has-bg{margin:12px 0;padding:14px 16px 12px}
.intro{font-size:13px;color:var(--muted);line-height:1.75;margin:0 0 14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tile{border:1px solid var(--tileb);border-radius:13px;padding:13px;background:var(--tile);min-height:126px}.tile .ico{width:34px;height:34px;border-radius:10px;background:color-mix(in srgb,var(--lime) 70%,#fff);display:grid;place-items:center;font-size:18px;margin-bottom:8px;overflow:hidden}.tile .ico img{width:100%;height:100%;object-fit:cover}.tile h3{font-size:14px;margin:0 0 4px}.tile p{font-size:11.5px;line-height:1.6;color:var(--muted);margin:0}
.tip-list{display:grid;gap:9px}.tip{display:flex;gap:11px;padding:12px;border-radius:12px;background:var(--tile);border:1px solid var(--tileb)}.num{flex:0 0 27px;height:27px;border-radius:9px;background:var(--green);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700}.tip h3{font-size:14px;margin:0 0 3px}.tip p{font-size:12px;line-height:1.65;color:var(--muted);margin:0}
.note{margin:14px 0;background:color-mix(in srgb,var(--lime) 50%,#fff);border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green));border-left:4px solid var(--orange);border-radius:11px;padding:12px 13px;font-size:12px;line-height:1.7;color:var(--deep)}
.service{background:var(--band);color:var(--bandt);padding:20px 16px;margin-top:18px}.service h2{color:var(--bandt);font-size:20px;margin:0 0 6px}.service .kick{display:block;font-size:11px;opacity:.75;margin-bottom:4px}.service>p{font-size:12px;color:var(--bandt);opacity:.85;line-height:1.7;margin:0 0 13px}.service-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.service-item{border:1px solid #ffffff26;background:#ffffff0d;border-radius:11px;padding:12px}.service-item b{display:block;font-size:13px;margin-bottom:3px}.service-item span{font-size:11px;color:var(--bandt);opacity:.85;line-height:1.5}
.warning{margin:15px 16px;padding:14px;border-radius:13px;background:color-mix(in srgb,var(--lime) 50%,#fff);border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green))}.warning h3{margin:0 0 7px;color:var(--deep);font-size:15px}.warning ul{margin:0;padding-left:18px;color:var(--deep);opacity:.9;font-size:12px;line-height:1.8}.warning a{color:var(--green);font-weight:700}
.faq{padding:8px 16px 18px}.faq details{border:1px solid var(--tileb);border-radius:11px;margin:8px 0;background:var(--tile);overflow:hidden}.faq summary{list-style:none;padding:13px 14px;font-size:13px;font-weight:700;cursor:pointer;display:flex;justify-content:space-between;gap:10px}.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"＋";color:var(--green);font-size:18px}.faq details[open] summary:after{content:"−"}.answer{padding:0 14px 13px;font-size:12px;line-height:1.75;color:var(--muted)}
.contact{margin:0 14px 16px;border-radius:15px;background:linear-gradient(135deg,color-mix(in srgb,var(--lime) 97%,var(--green)),color-mix(in srgb,var(--lime) 45%,#fff));border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green));padding:17px;text-align:center}.contact h2{font-size:19px;color:var(--deep);margin:0 0 5px}.contact p{font-size:12px;color:var(--muted);line-height:1.6;margin:0 0 12px}.contact a.btn{display:inline-block;text-decoration:none;background:var(--green);color:#fff;border-radius:9px;padding:9px 17px;font-size:13px;font-weight:700}.contact a.alt{display:block;color:var(--green);padding:10px 0 0;font-size:12.5px;font-weight:700;text-decoration:none}
.pimg{margin:0}.pimg img{display:block;width:100%;height:auto}.pimg.rounded img{border-radius:13px}.pimg figcaption{font-size:12px;color:var(--muted);text-align:center;padding:7px 4px 0;line-height:1.6}
.ptext p{font-size:13px;line-height:1.8;margin:0 0 10px;color:var(--ink)}.ptext.center{text-align:center}
.cx h2,.cx h3,.cx p,.cx small,.cx li,.cx ul,.cx summary,.cx .answer,.cx .intro,.cx .service-item span,.cx figcaption,.cx .note{color:inherit}
footer{background:var(--foot);color:var(--foott);text-align:center;padding:18px 12px;font-size:11px;line-height:1.8}footer b{color:#fff;font-size:14px}footer a{color:#9fd0ff;text-decoration:none}
.draft{background:#ffb020;color:#3a2600;font-size:12px;font-weight:700;text-align:center;padding:7px 10px}
@media(min-width:600px){body{padding:20px 0}.page{border-radius:18px;overflow:hidden}.topbar{position:static}}
`;

// ------------------------------- Pieces ------------------------------------

const ICON_WA =
  '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>';
const ICON_PHONE =
  '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.2 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .6 3.6 1 1 0 0 1-.2 1z"/></svg>';

function renderTopbar(t: SiteTopbar, mediaBase: string) {
  const logoImg = imageUrl(t.logoImage, mediaBase);
  const logo = logoImg
    ? `<div class="logo"><img src="${esc(logoImg)}" alt=""></div>`
    : t.logoText
      ? `<div class="logo">${esc(t.logoText)}</div>`
      : "";
  if (!logo && !t.brand && !t.tag) return "";
  return `<header class="topbar"><div class="brand">${logo} ${esc(t.brand)}</div>${
    t.tag ? `<span class="top-tag">${esc(t.tag)}</span>` : ""
  }</header>`;
}

function renderHero(h: SiteHero, mediaBase: string) {
  if (!h.enabled) return "";
  const photo = imageUrl(h.image, mediaBase);
  const opacity = Math.min(1, Math.max(0.05, Number(h.imageOpacity) || 1));
  const pos = /^[a-z0-9%. ]{1,30}$/i.test(h.imagePosition || "") ? h.imagePosition : "center";
  const side = h.imageSide === "right" || h.imageSide === "left" ? ` side-${h.imageSide}` : "";
  const photoDiv = photo
    ? `<div class="hero-photo${side}" style="background-image:url(&quot;${esc(photo)}&quot;);background-position:${esc(pos)};opacity:${opacity}"></div>`
    : "";

  const items = (h.sideItems || []).filter((i) => i.text);
  const list = items.length
    ? `<ul class="hero-list">${items
        .map((i) => {
          const dot = `<i style="background:${hex(i.color, "#0867b2")}"></i>`;
          const href = safeHref(i.href);
          return href
            ? `<li><a href="${esc(href)}">${dot}${esc(i.text)}</a></li>`
            : `<li><span>${dot}${esc(i.text)}</span></li>`;
        })
        .join("")}</ul>`
    : "";

  const card =
    h.eyebrow || h.title || h.highlight || h.subtitle
      ? `<div class="hero-card">${h.eyebrow ? `<div class="eyebrow">${esc(h.eyebrow)}</div>` : ""}${
          h.title ? `<h1>${fmt(h.title)}</h1>` : ""
        }${h.highlight ? `<span class="hero-big">${esc(h.highlight)}</span>` : ""}${
          h.subtitle ? `<p>${fmt(h.subtitle)}</p>` : ""
        }</div>`
      : "";

  return `<section class="hero${photo ? " has-photo" : ""}">${photoDiv}${
    h.flag ? `<span class="hero-flag"><i></i>${esc(h.flag)}</span>` : ""
  }<div class="hero-row">${card}${list}</div>${h.pill ? `<span class="hero-pill">${esc(h.pill)}</span>` : ""}</section>`;
}

/** id / style / class attributes shared by every block. */
function attrs(b: SiteBlock, baseClass: string) {
  const bg = hex(b.bg, "");
  const color = hex(b.color, "");
  const cls = [baseClass, bg && baseClass === "section" ? "has-bg" : "", color ? "cx" : ""].filter(Boolean).join(" ");
  const style = [bg ? `background:${bg}` : "", color ? `color:${color}` : ""].filter(Boolean).join(";");
  return `class="${cls}"${b.anchor ? ` id="${esc(b.anchor)}"` : ""}${style ? ` style="${style}"` : ""}`;
}

const head2 = (b: SiteBlock) =>
  b.heading || b.kicker
    ? `<div class="section-head"><h2>${esc(b.heading)}</h2>${b.kicker ? `<small>${esc(b.kicker)}</small>` : ""}</div>`
    : "";

const noteBox = (label: string, body: string) =>
  label || body ? `<div class="note">${label ? `<b>${esc(label)}</b> ` : ""}${fmt(body)}</div>` : "";

function renderBlock(b: SiteBlock, page: RenderablePage, mediaBase: string): string {
  switch (b.type) {
    case "tiles": {
      const blk = b as BlockOf<"tiles">;
      const tiles = blk.items
        .map((it) => {
          const img = imageUrl(it.image, mediaBase);
          const ico = img
            ? `<div class="ico"><img src="${esc(img)}" alt=""></div>`
            : it.icon
              ? `<div class="ico">${esc(it.icon)}</div>`
              : "";
          return `<article class="tile">${ico}${it.title ? `<h3>${esc(it.title)}</h3>` : ""}${
            it.text ? `<p>${fmt(it.text)}</p>` : ""
          }</article>`;
        })
        .join("");
      return `<section ${attrs(b, "section")}>${head2(b)}${blk.intro ? `<p class="intro">${fmt(blk.intro)}</p>` : ""}${
        tiles ? `<div class="grid">${tiles}</div>` : ""
      }</section>`;
    }
    case "steps": {
      const blk = b as BlockOf<"steps">;
      const list = blk.items
        .map(
          (it, i) =>
            `<div class="tip"><span class="num">${blk.numerals === "en" ? i + 1 : bnNum(i + 1)}</span><div>${
              it.title ? `<h3>${esc(it.title)}</h3>` : ""
            }${it.text ? `<p>${fmt(it.text)}</p>` : ""}</div></div>`,
        )
        .join("");
      return `<section ${attrs(b, "section")}>${head2(b)}${blk.intro ? `<p class="intro">${fmt(blk.intro)}</p>` : ""}${
        list ? `<div class="tip-list">${list}</div>` : ""
      }${noteBox(blk.noteLabel, blk.note)}</section>`;
    }
    case "note": {
      const blk = b as BlockOf<"note">;
      return `<section ${attrs(b, "section")}>${head2(b)}${noteBox(blk.label, blk.text)}</section>`;
    }
    case "band": {
      const blk = b as BlockOf<"band">;
      const items = blk.items
        .map(
          (it) =>
            `<div class="service-item">${it.title ? `<b>${esc(it.title)}</b>` : ""}${
              it.text ? `<span>${fmt(it.text)}</span>` : ""
            }</div>`,
        )
        .join("");
      return `<section ${attrs(b, "service")}>${blk.kicker ? `<small class="kick">${esc(blk.kicker)}</small>` : ""}${
        blk.heading ? `<h2>${esc(blk.heading)}</h2>` : ""
      }${blk.text ? `<p>${fmt(blk.text)}</p>` : ""}${items ? `<div class="service-grid">${items}</div>` : ""}</section>`;
    }
    case "warning": {
      const blk = b as BlockOf<"warning">;
      const li = blk.items.filter(Boolean).map((t) => `<li>${fmt(t)}</li>`).join("");
      return `<section ${attrs(b, "warning")}>${blk.heading ? `<h3>${esc(blk.heading)}</h3>` : ""}${
        li ? `<ul>${li}</ul>` : ""
      }</section>`;
    }
    case "faq": {
      const blk = b as BlockOf<"faq">;
      const qa = blk.items
        .filter((it) => it.q)
        .map((it) => `<details><summary>${esc(it.q)}</summary><div class="answer">${fmt(it.a)}</div></details>`)
        .join("");
      return `<section ${attrs(b, "faq")}>${head2(b)}${qa}</section>`;
    }
    case "contact": {
      const blk = b as BlockOf<"contact">;
      const phone = blk.phone || page.contact.phone;
      const tel = telHref(phone);
      const alt = safeHref(blk.linkHref);
      return `<section ${attrs(b, "contact")}>${blk.heading ? `<h2>${esc(blk.heading)}</h2>` : ""}${
        blk.text ? `<p>${fmt(blk.text)}</p>` : ""
      }${tel && blk.buttonLabel ? `<a class="btn" href="${esc(tel)}">${esc(blk.buttonLabel)}</a>` : ""}${
        alt && blk.linkLabel ? `<a class="alt" href="${esc(alt)}">${esc(blk.linkLabel)}</a>` : ""
      }</section>`;
    }
    case "image": {
      const blk = b as BlockOf<"image">;
      const src = imageUrl(blk.image, mediaBase);
      if (!src) return "";
      const href = safeHref(blk.href);
      const img = `<img src="${esc(src)}" alt="${esc(blk.caption || blk.heading)}" loading="lazy">`;
      return `<section ${attrs(b, "section")}>${head2(b)}<figure class="pimg${blk.rounded ? " rounded" : ""}">${
        href ? `<a href="${esc(href)}">${img}</a>` : img
      }${blk.caption ? `<figcaption>${fmt(blk.caption)}</figcaption>` : ""}</figure></section>`;
    }
    case "text": {
      const blk = b as BlockOf<"text">;
      const paras = blk.body
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${fmt(p)}</p>`)
        .join("");
      return `<section ${attrs(b, "section")}>${head2(b)}${
        paras ? `<div class="ptext${blk.align === "center" ? " center" : ""}">${paras}</div>` : ""
      }</section>`;
    }
    default:
      return "";
  }
}

function renderFooter(f: SiteFooter) {
  const parts = [
    f.title ? `<b>${esc(f.title)}</b>` : "",
    ...f.lines.filter(Boolean).map((l) => fmt(l)),
    f.note ? `<small>${fmt(f.note)}</small>` : "",
  ].filter(Boolean);
  return parts.length ? `<footer>${parts.join("<br>")}</footer>` : "";
}

function renderFab(c: SiteContact) {
  if (!c.showFab || (!c.phone && !c.whatsapp)) return "";
  const wa = c.whatsapp
    ? `<a class="wa" href="https://wa.me/${esc(c.whatsapp)}" target="_blank" rel="noopener" aria-label="হোয়াটসঅ্যাপে মেসেজ">${ICON_WA}</a>`
    : "";
  const ph = c.phone ? `<a class="ph" href="${esc(telHref(c.phone))}" aria-label="কল করুন">${ICON_PHONE}</a>` : "";
  return `<div class="fab" aria-label="দ্রুত যোগাযোগ">${wa}${ph}</div>`;
}

/** Plain-text description fallback (first hero subtitle / intro). */
export function pageDescription(p: RenderablePage) {
  const d = (p.description || p.hero.subtitle || "").replace(/\s+/g, " ").trim();
  return d.slice(0, 300);
}

/** og:image: hero photo, else the SE logo. */
export function pageImage(p: RenderablePage, mediaBase: string) {
  return imageUrl(p.hero.image, mediaBase) || `${mediaBase.replace(/\/+$/, "")}/logo.jpg`;
}

// ------------------------------- Document ----------------------------------

export function renderSitePageHtml(page: RenderablePage, opts: RenderOptions): string {
  const { mediaBase } = opts;
  const desc = pageDescription(page);
  const ogImage = pageImage(page, mediaBase);
  const canonical = opts.canonicalUrl ? esc(opts.canonicalUrl) : "";
  const primary = hex(page.theme.primary, "#0867b2");

  const meta = [
    `<meta charset="UTF-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1.0">`,
    `<meta name="theme-color" content="${primary}">`,
    `<title>${esc(page.title)}</title>`,
    desc ? `<meta name="description" content="${esc(desc)}">` : "",
    opts.draftNotice || opts.preview ? `<meta name="robots" content="noindex,nofollow">` : "",
    !opts.preview ? `<meta property="og:type" content="website">` : "",
    !opts.preview ? `<meta property="og:title" content="${esc(page.title)}">` : "",
    !opts.preview && desc ? `<meta property="og:description" content="${esc(desc)}">` : "",
    !opts.preview ? `<meta property="og:image" content="${esc(ogImage)}">` : "",
    !opts.preview && canonical ? `<meta property="og:url" content="${canonical}">` : "",
    !opts.preview && canonical ? `<link rel="canonical" href="${canonical}">` : "",
    !opts.preview ? `<meta name="twitter:card" content="summary_large_image">` : "",
    `<link rel="icon" href="${esc(mediaBase.replace(/\/+$/, ""))}/logo.jpg">`,
    `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700;800&display=swap">`,
  ]
    .filter(Boolean)
    .join("\n");

  const body = [
    opts.draftNotice ? `<div class="draft">খসড়া (Draft) — এই পেজটি এখনো প্রকাশিত নয়, শুধু অ্যাডমিন দেখতে পাচ্ছেন।</div>` : "",
    renderTopbar(page.topbar, mediaBase),
    renderHero(page.hero, mediaBase),
    ...page.blocks.filter((b) => !b.hidden).map((b) => renderBlock(b, page, mediaBase)),
    renderFooter(page.footer),
  ]
    .filter(Boolean)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="bn">
<head>
${meta}
<style>${themeVars(page.theme, page.hero)}${BASE_CSS}</style>
</head>
<body>
<div class="page">
${body}
</div>
${renderFab(page.contact)}
</body>
</html>`;
}
