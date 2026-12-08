import type { CategoryTree } from "@/types/category";

/** A filter on a lot's specification fields (custom_fields). */
export interface SpecFilter {
  label: string;
  /** The custom_fields key it reads, e.g. "Metal Type". */
  field: string;
  /**
   * "exact": options are the distinct values found in the department.
   * "keywords": the field is free text, so each option matches when the value contains it
   * (gemstones are written like "Emerald, emerald cut, Colombia").
   */
  mode: "exact" | "keywords";
  keywords?: string[];
}

export interface Department {
  slug: string;
  /** Picks the department's category out of the live category tree (top level first, then sub-categories). */
  match: RegExp;
  /** Sub-categories left out of the department because another department shows them. */
  exclude?: RegExp;
  number: string;
  eyebrow: string;
  title: string;
  intro: string;
  /** The third stat in the hero line, after the lot and live counts. */
  credential: string;
  heroImage: string;
  heroAlt: string;
  consignLabel: string;
  selectionTitle: string;
  selectionIntro: string;
  filters: SpecFilter[];
  promise: { eyebrow: string; title: string; items: { icon: string; title: string; body: string }[] };
  glossary: { intro: string; items: { title: string; body: string }[] };
}

export const DEPARTMENTS: Department[] = [
  {
    slug: "jewellery",
    match: /jewel/i,
    // Watches have their own department.
    exclude: /watch/i,
    number: "01",
    eyebrow: "High Jewellery",
    title: "High Jewellery",
    intro: "Necklaces, rings and heirloom gold, with protected checkout via certified independent appraisals.",
    credential: "Independent appraisals",
    heroImage: "/images/landing/dept-hero-jewellery.webp",
    heroAlt: "Emerald and diamond collier on black velvet",
    consignLabel: "Consign jewellery",
    selectionTitle: "The Curators’ Selection",
    selectionIntro: "Hand-picked pieces with clear provenance and gemological distinction.",
    filters: [
      { label: "Metal", field: "Metal Type", mode: "exact" },
      {
        label: "Gemstone",
        field: "Gemstone",
        mode: "keywords",
        keywords: ["Diamond", "Emerald", "Ruby", "Sapphire", "Pearl"],
      },
    ],
    promise: {
      eyebrow: "Custodian integrity",
      title: "The Provenix Promise",
      items: [
        {
          icon: "diamond",
          title: "Laboratory reports",
          body: "Where the seller has a GIA, SSEF or IGI report, it is shared with the lot. Verify any piece with a certified independent appraisal through protected checkout.",
        },
        {
          icon: "verified_user",
          title: "Declared metals",
          body: "The metal, purity and hallmark as the seller declares them, with the metal value calculated at today's market rate.",
        },
        {
          icon: "local_shipping",
          title: "Insured, discreet delivery",
          body: "Pieces travel insured and tracked from the saleroom to your door, released from escrow only on arrival.",
        },
      ],
    },
    glossary: {
      intro: "The four things every jewellery lot tells you, as the seller records them.",
      items: [
        { title: "Carat weight", body: "The mass of the principal stone and of the setting stones, recorded to the hundredth of a carat." },
        { title: "Purity & assay", body: "The metal and its fineness - 18K (750), 22K or platinum 950 - as stated on the hallmark." },
        { title: "Certification", body: "The laboratory report, with any treatment and the stone’s origin disclosed where known." },
        { title: "Condition", body: "Wear, settings, clasps and any repairs, described plainly in the condition report." },
      ],
    },
  },
  {
    slug: "watches",
    match: /watch/i,
    number: "02",
    eyebrow: "Watches & Timepieces",
    title: "Watches",
    intro: "Wristwatches, complications and vintage pieces, with movement, case and papers disclosed by the consignor.",
    credential: "Papers disclosed",
    heroImage: "/images/landing/dept-horology.webp",
    heroAlt: "Mechanical watch movement under a loupe",
    consignLabel: "Consign a watch",
    selectionTitle: "The Curators’ Selection",
    selectionIntro: "Timepieces chosen for their maker, condition and completeness.",
    filters: [
      { label: "Brand", field: "Brand", mode: "exact" },
      { label: "Movement", field: "Movement", mode: "exact" },
    ],
    promise: {
      eyebrow: "Precision & candour",
      title: "The Provenix Promise",
      items: [
        {
          icon: "fact_check",
          title: "Box and papers disclosed",
          body: "Whether the watch comes with its box, papers and service history, as the consignor declares it. Verify any piece with a certified independent appraisal through protected checkout.",
        },
        {
          icon: "handyman",
          title: "Service history",
          body: "The last service and any replaced parts, recorded in the lot’s condition report.",
        },
        {
          icon: "local_shipping",
          title: "Insured, discreet delivery",
          body: "Watches travel insured and tracked, with payment held in escrow until they arrive.",
        },
      ],
    },
    glossary: {
      intro: "How to read a watch lot before you bid.",
      items: [
        { title: "Reference", body: "The maker’s model and reference number, as engraved on the case." },
        { title: "Movement", body: "Automatic, manual-wind or quartz, with any complications." },
        { title: "Box & papers", body: "The original box, warranty card and documents that come with it." },
        { title: "Condition", body: "Wear to the case, dial and bracelet, and any polishing or repairs." },
      ],
    },
  },
  {
    slug: "carpets",
    match: /carpet|rug/i,
    number: "03",
    eyebrow: "Carpets & Rugs",
    title: "Carpets",
    intro: "Hand-knotted carpets and rugs, with origin, size and condition disclosed by the consignor.",
    credential: "Origin disclosed",
    // Placeholder photograph until Kevin provides the department's own.
    heroImage: "/images/landing/private-viewing-salon.webp",
    heroAlt: "A private viewing salon",
    consignLabel: "Consign a carpet",
    selectionTitle: "The Curators’ Selection",
    selectionIntro: "Pieces chosen for their weave, colour and state of preservation.",
    filters: [
      { label: "Origin", field: "Origin", mode: "exact" },
      { label: "Material", field: "Material", mode: "exact" },
    ],
    promise: {
      eyebrow: "Craft & candour",
      title: "The Provenix Promise",
      items: [
        {
          icon: "calendar_month",
          title: "Origin disclosed",
          body: "Where and roughly when the piece was woven, as described by the consignor. Verify any piece with a certified independent appraisal through protected checkout.",
        },
        {
          icon: "handyman",
          title: "Restoration disclosed",
          body: "Every repair, reweave and wash is recorded in the lot’s condition report.",
        },
        {
          icon: "inventory_2",
          title: "Careful shipping",
          body: "Carpets are rolled, wrapped and shipped insured, with payment held in escrow until delivery.",
        },
      ],
    },
    glossary: {
      intro: "How to read a carpet lot before you bid.",
      items: [
        { title: "Origin", body: "The region or workshop it was woven in, where known." },
        { title: "Size", body: "Length by width, measured without the fringe." },
        { title: "Materials", body: "Wool, silk or cotton, for the pile and the foundation." },
        { title: "Condition", body: "Wear to the pile, the ends and the sides, and any repairs." },
      ],
    },
  },
  {
    slug: "japanese-vintage-cards",
    match: /card/i,
    number: "04",
    eyebrow: "Japanese Vintage Cards",
    title: "Japanese Vintage Cards",
    intro: "Vintage Japanese cards, with edition, grade and condition disclosed by the consignor.",
    credential: "Grade disclosed",
    // Placeholder photograph until Kevin provides the department's own.
    heroImage: "/images/landing/consign-specialist.webp",
    heroAlt: "A specialist examining a piece under a loupe",
    consignLabel: "Consign cards",
    selectionTitle: "The Curators’ Selection",
    selectionIntro: "Cards chosen for their rarity, grade and condition.",
    filters: [
      { label: "Grade", field: "Grade", mode: "exact" },
      { label: "Edition", field: "Edition", mode: "exact" },
    ],
    promise: {
      eyebrow: "Rarity & care",
      title: "The Provenix Promise",
      items: [
        {
          icon: "fact_check",
          title: "Grade disclosed",
          body: "The grading company and grade where the card is graded, as the consignor declares it. Verify any card with a certified independent appraisal through protected checkout.",
        },
        {
          icon: "history_edu",
          title: "Edition disclosed",
          body: "The set, edition and print run, as described in the listing.",
        },
        {
          icon: "local_shipping",
          title: "Protected delivery",
          body: "Cards are sleeved, cased and shipped insured, with payment held in escrow until delivery.",
        },
      ],
    },
    glossary: {
      intro: "How to read a card lot before you bid.",
      items: [
        { title: "Set & edition", body: "The set the card comes from and its edition or printing." },
        { title: "Grade", body: "The grading company and score, or “ungraded”." },
        { title: "Language", body: "The language the card is printed in." },
        { title: "Condition", body: "Corners, edges, surface and centring, described plainly." },
      ],
    },
  },
];

export function departmentBySlug(slug: string): Department | undefined {
  return DEPARTMENTS.find((d) => d.slug === slug);
}

/**
 * The department's category in the live tree: a top-level category, else a sub-category (watches
 * sit under jewellery). Sub-categories another department shows are left out.
 */
export function departmentCategory(department: Department, tree: CategoryTree[]): CategoryTree | null {
  const found =
    tree.find((c) => department.match.test(c.name)) ??
    tree.flatMap((c) => c.children).find((c) => department.match.test(c.name));
  if (!found) return null;
  const { exclude } = department;
  return exclude ? { ...found, children: found.children.filter((c) => !exclude.test(c.name)) } : found;
}
