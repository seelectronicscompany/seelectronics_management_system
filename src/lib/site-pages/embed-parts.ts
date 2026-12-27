import { esc, fmt, imageUrl, inl, linkOrPhone } from "./render";
import type { BlockOf, SiteBlock, SiteContact } from "./types";

/**
 * "Embed" output of a Page Builder page: a bare HTML fragment (no <html>, no
 * topbar / hero / footer) that the main site's home page pulls in and shows as
 * its own sections. Everything is scoped under `.seh` so it cannot collide with
 * the host page's styles.
 */

export type EmbedPage = { blocks: SiteBlock[]; contact: SiteContact };

const HEX = /^#[0-9a-fA-F]{6}$/;

export const EMBED_CSS = `
.seh{--seh-dark:#0b1a45;--seh-card:#13265c;--seh-line:rgba(15,23,42,.1);--seh-dline:rgba(255,255,255,.1);--seh-ink:#0f172a;--seh-mut:#475569;--seh-lmut:#a9b6d3;--seh-blue:#0b5ed7;--seh-acc:#ffc21a;--seh-ok:#0e9f6e;font-family:"Hind Siliguri","Anek Bangla",system-ui,sans-serif;color:var(--seh-ink);line-height:1.65;text-align:left}
.seh *,.seh *:before,.seh *:after{box-sizing:border-box}
.seh h2,.seh h3,.seh h4,.seh p{margin:0}
.seh-sec{padding:44px 0;background:#eef2f7}
.seh-sec.dark{background:var(--seh-dark);color:#f8fafc}
.seh-sec.join{padding-top:0}
.seh-wrap{width:100%;max-width:1280px;margin:0 auto;padding:0 10px}
.seh-head{text-align:center;max-width:760px;margin:0 auto 26px}
.seh-kick{display:inline-block;font-size:13px;font-weight:700;letter-spacing:.4px;color:var(--seh-blue);background:rgba(11,94,215,.1);padding:4px 12px;border-radius:4px;margin-bottom:10px}
.dark .seh-kick{color:var(--seh-acc);background:rgba(255,194,26,.12)}
.seh-title{font-family:"Anek Bangla","Hind Siliguri",sans-serif;font-size:clamp(23px,3vw,36px);font-weight:700;line-height:1.3;margin-bottom:10px}
.seh-desc{color:var(--seh-mut);font-size:15.5px}
.dark .seh-desc{color:var(--seh-lmut)}
.seh-filter{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-bottom:22px}
.seh-fbtn{padding:8px 15px;border-radius:5px;border:1px solid var(--seh-line);background:#fff;color:var(--seh-ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.seh-fbtn.on{background:var(--seh-dark);color:#fff;border-color:var(--seh-dark)}
.seh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.seh-card{position:relative;display:flex;flex-direction:column;background:#fff;border:1px solid var(--seh-line);border-radius:6px;overflow:hidden;transition:transform .25s,box-shadow .25s,border-color .25s}
.seh-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(15,23,42,.09);border-color:rgba(11,94,215,.45)}
.seh-card[hidden]{display:none}
.seh-badge{position:absolute;top:10px;left:10px;z-index:2;background:#0f172a;color:var(--seh-acc);font-size:12px;font-weight:700;padding:3px 10px;border-radius:4px}
.seh-img{height:200px;display:grid;place-items:center;padding:14px;background:linear-gradient(145deg,#0b1637,#1a2f6e);overflow:hidden}
.seh-img img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.seh-img span{font-size:46px;opacity:.75}
.seh-body{padding:15px;flex:1;display:flex;flex-direction:column}
.seh-cat{font-size:12.5px;font-weight:700;color:var(--seh-blue);margin-bottom:3px}
.seh-name{font-size:18px;font-weight:700;line-height:1.35;margin-bottom:6px}
.seh-short{font-size:14.5px;color:var(--seh-mut);margin-bottom:12px;flex:1}
.seh-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:11px;border-top:1px solid var(--seh-line)}
.seh-price{font-weight:700;font-size:17px;line-height:1.3}
.seh-price small{display:block;font-size:12px;color:var(--seh-ok);font-weight:600}
.seh-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:9px 15px;border-radius:5px;border:1px solid var(--seh-line);background:transparent;color:var(--seh-ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap}
.seh-btn:hover{border-color:var(--seh-blue);color:var(--seh-blue)}
.seh-btn.pri{background:linear-gradient(135deg,#0b5ed7,#12296b);border-color:transparent;color:#fff;box-shadow:0 6px 16px rgba(11,94,215,.26)}
.seh-btn.pri:hover{color:#fff;filter:brightness(1.08)}
.seh-srv{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.seh-scard{background:var(--seh-card);border:1px solid var(--seh-dline);border-radius:6px;padding:20px;transition:transform .25s,border-color .25s}
.seh-scard:hover{border-color:var(--seh-acc);transform:translateY(-3px)}
.seh-sec:not(.dark) .seh-scard{background:#fff;border-color:var(--seh-line)}
.seh-ico{width:46px;height:46px;border-radius:6px;background:rgba(255,194,26,.13);display:grid;place-items:center;font-size:22px;margin-bottom:14px;overflow:hidden}
.seh-ico img{width:100%;height:100%;object-fit:cover}
.seh-scard h3{font-size:18px;font-weight:700;margin-bottom:6px;line-height:1.35}
.seh-scard p{color:var(--seh-lmut);font-size:14.5px}
.seh-sec:not(.dark) .seh-scard p{color:var(--seh-mut)}
.seh-faq{max-width:860px;margin:0 auto}
.seh-sub{font-size:20px;font-weight:700;margin-bottom:12px}
.seh-qa{background:#fff;border:1px solid var(--seh-line);border-radius:6px;margin-bottom:9px;overflow:hidden;color:var(--seh-ink)}
.seh-q{width:100%;text-align:left;padding:13px 15px;background:none;border:0;font:inherit;font-weight:700;font-size:15.5px;color:inherit;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px}
.seh-q i{font-style:normal;font-size:19px;line-height:1;color:var(--seh-blue);flex:none}
.seh-a{display:none;padding:0 15px 14px;color:var(--seh-mut);font-size:14.5px}
.seh-qa.open .seh-a{display:block}
.seh-info{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.seh-ibox{display:block;background:var(--seh-dark);color:#fff;padding:16px;border-radius:6px;border:1px solid var(--seh-dline);text-decoration:none}
.seh-ibox small{display:block;color:var(--seh-acc);font-weight:600;font-size:14px}
.seh-ibox b{display:block;font-size:16.5px;margin-top:4px}
.seh-ibox p{font-size:15px;margin-top:4px;color:#e6ecfa}
.seh-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.seh-step{text-align:center;padding:20px 12px;background:#fff;border:1px solid var(--seh-line);border-radius:6px}.seh-step span{width:48px;height:48px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:var(--seh-blue);color:#fff;font-size:19px;font-weight:800}.seh-step h3{font-size:17px;font-weight:700;margin-bottom:6px}.seh-step p{color:var(--seh-mut);font-size:14.5px}.seh-cta{text-align:center;max-width:760px;margin:0 auto}.seh-ctab{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;margin-top:18px}.dark .seh-btn:not(.pri){color:#fff;border-color:rgba(255,255,255,.5)}.dark .seh-btn.pri{background:var(--seh-acc);color:#0f172a;box-shadow:none}.seh-note{text-align:center;color:var(--seh-mut);font-size:14px;margin-top:12px}
.seh-text{max-width:860px;margin:0 auto;font-size:15.5px;color:var(--seh-mut)}
.seh-text p+p{margin-top:10px}
.seh-text.c{text-align:center}
.seh-back{position:fixed;inset:0;z-index:2000;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(4,7,14,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.seh-back.show{display:flex}
.seh-modal{position:relative;width:100%;max-width:840px;max-height:92vh;overflow-y:auto;background:#fff;border-radius:8px;animation:sehIn .26s ease}
@keyframes sehIn{from{opacity:0;transform:scale(.95)}to{opacity:1;transform:scale(1)}}
.seh-x{position:absolute;top:10px;right:10px;z-index:3;width:34px;height:34px;border-radius:5px;border:0;background:rgba(255,255,255,.9);font-size:18px;line-height:1;cursor:pointer;color:#0f172a}
.seh-mgrid{display:grid;grid-template-columns:.95fr 1.05fr}
.seh-mleft{background:linear-gradient(145deg,#0b1637,#1a2f6e);padding:24px;display:grid;place-items:center;text-align:center}
.seh-mleft img{max-width:100%;max-height:260px;object-fit:contain}
.seh-mleft b{display:block;margin-top:14px;color:var(--seh-acc);font-size:13.5px}
.seh-mright{padding:22px}
.seh-mright h3{font-size:21px;line-height:1.35;margin:3px 0 7px}
.seh-mprice{font-size:20px;font-weight:700;margin-bottom:6px}
.seh-mprice span{font-size:13.5px;color:var(--seh-ok);font-weight:600}
.seh-spec{width:100%;border-collapse:collapse;margin:12px 0 18px;font-size:14.5px}
.seh-spec td{padding:8px 0;border-bottom:1px solid #e2e8f0;vertical-align:top}
.seh-spec td:first-child{color:var(--seh-mut);font-weight:600;padding-right:12px;width:42%}
.seh-spec td:last-child{text-align:right;font-weight:700}
.seh-acts{display:flex;gap:9px;flex-wrap:wrap}
.seh-acts .seh-btn{flex:1 1 auto;padding:11px 14px}
@media(max-width:992px){.seh-steps{grid-template-columns:repeat(2,1fr)}.seh-srv{grid-template-columns:repeat(2,1fr)}.seh-mgrid{grid-template-columns:1fr}.seh-mleft img{max-height:190px}}
@media(max-width:640px){.seh-sec{padding:34px 0}.seh-wrap{padding:0 8px}.seh-info{grid-template-columns:1fr}.seh-srv{grid-template-columns:1fr 1fr;gap:8px}.seh-scard{padding:14px 12px}.seh-scard h3{font-size:15.5px}.seh-scard p{font-size:13.5px}.seh-ico{width:40px;height:40px;font-size:19px;margin-bottom:10px}.seh-steps{gap:8px}.seh-step{padding:16px 8px}.seh-grid{grid-template-columns:1fr 1fr;gap:8px}.seh-img{height:128px;padding:10px}.seh-body{padding:10px}.seh-name{font-size:15px}.seh-short{font-size:13px;margin-bottom:9px}.seh-meta{flex-direction:column;align-items:stretch;gap:8px}.seh-price{font-size:15.5px}.seh-meta .seh-btn{width:100%;padding:8px 6px;font-size:13px}.seh-badge{top:6px;left:6px;font-size:11px;padding:2px 7px}.seh-mright{padding:16px}.seh-head{margin-bottom:20px}}
@media(max-width:340px){.seh-grid{grid-template-columns:1fr}}
`.replace(/\n/g, "");

