import z from "zod";

// ---------------------------------------------------------------------------
// Page Builder ("পেজ বিল্ডার") — shared page model.
// Pure module (no server-only imports): used by the server actions (validation),
// the public HTML renderer and the admin editor (live preview).
// ---------------------------------------------------------------------------

/** Object-key prefix of images uploaded through the Page Builder. */
export const SITE_PAGE_KEY_PREFIX = "site-pages/";

/** "#rrggbb" — the only colour form accepted (safe to inline into CSS). */
const HEX = /^#[0-9a-fA-F]{6}$/;
const color = (fallback: string) =>
  z
    .string()
    .trim()
    .transform((v) => (HEX.test(v) ? v.toLowerCase() : fallback))
    .catch(fallback)
    .default(fallback);
/** Optional colour override: "" = not set. */
const optColor = z
  .string()
  .trim()
  .transform((v) => (HEX.test(v) ? v.toLowerCase() : ""))
  .catch("")
  .default("");

const str = (max: number) => z.string().trim().max(max, `সর্বোচ্চ ${max} অক্ষর`).default("");
/** Multi-line text: keep inner newlines, trim the ends, normalise CRLF. */
const text = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().max(max, `সর্বোচ্চ ${max} অক্ষর`))
    .default("");

/** Anchor id for in-page links (#overview). ascii only. */
const anchor = z
  .string()
  .trim()
  .transform((v) =>
    v
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60),
  )
  .default("");

// ------------------------------- Theme -------------------------------------

export const themeSchema = z.object({
  primary: color("#0867b2"),
  deep: color("#073b78"),
  accent: color("#168bd0"),
  light: color("#dcecff"),
  ink: color("#173329"),
  muted: color("#66766f"),
  heading: color("#143d2c"),
  bodyFrom: color("#061b45"),
  bodyVia: color("#0b3978"),
  bodyTo: color("#0876a8"),
  topbarFrom: color("#061b45"),
  topbarVia: color("#075da1"),
  topbarTo: color("#0787b8"),
  heroCardFrom: color("#0867b2"),
  heroCardTo: color("#073b78"),
  heroHighlight: color("#bfe1ff"),
  tileBg: color("#fafdff"),
  tileBorder: color("#d4e4f5"),
  bandBg: color("#062b65"),
  bandText: color("#ffffff"),
  footerBg: color("#062653"),
  footerText: color("#d4e9dc"),
  /** ✓ / ✕ comparison boxes ("compare" block). */
  ok: color("#157347"),
  bad: color("#b3261e"),
  /**
   * Overall design: "classic" = the phone-width card (ips-care), "notice" =
   * full-width notice layout with numbered section headings (warranty).
   */
  style: z.enum(["classic", "notice"]).catch("classic").default("classic"),
});
export type SiteTheme = z.infer<typeof themeSchema>;

/** Labels for the editor's colour pickers (same order as the schema). */
export const THEME_STYLES: { value: SiteTheme["style"]; label: string }[] = [
  { value: "classic", label: "ক্লাসিক — মোবাইল কার্ড (IPS কেয়ার)" },
  { value: "notice", label: "নোটিশ — পুরো প্রস্থ, নম্বরসহ শিরোনাম (ওয়ারেন্টি)" },
];

