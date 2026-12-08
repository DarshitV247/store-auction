"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/public/Icon/Icon";
import { useLandingData } from "@/components/public/LandingData/LandingDataProvider";
import { SECTION_Y, SHELL } from "@/components/public/LandingData/catalogue";
import { cachedProperties } from "@/lib/api/public-cache";
import type { Category, CategoryTree } from "@/types/category";

interface DepartmentSpec {
  title: string;
  /** The one- or two-word name under the phone home page's round tile. */
  short: string;
  blurb: string;
  image: string;
  /** Picks this department's categories out of the live category tree. */
  pick: (tree: CategoryTree[]) => Category[];
}

const isWatch = (c: Category) => /watch/i.test(c.name);
const mains = (tree: CategoryTree[], re: RegExp) => tree.filter((c) => re.test(c.name));

/** The four departments (Kevin, Q69), mapped onto real categories. */
const DEPARTMENTS: DepartmentSpec[] = [
  {
    title: "High Jewellery",
    short: "Jewellery",
    blurb: "Necklaces, rings, bracelets, earrings, brooches & loose gemstones",
    image: "/images/landing/dept-jewellery.webp",
    // The jewellery department, less its watches, which have their own tile.
    pick: (tree) => mains(tree, /jewel/i).flatMap((c) => [c, ...c.children.filter((ch) => !isWatch(ch))]),
  },
  {
    title: "Watches & Timepieces",
    short: "Watches",
    blurb: "Luxury watches, complications & vintage pieces",
    image: "/images/landing/dept-horology.webp",
    pick: (tree) => [...mains(tree, /watch/i), ...tree.flatMap((c) => c.children.filter(isWatch))],
  },
  {
    title: "Carpets & Rugs",
    short: "Carpets",
    blurb: "Hand-knotted carpets and rugs",
    // Placeholder photograph until Kevin provides the department's own.
    image: "/images/landing/private-viewing-salon.webp",
    pick: (tree) => mains(tree, /carpet|rug/i).flatMap((c) => [c, ...c.children]),
  },
  {
    title: "Japanese Vintage Cards",
    short: "Cards",
    blurb: "Vintage Japanese cards, graded and ungraded",
    // Placeholder photograph until Kevin provides the department's own.
    image: "/images/landing/consign-specialist.webp",
    pick: (tree) => mains(tree, /card/i).flatMap((c) => [c, ...c.children]),
  },
];

/** The departments with their live lot counts and catalogue links (also used by the phone home page). */
export function useDepartments() {
  // Fetched once by LandingDataProvider before the page is revealed.
  const { categories } = useLandingData();
  return useMemo(() => {
    const properties = cachedProperties();
    return DEPARTMENTS.map((spec) => {
      const picked = spec.pick(categories);
      const ids = new Set(picked.map((c) => c.id));
      return {
        ...spec,
        lots: properties.filter((p) => ids.has(p.category_id)).length,
        href: picked[0] ? `/browse-properties?category=${picked[0].id}` : "/browse-properties",
      };
    });
  }, [categories]);
}

export default function Categories() {
  const { errors } = useLandingData();
  const departments = useDepartments();

  return (
    <section className={`w-full bg-neutral-50 ${SECTION_Y} !pb-0`}>
      <div className={`${SHELL} mb-[6vh] flex flex-col justify-between gap-6 lg:flex-row lg:items-end`}>
        <div>
          <span className="label-caps tracking-[0.2em] text-brand-600">Curated Departments</span>
          <h2 className="mt-1 text-headline-lg-mobile lg:text-headline-lg font-bold text-noir">
            Excellence across every discipline
          </h2>
        </div>
        <div className="flex max-w-md flex-col items-start gap-4 lg:items-end lg:text-right">
          <p className="text-body-md text-neutral-600">
            Every department is catalogued with care, and every purchase goes through protected checkout via certified
            independent appraisals.
          </p>
          <Link href="/browse-properties" className="label-caps flex items-center gap-1 text-brand-600 hover:text-noir">
            All departments <Icon name="north_east" size={14} />
          </Link>
        </div>
      </div>

      {errors.categories ? (
        <p className={`${SHELL} py-10 text-body-sm text-danger-600`}>{errors.categories}</p>
      ) : (
        // Edge to edge: tiles butt against each other, divided only by a 1px hairline.
        <div className="grid w-full grid-cols-1 gap-px bg-noir md:grid-cols-2 lg:grid-cols-12">
          {departments.map((dept, i) => {
            const lead = i === 0;
            // Two rows: wide + narrow, then narrow + wide.
            const span = lead ? "md:col-span-2 lg:col-span-8" : i === 3 ? "md:col-span-2 lg:col-span-8" : "lg:col-span-4";
            const height = i < 2 ? "h-[62vh] min-h-[380px]" : "h-[46vh] min-h-[300px]";
            return (
              <Link
                key={dept.title}
                href={dept.href}
                className={`group relative flex flex-col justify-end overflow-hidden bg-noir ${span} ${height}`}
              >
                <Image
                  src={dept.image}
                  alt={dept.title}
                  fill
                  sizes={lead ? "(min-width:1024px) 66vw, 100vw" : "(min-width:1024px) 33vw, 50vw"}
                  className={`object-cover transition-transform duration-[1200ms] group-hover:scale-105 ${
                    i < 2 ? "opacity-80" : "opacity-70"
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/40 to-transparent" />

                <div className={`relative z-10 flex flex-col gap-1 ${lead ? "max-w-xl p-[3vw]" : "p-[2.4vw]"} max-lg:p-6`}>
                  <span className="label-caps flex items-center gap-2 tracking-[0.16em] text-gold">
                    Department {String(i + 1).padStart(2, "0")}
                    <span className="h-1 w-1 rounded-full bg-gold" />
                    {dept.lots} {dept.lots === 1 ? "Lot" : "Lots"} Catalogued
                  </span>
                  <h3 className={`font-bold text-ivory ${lead ? "text-headline-md" : "text-title-lot"}`}>{dept.title}</h3>
                  <p className={`line-clamp-1 text-champagne/85 ${lead ? "text-body-md" : "text-body-sm"}`}>{dept.blurb}</p>
                  <span className="label-caps mt-2 flex items-center gap-1 text-ivory transition-colors group-hover:text-gold">
                    {lead ? `Explore ${dept.lots} lots` : "View catalogue"}
                    <Icon name="arrow_forward" size={15} className="transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