/** Filter buttons, product popup and FAQ toggle (delegated; safe to run twice). */
export const EMBED_JS = `(function(){if(window.__sehOn)return;window.__sehOn=1;var back;function close(){if(back){back.classList.remove("show");document.documentElement.style.overflow=""}}
document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;
var f=t.closest(".seh-fbtn");if(f){var box=f.closest(".seh-sec");box.querySelectorAll(".seh-fbtn").forEach(function(b){b.classList.toggle("on",b===f)});var c=f.getAttribute("data-cat");box.querySelectorAll(".seh-card").forEach(function(k){k.hidden=!!c&&k.getAttribute("data-cat")!==c});return}
var o=t.closest("[data-seh-open]");if(o){var card=o.closest(".seh-card"),tpl=card&&card.querySelector("template");if(!tpl)return;if(!back){back=document.createElement("div");back.className="seh seh-back";document.body.appendChild(back)}back.innerHTML='<div class="seh-modal" role="dialog" aria-modal="true"><button class="seh-x" type="button" aria-label="বন্ধ করুন">✕</button>'+tpl.innerHTML+"</div>";back.classList.add("show");document.documentElement.style.overflow="hidden";return}
if(t.closest(".seh-x")||t===back){close();return}
var q=t.closest(".seh-q");if(q){var qa=q.parentNode,on=qa.classList.toggle("open");var i=q.querySelector("i");if(i)i.textContent=on?"−":"+"}});
document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});})();`;

