import { EMBED_CSS, EMBED_JS, renderProductsBlock } from "./embed-parts";
import {
  isOwnImageKey,
  type BlockOf,
  type SiteAction,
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
// Every piece of user text goes through esc()/inl()/fmt(); colours are validated
// hex values; links/images go through safeHref()/imageUrl().
//
// Inline markup allowed in text fields (nothing else — no raw HTML):
//   [label](url)  -> link, only for URLs accepted by safeHref()
//   **text**      -> bold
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

const UNESC: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const unesc = (v: string) => v.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => UNESC[e]);
/** [label](url) — matched on already-escaped text. */
const MD_LINK = /\[([^\[\]\n]{1,300})\]\(([^()\s]{1,600})\)/g;

/**
 * Inline text: escape everything, then **bold** -> <b> and [label](url) -> <a>
 * (only safeHref() URLs; anything else stays as the literal, escaped text).
 * `links: false` is for text that already sits inside an <a>: only the label is kept.
 */
export function inl(v: unknown, links = true): string {
  return esc(v)
    .replace(/\*\*([^*\n]+?)\*\*/g, "<b>$1</b>")
    .replace(MD_LINK, (whole, label: string, url: string) => {
      const href = safeHref(unesc(url));
      if (!href) return whole;
      return links ? `<a class="il" href="${esc(href)}">${label}</a>` : label;
    });
}
/** inl() + new line -> <br>. */
export const fmt = (v: unknown) => inl(v).replace(/\n/g, "<br>");
/** Text without the inline markup (meta description, alt text). */
export const plainText = (v: unknown) =>
  String(v ?? "")
    .replace(/\[([^\[\]\n]{1,300})\]\(([^()\s]{1,600})\)/g, "$1")
    .replace(/\*\*([^*\n]+?)\*\*/g, "$1");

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