export const THEME_LABELS: { key: Exclude<keyof SiteTheme, "style">; label: string; group: string }[] = [
  { key: "primary", label: "প্রধান রং (বাটন, নম্বর)", group: "মূল রং" },
  { key: "deep", label: "গাঢ় রং (শিরোনাম)", group: "মূল রং" },
  { key: "accent", label: "অ্যাকসেন্ট (পিল, নোটের দাগ)", group: "মূল রং" },
  { key: "light", label: "হালকা রং (পেজের ব্যাকগ্রাউন্ড)", group: "মূল রং" },
  { key: "heading", label: "সেকশন শিরোনামের রং", group: "লেখা" },
  { key: "ink", label: "সাধারণ লেখার রং", group: "লেখা" },
  { key: "muted", label: "হালকা লেখার রং", group: "লেখা" },
  { key: "bodyFrom", label: "বাইরের ব্যাকগ্রাউন্ড ১", group: "বাইরের ব্যাকগ্রাউন্ড (ডেস্কটপ)" },
  { key: "bodyVia", label: "বাইরের ব্যাকগ্রাউন্ড ২", group: "বাইরের ব্যাকগ্রাউন্ড (ডেস্কটপ)" },
  { key: "bodyTo", label: "বাইরের ব্যাকগ্রাউন্ড ৩", group: "বাইরের ব্যাকগ্রাউন্ড (ডেস্কটপ)" },
  { key: "topbarFrom", label: "টপবার রং ১", group: "টপবার" },
  { key: "topbarVia", label: "টপবার রং ২", group: "টপবার" },
  { key: "topbarTo", label: "টপবার রং ৩", group: "টপবার" },
  { key: "heroCardFrom", label: "হিরো কার্ড রং ১", group: "হিরো ব্যানার" },
  { key: "heroCardTo", label: "হিরো কার্ড রং ২", group: "হিরো ব্যানার" },
  { key: "heroHighlight", label: "হাইলাইট লেখার রং", group: "হিরো ব্যানার" },
  { key: "tileBg", label: "কার্ডের ব্যাকগ্রাউন্ড", group: "কার্ড" },
  { key: "tileBorder", label: "কার্ডের বর্ডার", group: "কার্ড" },
  { key: "bandBg", label: "গাঢ় সার্ভিস ব্যান্ডের রং", group: "সার্ভিস ব্যান্ড" },
  { key: "bandText", label: "সার্ভিস ব্যান্ডের লেখা", group: "সার্ভিস ব্যান্ড" },
  { key: "footerBg", label: "ফুটারের রং", group: "ফুটার" },
  { key: "footerText", label: "ফুটারের লেখা", group: "ফুটার" },
  { key: "ok", label: "✓ সচল বক্সের রং", group: "তুলনা বক্স (✓ / ✕)" },
  { key: "bad", label: "✕ বাতিল বক্সের রং", group: "তুলনা বক্স (✓ / ✕)" },
];

// ------------------------------- Header parts ------------------------------

export const topbarSchema = z.object({
  brand: str(60),
  tag: str(40),
  logoText: str(6),
  /** Uploaded image key or https URL ("" = show logoText). */
  logoImage: str(1000),
  /** Second part of the brand name, shown in the accent colour. */
  brandAccent: str(60),
  /** Where the logo/brand links to ("" = not a link). */
  href: str(500),
  /** Small menu on the right; `highlight` = accent-coloured button (always visible). */
  links: z
    .array(z.object({ label: str(40), href: str(500), highlight: z.boolean().default(false) }))
    .max(6, "সর্বোচ্চ ৬টি")
    .default([]),
});
export type SiteTopbar = z.infer<typeof topbarSchema>;

export const sideItemSchema = z.object({
  text: str(60),
  color: color("#0867b2"),
  /** "#anchor", "/page/other", https://… or tel: — optional. */
  href: str(500),
});
export type SiteSideItem = z.infer<typeof sideItemSchema>;

export const heroSchema = z.object({
  enabled: z.boolean().default(true),
  /** Small white flag pill at the top-left of the banner. */
  flag: str(60),
  /** Round logo inside the flag (uploaded key or https URL; "" = colour mark). */
  flagImage: str(1000),
  flagHref: str(500),
  eyebrow: str(80),
  /** Headline; new lines are kept. */
  title: text(200),
  /** Big highlighted phrase under the headline. */
  highlight: str(60),
  subtitle: text(500),
  pill: str(80),
  /** Uploaded image key or https URL. */
  image: str(1000),
  /** 0.05 – 1 */
  imageOpacity: z.coerce.number().min(0.05).max(1).catch(1).default(1),
  /** Where the photo shows: whole banner, or faded in from one side. */
  imageSide: z.enum(["full", "right", "left"]).catch("full").default("full"),
  /** CSS background-position keyword pair, e.g. "72% center". */
  imagePosition: z
    .string()
    .trim()
    .transform((v) => (/^[a-z0-9%. ]{1,30}$/i.test(v) ? v : "center"))
    .catch("center")
    .default("center"),
  /** Banner colour behind/without a photo. */
  bg: color("#06285f"),
  sideItems: z.array(sideItemSchema).max(8, "সর্বোচ্চ ৮টি").default([]),
});
export type SiteHero = z.infer<typeof heroSchema>;