const secAttrs = (b: SiteBlock, dark = false) => {
  const bg = HEX.test(b.bg) ? b.bg : "";
  const color = HEX.test(b.color) ? b.color : "";
  const cls = ["seh-sec", dark ? "dark" : "", b.gap === "join" ? "join" : ""].filter(Boolean).join(" ");
  const style = [bg ? `background:${bg}` : "", color ? `color:${color}` : ""].filter(Boolean).join(";");
  return `class="${cls}"${b.anchor ? ` id="${esc(b.anchor)}"` : ""}${style ? ` style="${style}"` : ""}`;
};

const head = (b: SiteBlock, intro = "") =>
  b.kicker || b.heading || intro
    ? `<div class="seh-head">${b.kicker ? `<span class="seh-kick">${inl(b.kicker, false)}</span>` : ""}${
        b.heading ? `<h2 class="seh-title">${inl(b.heading, false)}</h2>` : ""
      }${intro ? `<p class="seh-desc">${fmt(intro)}</p>` : ""}</div>`
    : "";

const newTab = (href: string) => (/^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener"' : "");

export function renderProductsBlock(b: BlockOf<"products">, contact: SiteContact, mediaBase: string): string {
  const items = b.items.filter((it) => it.title);
  const cats = [...new Set(items.map((it) => it.category).filter(Boolean))];
  const detail = b.detailLabel || "বিস্তারিত দেখুন";
  const callHref = contact.phone ? `tel:${contact.phone}` : "";
  const filter =
    cats.length > 1
      ? `<div class="seh-filter"><button type="button" class="seh-fbtn on" data-cat="">সব পণ্য</button>${cats
          .map((c) => `<button type="button" class="seh-fbtn" data-cat="${esc(c)}">${esc(c)}</button>`)
          .join("")}</div>`
      : "";
  const cards = items
    .map((it) => {
      const src = imageUrl(it.image, mediaBase);
      const img = src ? `<img src="${esc(src)}" alt="${esc(it.title)}" loading="lazy">` : `<span>⚡</span>`;
      const specs = it.specs.filter((s) => s.label && s.value);
      const wa = contact.whatsapp
        ? `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`আমি "${it.title}" পণ্যটি সম্পর্কে বিস্তারিত জানতে ও অর্ডার করতে চাই।`)}`
        : "";
      const orderHref = linkOrPhone(it.orderHref) || wa || callHref;
      const price = it.price || "দাম জানতে কল করুন";
      return `<article class="seh-card" data-cat="${esc(it.category)}">${
        it.badge ? `<span class="seh-badge">${esc(it.badge)}</span>` : ""
      }<div class="seh-img">${img}</div><div class="seh-body">${
        it.category ? `<div class="seh-cat">${esc(it.category)}</div>` : ""
      }<h3 class="seh-name">${esc(it.title)}</h3><p class="seh-short">${fmt(it.short)}</p><div class="seh-meta"><div class="seh-price">${esc(price)}${
        it.warranty ? `<small>${esc(it.warranty)}</small>` : ""
      }</div><button type="button" class="seh-btn" data-seh-open>🔍 ${esc(detail)}</button></div></div><template><div class="seh-mgrid"><div class="seh-mleft"><div>${img}${
        it.badge ? `<b>${esc(it.badge)}</b>` : ""
      }</div></div><div class="seh-mright">${it.category ? `<div class="seh-cat">${esc(it.category)}</div>` : ""}<h3>${esc(
        it.title,
      )}</h3><div class="seh-mprice">${esc(price)}${it.warranty ? ` <span>(${esc(it.warranty)})</span>` : ""}</div><p class="seh-short">${fmt(
        it.short,
      )}</p>${
        specs.length
          ? `<table class="seh-spec"><tbody>${specs
              .map((s) => `<tr><td>${esc(s.label)}</td><td>${esc(s.value)}</td></tr>`)
              .join("")}</tbody></table>`
          : ""
      }<div class="seh-acts">${
        orderHref ? `<a class="seh-btn pri" href="${esc(orderHref)}"${newTab(orderHref)}>🛒 ${esc(b.orderLabel || "অর্ডার / কোটেশন নিন")}</a>` : ""
      }${callHref ? `<a class="seh-btn" href="${esc(callHref)}">📞 ${esc(b.callLabel || "সরাসরি কল করুন")}</a>` : ""}</div></div></div></template></article>`;
    })
    .join("");
  return `<div class="seh-wrap">${head(b, b.intro)}${filter}<div class="seh-grid">${cards}</div></div>`;
}

function renderEmbedBlock(b: SiteBlock, page: EmbedPage, mediaBase: string): string {
  if (b.hidden) return "";
  switch (b.type) {
    case "products":
      return `<section ${secAttrs(b)}>${renderProductsBlock(b, page.contact, mediaBase)}</section>`;
    case "tiles": {
      const cards = b.items
        .filter((it) => it.title || it.text)
        .map((it) => {
          const src = imageUrl(it.image, mediaBase);
          const ico = src ? `<img src="${esc(src)}" alt="" loading="lazy">` : esc(it.icon);
          return `<div class="seh-scard">${ico ? `<div class="seh-ico">${ico}</div>` : ""}<h3>${inl(it.title, false)}</h3><p>${fmt(it.text)}</p></div>`;
        })
        .join("");
      return `<section ${secAttrs(b, !HEX.test(b.bg))}><div class="seh-wrap">${head(b, b.intro)}<div class="seh-srv">${cards}</div></div></section>`;
    }
    case "faq": {
      const qa = b.items
        .filter((it) => it.q)
        .map(
          (it, i) =>
            `<div class="seh-qa${i === 0 ? " open" : ""}"><button type="button" class="seh-q">${inl(it.q, false)}<i>${i === 0 ? "−" : "+"}</i></button><div class="seh-a">${fmt(it.a)}</div></div>`,
        )
        .join("");
      return `<section ${secAttrs(b)}><div class="seh-wrap"><div class="seh-faq">${
        b.kicker ? head({ ...b, heading: "" } as SiteBlock) : ""
      }${b.heading ? `<h3 class="seh-sub">${inl(b.heading, false)}</h3>` : ""}${qa}</div></div></section>`;
    }
    case "cards": {
      const boxes = b.items
        .filter((it) => it.label || it.value || it.text)
        .map((it) => {
          const href = linkOrPhone(it.href);
          const inner = `${it.label ? `<small>${esc(it.label)}</small>` : ""}${it.value ? `<b>${esc(it.value)}</b>` : ""}${it.text ? `<p>${fmt(it.text)}</p>` : ""}`;
          return href ? `<a class="seh-ibox" href="${esc(href)}"${newTab(href)}>${inner}</a>` : `<div class="seh-ibox">${inner}</div>`;
        })
        .join("");
      return `<section ${secAttrs(b)}><div class="seh-wrap">${head(b)}<div class="seh-info">${boxes}</div>${
        b.note ? `<p class="seh-note">${fmt(b.note)}</p>` : ""
      }</div></section>`;
    }
    case "steps": {
      const bn = (n: number) => String(n).padStart(2, "0").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
      const cards = b.items
        .filter((it) => it.title || it.text)
        .map(
          (it, i) =>
            `<div class="seh-step"><span>${b.numerals === "en" ? String(i + 1).padStart(2, "0") : bn(i + 1)}</span><h3>${inl(it.title, false)}</h3><p>${fmt(it.text)}</p></div>`,
        )
        .join("");
      return `<section ${secAttrs(b)}><div class="seh-wrap">${head(b, b.intro)}<div class="seh-steps">${cards}</div>${
        b.note ? `<p class="seh-note">${b.noteLabel ? `<b>${esc(b.noteLabel)}</b> ` : ""}${fmt(b.note)}</p>` : ""
      }</div></section>`;
    }
    case "note": {
      const btns = b.actions
        .map((a) => {
          const href = linkOrPhone(a.href, a.style === "whatsapp");
          return href && a.label ? `<a class="seh-btn${a.style === "link" ? "" : " pri"}" href="${esc(href)}"${newTab(href)}>${esc(a.label)}</a>` : "";
        })
        .join("");
      return `<section ${secAttrs(b, !HEX.test(b.bg))}><div class="seh-wrap"><div class="seh-cta">${
        b.heading ? `<h2 class="seh-title">${inl(b.heading, false)}</h2>` : ""
      }${b.text ? `<p class="seh-desc">${b.label ? `<b>${esc(b.label)}</b> ` : ""}${fmt(b.text)}</p>` : ""}${
        btns ? `<div class="seh-ctab">${btns}</div>` : ""
      }</div></div></section>`;
    }
    case "text": {
      const paras = b.body
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${fmt(p)}</p>`)
        .join("");
      return `<section ${secAttrs(b)}><div class="seh-wrap">${head(b)}<div class="seh-text${b.align === "center" ? " c" : ""}">${paras}</div></div></section>`;
    }
    default:
      return "";
  }
}

/** Blocks shown by the embed: products, tiles, steps, note (call to action), faq, cards and text. */
export function renderEmbedHtml(page: EmbedPage, mediaBase: string): string {
  const body = page.blocks.map((b) => renderEmbedBlock(b, page, mediaBase)).join("");
  if (!body) return "";
  return `<div class="seh" data-seh-root><style>${EMBED_CSS}</style>${body}<script>${EMBED_JS}</script></div>`;
}