const BARE_PHONE = /^\+?[\d][\d\s-]{5,20}$/;
/** Bangladeshi local number (01…) -> international digits for wa.me. */
const waDigits = (v: string) => {
  const d = v.replace(/\D/g, "");
  return d.startsWith("0") ? `88${d}` : d;
};
/** A link field that may also hold a bare phone number (-> tel: / wa.me). */
export function linkOrPhone(v: unknown, whatsapp = false): string {
  const s = String(v ?? "").trim();
  if (BARE_PHONE.test(s)) return whatsapp ? `https://wa.me/${waDigits(s)}` : telHref(s);
  return safeHref(s);
}
/** New tab for absolute web links (WhatsApp, maps…). */
const ext = (href: string) => (/^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener"' : "");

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
    "--ok": hex(t.ok, "#157347"),
    "--bad": hex(t.bad, "#b3261e"),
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
.hero h1{font-size:18px;line-height:1.3;margin:4px 0 2px;font-weight:700}
.hero-big{display:block;font-size:32px;line-height:1.2;font-weight:800;color:var(--hl);letter-spacing:-.5px;margin:6px 0 8px;text-shadow:0 2px 0 #00285a55}
.hero p{font-size:12.8px;line-height:1.6;color:#e3f1ff;margin:0}
.hero-list{flex:0 0 118px;list-style:none;margin:0;padding:9px 10px;background:#ffffffe6;border-radius:8px;box-shadow:0 6px 18px #00153a40;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.hero-list li{margin:0}
.hero-list a,.hero-list span{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#173b63;text-decoration:none;line-height:1.35;padding:3px 0}
.hero-list a:hover{color:var(--green)}
.hero-list i{flex:0 0 8px;height:8px;border-radius:2px}
.hero-pill{align-self:flex-start;display:inline-block;background:var(--orange);padding:5px 12px;border-radius:20px;font-weight:700;font-size:11.5px;color:#fff;box-shadow:0 3px 10px #00153a44}
@media(min-width:440px){.hero{min-height:390px;padding:18px 16px 16px}.hero h1{font-size:21px}.hero-big{font-size:40px}.hero p{font-size:13.5px}.hero-list{flex-basis:142px;padding:11px 12px}.hero-list a,.hero-list span{font-size:12px}}
.fab{position:fixed;right:14px;bottom:16px;z-index:30;display:flex;flex-direction:column;gap:10px}
.fab a{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.28);text-decoration:none}
.fab .wa{background:#25d366}.fab .ph{background:var(--green)}
.fab svg{width:26px;height:26px;fill:#fff}
.section{padding:10px 16px 4px}.section-head{display:flex;align-items:end;justify-content:space-between;gap:10px;margin:10px 0 13px}.section h2,.faq h2{font-size:20px;margin:0;color:var(--heading)}.section-head small{font-size:11px;color:var(--muted);white-space:nowrap}
.section.has-bg{margin:12px 0;padding:14px 16px 12px}
.intro{font-size:14px;color:var(--muted);line-height:1.75;margin:0 0 14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tile{border:1px solid var(--tileb);border-radius:13px;padding:13px;background:var(--tile);min-height:126px}.tile .ico{width:34px;height:34px;border-radius:10px;background:color-mix(in srgb,var(--lime) 70%,#fff);display:grid;place-items:center;font-size:18px;margin-bottom:8px;overflow:hidden}.tile .ico img{width:100%;height:100%;object-fit:cover}.tile h3{font-size:14px;margin:0 0 4px}.tile p{font-size:12.8px;line-height:1.6;color:var(--muted);margin:0}
@media(max-width:900px){.grid .tile:last-child:nth-child(odd){grid-column:1/-1;min-height:0}}
.tip-list{display:grid;gap:9px}.tip{display:flex;gap:11px;padding:12px;border-radius:12px;background:var(--tile);border:1px solid var(--tileb)}.num{flex:0 0 27px;height:27px;border-radius:9px;background:var(--green);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700}.tip h3{font-size:14px;margin:0 0 3px}.tip p{font-size:13.3px;line-height:1.65;color:var(--muted);margin:0}
.note{margin:14px 0;background:color-mix(in srgb,var(--lime) 50%,#fff);border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green));border-left:4px solid var(--orange);border-radius:11px;padding:12px 13px;font-size:13.3px;line-height:1.7;color:var(--deep)}
.service{background:var(--band);color:var(--bandt);padding:20px 16px;margin-top:18px}.service h2{color:var(--bandt);font-size:20px;margin:0 0 6px}.service .kick{display:block;font-size:11px;opacity:.75;margin-bottom:4px}.service>p{font-size:12px;color:var(--bandt);opacity:.85;line-height:1.7;margin:0 0 13px}.service-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.service-item{border:1px solid #ffffff26;background:#ffffff0d;border-radius:11px;padding:12px}.service-item b{display:block;font-size:13px;margin-bottom:3px}.service-item span{font-size:12.2px;color:var(--bandt);opacity:.85;line-height:1.5}
.warning{margin:15px 16px;padding:14px;border-radius:13px;background:color-mix(in srgb,var(--lime) 50%,#fff);border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green))}.warning h3{margin:0 0 8px;color:var(--deep);font-size:16.5px}.warning ul{margin:0;padding-left:18px;color:var(--deep);opacity:.95;font-size:13.8px;line-height:1.75}.warning li{margin-bottom:4px}.warning a{color:var(--green);font-weight:700}
.faq{padding:8px 16px 18px}.faq details{border:1px solid var(--tileb);border-radius:11px;margin:8px 0;background:var(--tile);overflow:hidden}.faq summary{list-style:none;padding:13px 14px;font-size:13px;font-weight:700;cursor:pointer;display:flex;justify-content:space-between;gap:10px}.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"＋";color:var(--green);font-size:18px}.faq details[open] summary:after{content:"−"}.answer{padding:0 14px 13px;font-size:12px;line-height:1.75;color:var(--muted)}
.contact{margin:0 14px 16px;border-radius:15px;background:linear-gradient(135deg,color-mix(in srgb,var(--lime) 97%,var(--green)),color-mix(in srgb,var(--lime) 45%,#fff));border:1px solid color-mix(in srgb,var(--lime) 90%,var(--green));padding:17px;text-align:center}.contact h2{font-size:19px;color:var(--deep);margin:0 0 5px}.contact p{font-size:13.3px;color:var(--muted);line-height:1.6;margin:0 0 12px}.contact a.btn{display:inline-block;text-decoration:none;background:var(--green);color:#fff;border-radius:9px;padding:9px 17px;font-size:13px;font-weight:700}.contact a.alt{display:block;color:var(--green);padding:10px 0 0;font-size:12.5px;font-weight:700;text-decoration:none}
.pimg{margin:0 auto;max-width:760px}.pimg img{display:block;width:100%;height:auto}.pimg.rounded img{border-radius:13px}.pimg figcaption{font-size:12px;color:var(--muted);text-align:center;padding:7px 4px 0;line-height:1.6}
.ptext p{font-size:14px;line-height:1.8;margin:0 0 10px;color:var(--ink)}.ptext.center{text-align:center}
.cx h2,.cx h3,.cx p,.cx small,.cx li,.cx ul,.cx summary,.cx .answer,.cx .intro,.cx .service-item span,.cx figcaption,.cx .note{color:inherit}
footer{background:var(--foot);color:var(--foott);text-align:center;padding:18px 12px;font-size:11px;line-height:1.8}footer b{color:#fff;font-size:14px}footer a{color:#9fd0ff;text-decoration:none}
.draft{background:#ffb020;color:#3a2600;font-size:12px;font-weight:700;text-align:center;padding:7px 10px}
@media(min-width:600px){body{padding:20px 0}.page{border-radius:18px;overflow:hidden}.topbar{position:static}}
.il{color:var(--green);font-weight:700}.hero .il,.service .il,.ccs .il,.cx .il{color:inherit}footer .il{color:#9fd0ff}
.brand em{font-style:normal;color:var(--hl)}
.topnav{display:flex;gap:4px;flex:0 0 auto}.topnav a{font-size:12px;text-decoration:none;padding:6px 10px;border-radius:6px;color:#fff;white-space:nowrap}.topnav a:not(.hl){display:none}.topnav a.hl{background:var(--orange);font-weight:700}
.hero-flag{text-decoration:none}.hero-flag img{width:20px;height:20px;border-radius:50%;object-fit:cover}
.acts{display:flex;flex-wrap:nowrap;gap:8px;margin-top:12px}.acts:has(.act:nth-child(3)){flex-wrap:wrap}.ptext.center+.acts{justify-content:center}
.acts .act{display:inline-flex;align-items:center;gap:6px;text-decoration:none;border-radius:9px;padding:8px clamp(8px,2.6vw,14px);font-size:clamp(10.5px,3.1vw,12.5px);font-weight:700;line-height:1.3;white-space:nowrap;min-width:0;background:var(--green);color:#fff;border:1px solid var(--green)}
.acts .act svg{flex:0 0 15px;width:15px;height:15px;fill:currentColor}.acts .act.wa{background:#128c4a;border-color:#128c4a}.acts .act.ln{background:transparent;color:var(--green)}
.note.v-primary{border-left-color:var(--green)}.note.v-warn{background:#fff8e1;border-color:#f6dc8f;border-left-color:var(--orange)}
.note.has-ico{display:flex;gap:10px}.note.has-ico>div{min-width:0}
.jump{display:flex;gap:6px;overflow-x:auto;padding:10px 16px;scrollbar-width:none;background:#fff;border-bottom:1px solid var(--tileb)}.jump::-webkit-scrollbar{display:none}.jump a{flex:0 0 auto;font-size:12px;text-decoration:none;color:var(--green);background:var(--lime);border:1px solid var(--tileb);padding:4px 12px;border-radius:30px;font-weight:500}
.cols{display:grid;grid-template-columns:1fr;gap:12px}
.box{--bx:var(--green);border-radius:12px;padding:14px 16px;border:1px solid var(--tileb);border-top:4px solid var(--bx);background:linear-gradient(180deg,color-mix(in srgb,var(--bx) 8%,#fff),#fff 70%)}.box.t-ok{--bx:var(--ok)}.box.t-bad{--bx:var(--bad)}
.box h3{display:flex;align-items:center;gap:8px;font-size:15px;margin:0 0 9px;color:var(--bx)}.box .ic{flex:0 0 26px;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:12.9px;background:var(--bx)}
.box ul{list-style:none;margin:0;padding:0;font-size:13.5px;line-height:1.65}.box li{position:relative;padding-left:22px;margin-bottom:7px}.box li:before{content:attr(data-m);position:absolute;left:0;top:0;font-weight:700;color:var(--bx)}
.tbl{overflow-x:auto;border-radius:12px;border:1px solid var(--tileb)}.tbl table{width:100%;min-width:480px;border-collapse:collapse;background:#fff;font-size:13.3px;line-height:1.6}.tbl th,.tbl td{padding:10px 13px;text-align:left;border-bottom:1px solid var(--tileb);vertical-align:top}.tbl th{background:var(--green);color:#fff;font-weight:600}.tbl tbody tr:nth-child(even){background:color-mix(in srgb,var(--lime) 40%,#fff)}.tbl tbody td:first-child{font-weight:600;color:var(--green)}.tbl tbody tr:last-child td{border-bottom:0}
.tbl.c2 table{min-width:0}.tbl.c2 td:first-child,.tbl.c2 th:first-child{white-space:nowrap}
.ccs{background:var(--band);color:var(--bandt);padding:20px 16px;margin-top:18px}.ccs h2{color:var(--bandt);font-size:20px;margin:0}.ccs .section-head{margin:0 0 13px}.ccs .section-head small{color:var(--bandt);opacity:.75}
.cgrid{display:grid;grid-template-columns:1fr;gap:8px}
.ccard{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0;text-decoration:none;color:inherit;background:#ffffff12;border:1px solid #ffffff26;border-radius:11px;padding:9px 13px}
.ccard small{flex:0 0 auto;font-size:11.5px;opacity:.78;white-space:nowrap}.ccard b{font-size:14.5px;color:var(--hl);white-space:nowrap;text-align:right}.ccard span{min-width:0;font-size:12.5px;line-height:1.5;text-align:right}
.cnote{margin:13px 0 0;font-size:12px;line-height:1.6;opacity:.85}
`;

// "notice" design (theme.style): the client's warranty notice — full-width
// layout, numbered section headings, smaller type. Overrides BASE_CSS.
const NOTICE_CSS = `
html{scroll-behavior:smooth}
body{background:var(--lime);font-size:14.7px;line-height:1.65;overflow-x:clip;padding:0}
.page{--px:max(12px,calc((100vw - 1336px)/2));--sh:0 4px 16px rgba(18,41,107,.08);max-width:none;background:var(--lime);box-shadow:none;border-radius:0;overflow:visible}
.topbar{height:56px;padding:0 var(--px);position:sticky;z-index:20;border-bottom:1px solid #ffffff14}
.brand{font-weight:700;font-size:15.5px;letter-spacing:.3px;gap:10px}.brand em{color:var(--orange)}.logo{border-radius:4px;background:#fff;border:0}
.topnav a{border-radius:4px;color:#d6e0f2}.topnav a.hl{color:#1b1b1b}@media(min-width:701px){.topnav a:not(.hl){display:inline-block}}
.hero{min-height:360px;padding:16px var(--px) 14px}
.hero:before{background:linear-gradient(90deg,var(--orange) 0 34%,#fff 34% 66%,var(--card1) 66%)}
.hero:after{background:linear-gradient(180deg,color-mix(in srgb,var(--herobg) 25%,transparent),transparent 40%,color-mix(in srgb,var(--herobg) 45%,transparent))}
.hero-flag{color:var(--green);font-size:10.3px;padding:3px 12px 3px 4px;border-radius:30px;box-shadow:0 2px 8px #00000033}.hero-flag img{width:22px;height:22px}
.hero-card{max-width:600px;background:linear-gradient(160deg,var(--card1),var(--green) 45%,var(--card2));border-color:#ffffff29;padding:14px 14px 13px;box-shadow:0 10px 26px #00000059}
.eyebrow{font-size:9.9px;color:var(--hl);letter-spacing:.2px}
.hero h1{font-size:clamp(14.5px,4.4vw,28px);line-height:1.25;margin:3px 0 1px}
.hero-big{font-size:clamp(25px,8vw,54px);line-height:1.15;font-weight:700;letter-spacing:0;margin:2px 0 6px;text-shadow:none}
.hero p{font-size:clamp(11.6px,3.4vw,14.6px);line-height:1.6;color:#d3deef}
.hero-list{flex-basis:118px;padding:9px 10px;background:#ffffffeb;box-shadow:0 6px 18px #00000040}
.hero-list a,.hero-list span{font-size:9.5px;color:var(--ink);padding:3px 0}
.hero-pill{color:#1b1b1b;padding:3px 12px;border-radius:30px;font-size:10.3px;box-shadow:0 3px 10px #00000040}
@media(min-width:700px){.hero{min-height:480px;padding-top:22px;padding-bottom:22px}.hero-row{justify-content:space-between;gap:16px}.hero-card{padding:24px 26px 22px}.eyebrow{font-size:12px}.hero-list{flex-basis:230px;padding:14px 16px}.hero-list a,.hero-list span{font-size:12.9px;padding:4px 0}.hero-list i{flex-basis:10px;height:10px}.hero-pill{font-size:12px;padding:4px 16px}}
.jump{padding:10px var(--px)}
.section,.faq,.section.has-bg,.service,.ccs{margin:0;padding:48px var(--px);scroll-margin-top:56px}
.section-head{flex-direction:row-reverse;justify-content:flex-end;align-items:center;gap:12px;margin:0 0 20px}
.section h2,.faq h2,.service h2,.ccs h2{font-size:clamp(18.1px,3vw,23.2px);line-height:1.35}
.section-head small{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:38px;height:38px;padding:0 8px;border-radius:6px;background:var(--green);color:var(--orange);font-size:15.5px;font-weight:700;opacity:1}
.ccs{background:linear-gradient(135deg,var(--deep),var(--band))}.ccs .section-head{margin:0 0 20px}.ccs .section-head small{background:var(--orange);color:var(--deep);opacity:1}
.intro{font-size:inherit;line-height:1.65}.ptext p,.tile p,.tip p,.service>p,.service-item span,.contact p,.warning ul,.box ul,.tbl table{font-size:inherit;line-height:1.65}
.note{margin:16px 0 0;background:#fff;border:1px solid var(--tileb);border-left:5px solid var(--orange);border-radius:6px;padding:14px 16px;font-size:inherit;line-height:1.65;color:var(--ink)}.section>.note:first-child{margin-top:0}
.note.v-primary{font-size:15px;color:var(--muted);padding:16px 18px;border-left-color:var(--green)}.note.v-primary b{color:var(--ink)}
.cols{gap:14px}@media(min-width:701px){.cols{grid-template-columns:1fr 1fr}}
.box{border-radius:6px;padding:18px 20px;box-shadow:var(--sh)}.box h3{font-size:16.3px;margin-bottom:10px}.box li{margin-bottom:8px}
.tbl{border-radius:6px;box-shadow:var(--sh)}.tbl table{min-width:540px}.tbl.c2 table,.tbl.c2 table{min-width:0}.tbl th,.tbl td{padding:12px 16px}
.tip-list{gap:12px}.tip{gap:12px;padding:16px;border-radius:6px;background:#fff;border:1px solid var(--tileb);box-shadow:var(--sh);align-items:flex-start}
.num{flex:0 0 30px;height:30px;border-radius:50%;color:var(--orange);font-size:inherit}.tip>div{min-width:0;padding-top:3px}.tip h3{font-size:15px;color:var(--heading)}.tip p{color:var(--ink)}
@media(min-width:481px){.tip-list.cards{grid-template-columns:1fr 1fr}}@media(min-width:901px){.tip-list.cards{grid-template-columns:repeat(4,1fr)}}
.tile,.service-item{border-radius:6px}@media(min-width:901px){.grid,.service-grid{grid-template-columns:repeat(4,1fr)}}
.warning,.contact{margin:24px var(--px);border-radius:6px}
.faq details{border-radius:6px;margin:0 0 8px;background:#fff}.has-bg details{background:var(--lime)}
.faq summary{padding:12px 16px;font-size:inherit;font-weight:600;color:var(--green);gap:12px}.faq summary:after{content:"+";font-size:17.2px;line-height:1.3;color:var(--orange)}
.answer{padding:0 16px 14px;font-size:1.06em;line-height:1.75}
.cgrid{gap:12px}@media(min-width:561px){.cgrid{grid-template-columns:1fr 1fr}}@media(min-width:1101px){.cgrid{grid-template-columns:repeat(4,1fr)}}
.ccard{border-radius:6px;padding:10px 16px}.ccard b{font-size:15.5px}.ccard span{color:#e6ecf7}.cnote{margin-top:14px;font-size:inherit;color:#cdd8ec;opacity:1}
footer{padding:20px var(--px);font-size:12px;line-height:1.65}footer .il{color:var(--orange);font-weight:inherit;text-decoration:none}
@media(max-width:480px){.section,.faq,.section.has-bg,.service,.ccs{padding-top:36px;padding-bottom:36px}.brand{font-size:13.8px}}
.page>.gap-join{padding-top:0}.page>.pre-join{padding-bottom:0}.page>.gap-flush{padding-bottom:0}.gap-join>.note:first-child{margin-top:16px}
@media print{.topbar,.jump,.fab{display:none}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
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
  const nav = (t.links || [])
    .map((l) => {
      const href = linkOrPhone(l.href);
      return href && l.label
        ? `<a${l.highlight ? ' class="hl"' : ""} href="${esc(href)}">${inl(l.label, false)}</a>`
        : "";
    })
    .join("");
  if (!logo && !t.brand && !t.brandAccent && !t.tag && !nav) return "";
  const inner = t.brandAccent
    ? `${logo} <span>${esc(t.brand)} <em>${esc(t.brandAccent)}</em></span>`
    : `${logo} ${esc(t.brand)}`;
  const home = safeHref(t.href);
  const brand = home ? `<a class="brand" href="${esc(home)}">${inner}</a>` : `<div class="brand">${inner}</div>`;
  return `<header class="topbar">${brand}${t.tag ? `<span class="top-tag">${inl(t.tag)}</span>` : ""}${
    nav ? `<nav class="topnav">${nav}</nav>` : ""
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
            ? `<li><a href="${esc(href)}">${dot}${inl(i.text, false)}</a></li>`
            : `<li><span>${dot}${inl(i.text, false)}</span></li>`;
        })
        .join("")}</ul>`
    : "";

  const card =
    h.eyebrow || h.title || h.highlight || h.subtitle
      ? `<div class="hero-card">${h.eyebrow ? `<div class="eyebrow">${inl(h.eyebrow)}</div>` : ""}${
          h.title ? `<h1>${fmt(h.title)}</h1>` : ""
        }${h.highlight ? `<span class="hero-big">${inl(h.highlight)}</span>` : ""}${
          h.subtitle ? `<p>${fmt(h.subtitle)}</p>` : ""
        }</div>`
      : "";

  const flagImg = imageUrl(h.flagImage, mediaBase);
  const flagHref = safeHref(h.flagHref);
  const flagInner = `${flagImg ? `<img src="${esc(flagImg)}" alt="">` : "<i></i>"}${inl(h.flag, false)}`;
  const flag = !h.flag
    ? ""
    : flagHref
      ? `<a class="hero-flag" href="${esc(flagHref)}">${flagInner}</a>`
      : `<span class="hero-flag">${flagInner}</span>`;

  return `<section class="hero${photo ? " has-photo" : ""}">${photoDiv}${flag}<div class="hero-row">${card}${list}</div>${
    h.pill ? `<span class="hero-pill">${inl(h.pill)}</span>` : ""
  }</section>`;
}

/** id / style / class attributes shared by every block. */
function attrs(b: SiteBlock, baseClass: string, preJoin = false) {
  const bg = hex(b.bg, "");
  const color = hex(b.color, "");
  const cls = [
    baseClass,
    bg ? "has-bg" : "",
    color ? "cx" : "",
    b.gap === "join" ? "gap-join" : b.gap === "flush" ? "gap-flush" : "",
    preJoin ? "pre-join" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const style = [bg ? `background:${bg}` : "", color ? `color:${color}` : ""].filter(Boolean).join(";");
  return `class="${cls}"${b.anchor ? ` id="${esc(b.anchor)}"` : ""}${style ? ` style="${style}"` : ""}`;
}

const head2 = (b: SiteBlock) =>
  b.heading || b.kicker
    ? `<div class="section-head"><h2>${inl(b.heading)}</h2>${b.kicker ? `<small>${inl(b.kicker)}</small>` : ""}</div>`
    : "";

/** Call / WhatsApp / link buttons under a block. */
function renderActions(list: SiteAction[] | undefined) {
  const html = (list || [])
    .map((a) => {
      const href = linkOrPhone(a.href, a.style === "whatsapp");
      if (!href || !a.label) return "";
      const cls = a.style === "call" ? "call" : a.style === "whatsapp" ? "wa" : "ln";
      const ico = a.style === "call" ? ICON_PHONE : a.style === "whatsapp" ? ICON_WA : "";
      return `<a class="act ${cls}" href="${esc(href)}"${ext(href)}>${ico}${inl(a.label, false)}</a>`;
    })
    .join("");
  return html ? `<div class="acts">${html}</div>` : "";
}

function noteBox(
  label: string,
  body: string,
  o: { icon?: string; variant?: string; actions?: SiteAction[] } = {},
) {
  const acts = renderActions(o.actions);
  if (!label && !body && !acts) return "";
  const inner = `${label ? `<b>${inl(label)}</b> ` : ""}${fmt(body)}${acts}`;
  const cls = ["note", o.variant === "primary" ? "v-primary" : o.variant === "warn" ? "v-warn" : "", o.icon ? "has-ico" : ""]
    .filter(Boolean)
    .join(" ");
  return `<div class="${cls}">${o.icon ? `<span aria-hidden="true">${esc(o.icon)}</span><div>${inner}</div>` : inner}</div>`;
}

function renderBlock(b: SiteBlock, page: RenderablePage, mediaBase: string, preJoin = false): string {
  const at = (baseClass: string) => attrs(b, baseClass, preJoin);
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
          return `<article class="tile">${ico}${it.title ? `<h3>${inl(it.title)}</h3>` : ""}${
            it.text ? `<p>${fmt(it.text)}</p>` : ""
          }</article>`;
        })
        .join("");
      return `<section ${at("section")}>${head2(b)}${blk.intro ? `<p class="intro">${fmt(blk.intro)}</p>` : ""}${
        tiles ? `<div class="grid">${tiles}</div>` : ""
      }</section>`;
    }
    case "steps": {
      const blk = b as BlockOf<"steps">;
      const list = blk.items
        .map(
          (it, i) =>
            `<div class="tip"><span class="num">${blk.numerals === "en" ? i + 1 : bnNum(i + 1)}</span><div>${
              it.title ? `<h3>${inl(it.title)}</h3>` : ""
            }${it.text ? `<p>${fmt(it.text)}</p>` : ""}</div></div>`,
        )
        .join("");
      return `<section ${at("section")}>${head2(b)}${blk.intro ? `<p class="intro">${fmt(blk.intro)}</p>` : ""}${
        list ? `<div class="tip-list${blk.layout === "cards" ? " cards" : ""}">${list}</div>` : ""
      }${noteBox(blk.noteLabel, blk.note)}</section>`;
    }
    case "note": {
      const blk = b as BlockOf<"note">;
      return `<section ${at("section")}>${head2(b)}${noteBox(blk.label, blk.text, blk)}</section>`;
    }
    case "band": {
      const blk = b as BlockOf<"band">;
      const items = blk.items
        .map(
          (it) =>
            `<div class="service-item">${it.title ? `<b>${inl(it.title)}</b>` : ""}${
              it.text ? `<span>${fmt(it.text)}</span>` : ""
            }</div>`,
        )
        .join("");
      return `<section ${at("service")}>${blk.kicker ? `<small class="kick">${inl(blk.kicker)}</small>` : ""}${
        blk.heading ? `<h2>${inl(blk.heading)}</h2>` : ""
      }${blk.text ? `<p>${fmt(blk.text)}</p>` : ""}${items ? `<div class="service-grid">${items}</div>` : ""}</section>`;
    }
    case "warning": {
      const blk = b as BlockOf<"warning">;
      const li = blk.items.filter(Boolean).map((t) => `<li>${fmt(t)}</li>`).join("");
      return `<section ${at("warning")}>${blk.heading ? `<h3>${inl(blk.heading)}</h3>` : ""}${
        li ? `<ul>${li}</ul>` : ""
      }${renderActions(blk.actions)}</section>`;
    }
    case "faq": {
      const blk = b as BlockOf<"faq">;
      const qa = blk.items
        .filter((it) => it.q)
        .map((it) => `<details><summary>${inl(it.q)}</summary><div class="answer">${fmt(it.a)}</div></details>`)
        .join("");
      return `<section ${at("faq")}>${head2(b)}${qa}</section>`;
    }
    case "contact": {
      const blk = b as BlockOf<"contact">;
      const phone = blk.phone || page.contact.phone;
      const tel = telHref(phone);
      const alt = safeHref(blk.linkHref);
      return `<section ${at("contact")}>${blk.heading ? `<h2>${inl(blk.heading)}</h2>` : ""}${
        blk.text ? `<p>${fmt(blk.text)}</p>` : ""
      }${tel && blk.buttonLabel ? `<a class="btn" href="${esc(tel)}">${inl(blk.buttonLabel, false)}</a>` : ""}${
        alt && blk.linkLabel ? `<a class="alt" href="${esc(alt)}">${inl(blk.linkLabel, false)}</a>` : ""
      }</section>`;
    }
    case "image": {
      const blk = b as BlockOf<"image">;
      const src = imageUrl(blk.image, mediaBase);
      if (!src) return "";
      const href = safeHref(blk.href);
      const img = `<img src="${esc(src)}" alt="${esc(plainText(blk.caption || blk.heading))}" loading="lazy">`;
      return `<section ${at("section")}>${head2(b)}<figure class="pimg${blk.rounded ? " rounded" : ""}">${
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
      return `<section ${at("section")}>${head2(b)}${
        paras ? `<div class="ptext${blk.align === "center" ? " center" : ""}">${paras}</div>` : ""
      }${renderActions(blk.actions)}</section>`;
    }
    case "links": {
      const blk = b as BlockOf<"links">;
      const links = blk.items
        .map((it) => {
          const href = linkOrPhone(it.href);
          return href && it.label ? `<a href="${esc(href)}">${inl(it.label, false)}</a>` : "";
        })
        .join("");
      return links ? `<nav ${at("jump")}>${links}</nav>` : "";
    }
    case "compare": {
      const blk = b as BlockOf<"compare">;
      const boxes = blk.boxes
        .map((bx) => {
          const li = bx.items
            .filter(Boolean)
            .map((t) => `<li data-m="${esc(bx.icon)}">${fmt(t)}</li>`)
            .join("");
          if (!bx.title && !li) return "";
          const h3 =
            bx.title || bx.icon
              ? `<h3>${bx.icon ? `<span class="ic">${esc(bx.icon)}</span>` : ""}${inl(bx.title)}</h3>`
              : "";
          return `<div class="box t-${bx.tone === "ok" ? "ok" : bx.tone === "bad" ? "bad" : "neutral"}">${h3}${
            li ? `<ul>${li}</ul>` : ""
          }</div>`;
        })
        .join("");
      return `<section ${at("section")}>${head2(b)}${blk.intro ? `<p class="intro">${fmt(blk.intro)}</p>` : ""}${
        boxes ? `<div class="cols">${boxes}</div>` : ""
      }</section>`;
    }
    case "table": {
      const blk = b as BlockOf<"table">;
      const rows = blk.rows.filter((r) => r.some(Boolean));
      const n = Math.max(blk.columns.length, ...rows.map((r) => r.length));
      const cells = (r: string[], tag: "th" | "td") =>
        Array.from({ length: n }, (_, i) => `<${tag}>${fmt(r[i] ?? "")}</${tag}>`).join("");
      const thead = blk.columns.some(Boolean) ? `<thead><tr>${cells(blk.columns, "th")}</tr></thead>` : "";
      const tbody = rows.length ? `<tbody>${rows.map((r) => `<tr>${cells(r, "td")}</tr>`).join("")}</tbody>` : "";
      return `<section ${at("section")}>${head2(b)}${
        n > 0 && (thead || tbody) ? `<div class="tbl${n <= 2 ? " c2" : ""}"><table>${thead}${tbody}</table></div>` : ""
      }</section>`;
    }
    case "products": {
      const blk = b as BlockOf<"products">;
      return `<section ${at("seh-inpage")}><style>${EMBED_CSS}</style><div class="seh">${renderProductsBlock(blk, page.contact, mediaBase)}</div><script>${EMBED_JS}</script></section>`;
    }
    case "cards": {
      const blk = b as BlockOf<"cards">;
      const cards = blk.items
        .map((it) => {
          const inner = `${it.label ? `<small>${inl(it.label, false)}</small>` : ""}${
            it.value ? `<b>${inl(it.value, false)}</b>` : ""
          }${it.text ? `<span>${inl(it.text, false).replace(/\n/g, "<br>")}</span>` : ""}`;
          if (!inner) return "";
          const href = linkOrPhone(it.href);
          return href
            ? `<a class="ccard" href="${esc(href)}"${ext(href)}>${inner}</a>`
            : `<div class="ccard">${inner}</div>`;
        })
        .join("");
      return `<section ${at("ccs")}>${head2(b)}${cards ? `<div class="cgrid">${cards}</div>` : ""}${
        blk.note ? `<p class="cnote">${fmt(blk.note)}</p>` : ""
      }</section>`;
    }
    default:
      return "";
  }
}

function renderFooter(f: SiteFooter) {
  const parts = [
    f.title ? `<b>${inl(f.title)}</b>` : "",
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
  const d = (p.description || plainText(p.hero.subtitle) || "").replace(/\s+/g, " ").trim();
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
  const visible = page.blocks.filter((b) => !b.hidden);
  const css = `${themeVars(page.theme, page.hero)}${BASE_CSS}${page.theme.style === "notice" ? NOTICE_CSS : ""}`;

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
    ...visible.map((b, i) => renderBlock(b, page, mediaBase, visible[i + 1]?.gap === "join")),
    renderFooter(page.footer),
  ]
    .filter(Boolean)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="bn">
<head>
${meta}
<style>${css}</style>
</head>
<body>
<div class="page">
${body}
</div>
${renderFab(page.contact)}
</body>
</html>`;
}