export const contactSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d+]/g, "").slice(0, 20))
    .default(""),
  whatsapp: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, "").slice(0, 20))
    .default(""),
  /** Floating call / WhatsApp buttons. */
  showFab: z.boolean().default(true),
});
export type SiteContact = z.infer<typeof contactSchema>;

export const footerSchema = z.object({
  title: str(120),
  /** One line per entry. */
  lines: z.array(str(300)).max(12).default([]),
  /** Small print at the bottom. */
  note: str(400),
});
export type SiteFooter = z.infer<typeof footerSchema>;

// ------------------------------- Blocks ------------------------------------

const blockBase = {
  id: z.string().trim().min(1).max(60),
  anchor,
  /** "01 / OVERVIEW" */
  kicker: str(60),
  heading: str(200),
  /** Per-block overrides ("" = theme default). */
  bg: optColor,
  color: optColor,
  hidden: z.boolean().default(false),
  /** Spacing: "join" = stick to the block above, "flush" = no space below. */
  gap: z.enum(["normal", "join", "flush"]).catch("normal").default("normal"),
};

/** Optional buttons under a block. `href` may also be a bare phone number. */
export const actionSchema = z.object({
  label: str(80),
  href: str(500),
  style: z.enum(["call", "whatsapp", "link"]).catch("link").default("link"),
});
export type SiteAction = z.infer<typeof actionSchema>;
const actions = z.array(actionSchema).max(6, "সর্বোচ্চ ৬টি বাটন").default([]);

const titled = z.object({ title: str(150), text: text(1500) });

export const tilesBlockSchema = z.object({
  ...blockBase,
  type: z.literal("tiles"),
  intro: text(1500),
  items: z
    .array(
      z.object({
        /** Emoji / short text icon. */
        icon: str(16),
        /** Optional uploaded image key or https URL (wins over the emoji). */
        image: str(1000),
        title: str(150),
        text: text(1000),
      }),
    )
    .max(24)
    .default([]),
});

export const stepsBlockSchema = z.object({
  ...blockBase,
  type: z.literal("steps"),
  intro: text(1500),
  items: z.array(titled).max(30).default([]),
  /** Optional note under the list (bold label + text). */
  noteLabel: str(80),
  note: text(2000),
  numerals: z.enum(["bn", "en"]).catch("bn").default("bn"),
  /** "cards" = side-by-side cards on wide screens (number left, text right). */
  layout: z.enum(["list", "cards"]).catch("list").default("list"),
});

export const noteBlockSchema = z.object({
  ...blockBase,
  type: z.literal("note"),
  label: str(80),
  text: text(3000),
  /** Emoji shown at the left ("" = none). */
  icon: str(16),
  /** Left-bar colour: accent (default), primary, or yellow warning. */
  variant: z.enum(["accent", "primary", "warn"]).catch("accent").default("accent"),
  actions,
});

export const bandBlockSchema = z.object({
  ...blockBase,
  type: z.literal("band"),
  text: text(1500),
  items: z.array(titled).max(24).default([]),
});

export const warningBlockSchema = z.object({
  ...blockBase,
  type: z.literal("warning"),
  items: z.array(text(1000)).max(30).default([]),
  actions,
});

export const faqBlockSchema = z.object({
  ...blockBase,
  type: z.literal("faq"),
  items: z.array(z.object({ q: str(300), a: text(3000) })).max(40).default([]),
});

export const contactBlockSchema = z.object({
  ...blockBase,
  type: z.literal("contact"),
  text: text(1500),
  buttonLabel: str(80),
  /** Number the button dials ("" = page contact phone). */
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d+]/g, "").slice(0, 20))
    .default(""),
  linkLabel: str(120),
  linkHref: str(500),
});

export const imageBlockSchema = z.object({
  ...blockBase,
  type: z.literal("image"),
  image: str(1000),
  caption: text(500),
  href: str(500),
  rounded: z.boolean().default(true),
});

export const textBlockSchema = z.object({
  ...blockBase,
  type: z.literal("text"),
  /** Paragraphs separated by a blank line. **bold** is supported. */
  body: text(10000),
  align: z.enum(["left", "center"]).catch("left").default("left"),
  actions,
});

/** Horizontal row of quick-jump pills. */
export const linksBlockSchema = z.object({
  ...blockBase,
  type: z.literal("links"),
  items: z.array(z.object({ label: str(60), href: str(500) })).max(16).default([]),
});

/** Side-by-side ✓ / ✕ boxes (e.g. warranty valid vs void). */
export const compareBlockSchema = z.object({
  ...blockBase,
  type: z.literal("compare"),
  intro: text(1500),
  boxes: z
    .array(
      z.object({
        tone: z.enum(["ok", "bad", "neutral"]).catch("neutral").default("neutral"),
        /** Shown in the round badge and as each point's bullet. */
        icon: str(8),
        title: str(150),
        items: z.array(text(600)).max(30).default([]),
      }),
    )
    .max(4)
    .default([]),
});

export const tableBlockSchema = z.object({
  ...blockBase,
  type: z.literal("table"),
  columns: z.array(str(120)).max(6).default([]),
  rows: z.array(z.array(text(600)).max(6)).max(40).default([]),
});

/** Grid of contact cards on a dark background (phone, WhatsApp, address…). */
export const cardsBlockSchema = z.object({
  ...blockBase,
  type: z.literal("cards"),
  items: z
    .array(
      z.object({
        /** Small label on top. */
        label: str(80),
        /** Big highlighted line. */
        value: str(120),
        /** Normal text (e.g. an address). */
        text: text(400),
        /** Link or bare phone number ("" = not clickable). */
        href: str(500),
      }),
    )
    .max(12)
    .default([]),
  note: text(600),
});

/** Default rows of a product's specification table (the owner only fills in the values). */
export const PRODUCT_SPEC_LABELS = ["ক্ষমতা (Capacity)", "ওয়েভ টাইপ", "ট্রান্সফরমার", "ডিসি সিস্টেম", "চার্জিং অ্যাম্পিয়ার", "প্রোটেকশন"];

/** Product cards; "বিস্তারিত দেখুন" opens a popup with a fixed specification table. */
export const productsBlockSchema = z.object({
  ...blockBase,
  type: z.literal("products"),
  intro: text(1500),
  detailLabel: str(60),
  orderLabel: str(60),
  callLabel: str(60),
  items: z
    .array(
      z.object({
        /** Uploaded image key or https URL. */
        image: str(1000),
        /** Small tag on the picture, e.g. "নিজস্ব উৎপাদন". */
        badge: str(40),
        /** Group name; also the filter button, e.g. "নিজস্ব আইপিএস". */
        category: str(60),
        title: str(150),
        short: text(500),
        price: str(40),
        warranty: str(80),
        specs: z.array(z.object({ label: str(80), value: str(200) })).max(16).default([]),
        /** Where the order button goes ("" = WhatsApp / call of the page contact). */
        orderHref: str(500),
      }),
    )
    .max(60)
    .default([]),
});

export const blockSchema = z.discriminatedUnion("type", [
  tilesBlockSchema,
  stepsBlockSchema,
  noteBlockSchema,
  bandBlockSchema,
  warningBlockSchema,
  faqBlockSchema,
  contactBlockSchema,
  imageBlockSchema,
  textBlockSchema,
  linksBlockSchema,
  compareBlockSchema,
  tableBlockSchema,
  cardsBlockSchema,
  productsBlockSchema,
]);
export type SiteBlock = z.infer<typeof blockSchema>;
export type SiteBlockType = SiteBlock["type"];
export type BlockOf<T extends SiteBlockType> = Extract<SiteBlock, { type: T }>;

export const BLOCK_TYPES: { type: SiteBlockType; label: string; hint: string }[] = [
  { type: "tiles", label: "আইকন কার্ড (২ কলাম)", hint: "আইকন/ছবি + শিরোনাম + ছোট লেখা" },
  { type: "steps", label: "নম্বরসহ তালিকা (টিপস)", hint: "১, ২, ৩… করে নিয়ম/টিপস, নিচে নোট" },
  { type: "note", label: "নোট বক্স", hint: "বোল্ড লেবেল + লেখা" },
  { type: "band", label: "গাঢ় সার্ভিস ব্যান্ড", hint: "গাঢ় ব্যাকগ্রাউন্ডে ২ কলাম আইটেম" },
  { type: "warning", label: "সতর্কতা বক্স", hint: "শিরোনাম + বুলেট তালিকা" },
  { type: "faq", label: "প্রশ্ন ও উত্তর (FAQ)", hint: "ক্লিক করলে উত্তর খোলে" },
  { type: "contact", label: "যোগাযোগ কার্ড", hint: "লেখা + কল বাটন" },
  { type: "image", label: "ছবি", hint: "একটি ছবি + ক্যাপশন" },
  { type: "text", label: "সাধারণ লেখা", hint: "শিরোনাম + প্যারাগ্রাফ" },
  { type: "links", label: "দ্রুত লিংক বার", hint: "পাশাপাশি ছোট লিংক (সেকশনে যাওয়ার জন্য)" },
  { type: "compare", label: "তুলনা বক্স (✓ / ✕)", hint: "পাশাপাশি সচল / বাতিল তালিকা" },
  { type: "table", label: "টেবিল", hint: "কলাম ও সারি" },
  { type: "products", label: "পণ্য কার্ড + বিস্তারিত টেবিল", hint: "ছবি, নাম, দাম; ক্লিক করলে স্পেসিফিকেশন টেবিল ও অর্ডার বাটন" },
  { type: "cards", label: "যোগাযোগ কার্ড গ্রিড", hint: "গাঢ় ব্যাকগ্রাউন্ডে ফোন / হোয়াটসঅ্যাপ / ঠিকানা কার্ড" },
];

// ------------------------------- Page --------------------------------------

export const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");

export const sitePageInputSchema = z.object({
  id: z.string().trim().max(60).nullish(),
  slug: z
    .string()
    .trim()
    .transform(slugify)
    .pipe(z.string().min(1, "লিংক (slug) ইংরেজি অক্ষর/সংখ্যা দিয়ে লিখুন, যেমন: ips-care")),
  title: z.string().trim().min(1, "পেজের শিরোনাম দিন").max(200, "শিরোনাম সর্বোচ্চ ২০০ অক্ষর"),
  description: text(500),
  status: z.enum(["published", "draft"]).default("draft"),
  sortOrder: z.coerce.number().int().min(-100000).max(100000).catch(0).default(0),
  theme: themeSchema.default(themeSchema.parse({})),
  topbar: topbarSchema.default(topbarSchema.parse({})),
  hero: heroSchema.default(heroSchema.parse({})),
  blocks: z.array(blockSchema).max(60, "সর্বোচ্চ ৬০টি ব্লক").default([]),
  footer: footerSchema.default(footerSchema.parse({})),
  contact: contactSchema.default(contactSchema.parse({})),
});
export type SitePageInput = z.input<typeof sitePageInputSchema>;
export type SitePageData = z.infer<typeof sitePageInputSchema>;

export const defaultTheme = (): SiteTheme => themeSchema.parse({});

/** Empty product with the standard specification rows ready to fill in. */
export const newProductItem = () => ({
  image: "", badge: "", category: "", title: "", short: "", price: "", warranty: "",
  specs: PRODUCT_SPEC_LABELS.map((label) => ({ label, value: "" })),
  orderHref: "",
});

/** Fresh block with sensible empty values. */
export function newBlock(type: SiteBlockType): SiteBlock {
  const id = `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const base = { id, type };
  switch (type) {
    case "tiles":
      return tilesBlockSchema.parse({ ...base, items: [{ icon: "⚡", title: "", text: "" }] });
    case "steps":
      return stepsBlockSchema.parse({ ...base, items: [{ title: "", text: "" }] });
    case "band":
      return bandBlockSchema.parse({ ...base, items: [{ title: "", text: "" }] });
    case "warning":
      return warningBlockSchema.parse({ ...base, heading: "⚠️ ", items: [""] });
    case "faq":
      return faqBlockSchema.parse({ ...base, items: [{ q: "", a: "" }] });
    case "contact":
      return contactBlockSchema.parse({ ...base, buttonLabel: "কল করুন" });
    case "links":
      return linksBlockSchema.parse({ ...base, items: [{ label: "", href: "" }] });
    case "compare":
      return compareBlockSchema.parse({
        ...base,
        boxes: [
          { tone: "ok", icon: "✓", title: "", items: [""] },
          { tone: "bad", icon: "✕", title: "", items: [""] },
        ],
      });
    case "table":
      return tableBlockSchema.parse({ ...base, columns: ["বিষয়", ""], rows: [["", ""]] });
    case "products":
      return productsBlockSchema.parse({ ...base, items: [newProductItem()] });
    case "cards":
      return cardsBlockSchema.parse({ ...base, items: [{ label: "হটলাইন", value: "", text: "", href: "" }] });
    default:
      return blockSchema.parse(base);
  }
}

/** Every uploaded object key referenced by a page (for cleanup). */
export function collectPageKeys(p: {
  topbar?: Partial<SiteTopbar> | null;
  hero?: Partial<SiteHero> | null;
  blocks?: unknown;
}): string[] {
  const out = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === "string" && isOwnImageKey(v)) out.add(v);
  };
  add(p.topbar?.logoImage);
  add(p.hero?.image);
  add(p.hero?.flagImage);
  for (const b of Array.isArray(p.blocks) ? (p.blocks as Record<string, unknown>[]) : []) {
    add(b?.image);
    if (Array.isArray(b?.items)) for (const it of b.items as Record<string, unknown>[]) add(it?.image);
  }
  return [...out];
}

/** Keys created by the Page Builder upload ("site-pages/<uuid>.webp"). */
export const isOwnImageKey = (v: unknown): v is string =>
  typeof v === "string" && /^site-pages\/[0-9a-f-]{36}\.webp$/i.test(v);

/**
 * Lenient read of a stored page (DB row / seed / editor state): every part is
 * re-parsed with defaults, and an invalid block is dropped instead of failing
 * the whole page.
 */
export function normalizePage(row: {
  slug?: unknown;
  title?: unknown;
  description?: unknown;
  status?: unknown;
  sortOrder?: unknown;
  theme?: unknown;
  topbar?: unknown;
  hero?: unknown;
  blocks?: unknown;
  footer?: unknown;
  contact?: unknown;
}) {
  const part = <T>(schema: z.ZodType<T>, v: unknown): T => {
    const r = schema.safeParse(v ?? {});
    return r.success ? r.data : schema.parse({});
  };
  const blocks: SiteBlock[] = [];
  for (const b of Array.isArray(row.blocks) ? row.blocks : []) {
    const r = blockSchema.safeParse(b);
    if (r.success) blocks.push(r.data);
  }
  return {
    slug: String(row.slug ?? ""),
    title: String(row.title ?? ""),
    description: typeof row.description === "string" ? row.description : "",
    status: row.status === "published" ? ("published" as const) : ("draft" as const),
    sortOrder: Number(row.sortOrder) || 0,
    theme: part(themeSchema, row.theme),
    topbar: part(topbarSchema, row.topbar),
    hero: part(heroSchema, row.hero),
    blocks,
    footer: part(footerSchema, row.footer),
    contact: part(contactSchema, row.contact),
  };
}
export type NormalizedPage = ReturnType<typeof normalizePage>;
