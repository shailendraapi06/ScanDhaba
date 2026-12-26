"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Search, UtensilsCrossed } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { PublicMenuData } from "@/types/site";
import { BrandMark } from "@/components/public/BrandMark";
import { PublicFooter } from "@/components/public/PublicFooter";
import { QrOrderBanner } from "@/components/public/QrOrderBanner";
import { VegIndicator } from "@/components/ui/veg-indicator";

interface MenuBrowserProps {
  data: PublicMenuData;
  copyrightYear?: number;
}

/**
 * Read-only public menu browser.
 * Handles only search, veg-only switch, and category scroll/scroll-spy.
 * No cart, no ordering, no token handling, no client API or Supabase calls.
 */
export function MenuBrowser({ data, copyrightYear }: MenuBrowserProps) {
  const { restaurant, profile, categories } = data;
  const showPrices = profile.public_menu_show_prices;

  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [activeCategoryIdx, setActiveCategoryIdx] = useState<number | "all">("all");

  const sectionRefs = useRef<Map<number, HTMLElement>>(new Map());
  const suppressObserverRef = useRef(false);

  const totalItems = useMemo(
    () => categories.reduce((sum, cat) => sum + cat.items.length, 0),
    [categories]
  );

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return categories
      .map((category, originalIndex) => {
        const items = category.items.filter((item) => {
          if (vegOnly && !item.is_veg) return false;
          if (!q) return true;
          const desc = (item.description ?? "").toLowerCase();
          return item.name.toLowerCase().includes(q) || desc.includes(q);
        });
        return {
          originalIndex,
          name: category.name,
          items,
        };
      })
      .filter((section) => section.items.length > 0);
  }, [categories, searchQuery, vegOnly]);

  const filteredTotal = useMemo(
    () => filteredSections.reduce((sum, sec) => sum + sec.items.length, 0),
    [filteredSections]
  );

  // Scroll-spy for sticky category chips (phone) and sidebar (desktop).
  useEffect(() => {
    if (filteredSections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (suppressObserverRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const rawIdx = visible[0].target.getAttribute("data-category-idx");
          if (rawIdx !== null) {
            const parsed = Number(rawIdx);
            if (Number.isInteger(parsed)) {
              setActiveCategoryIdx(parsed);
            }
          }
        }
      },
      {
        rootMargin: "-180px 0px -60% 0px",
        threshold: 0.01,
      }
    );

    for (const sec of filteredSections) {
      const el = sectionRefs.current.get(sec.originalIndex);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [filteredSections]);

  function handleSelectCategory(target: number | "all") {
    setActiveCategoryIdx(target);
    suppressObserverRef.current = true;

    if (target === "all") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const el = sectionRefs.current.get(target);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    window.setTimeout(() => {
      suppressObserverRef.current = false;
    }, 600);
  }

  function handleClearFilters() {
    setSearchQuery("");
    setVegOnly(false);
    setActiveCategoryIdx("all");
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#FAFAF9] text-[#1F2937]">
      {/* Sticky Header (+ mobile search/veg/chips stacked cleanly) */}
      <div className="sticky top-0 z-50 border-b border-[#E7E5E4] bg-[#FAFAF9]/95 backdrop-blur-sm">
        <header className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-3 px-4 md:h-[76px] md:px-8">
          <div className="flex min-w-0 items-center gap-1 md:gap-4">
            <Link
              href="/"
              aria-label={`Back to ${restaurant.name} home`}
              className="-ml-2 inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] text-[#1F2937] transition-colors hover:bg-[#F5F5F4]"
            >
              <ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" />
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <BrandMark name={restaurant.name} logoUrl={restaurant.logo_url} size={28} />
              <span className="truncate text-[18px] font-semibold leading-[24px] tracking-[-0.01em] text-[#1F2937]">
                {restaurant.name}
              </span>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-[#F5F5F4] px-3 py-1 text-[14px] font-medium text-[#6A717E] md:px-4">
            Menu
          </span>
        </header>

        {/* Phone controls inside sticky wrapper */}
        {totalItems > 0 ? (
          <div className="flex flex-col gap-2 px-4 pb-3 md:hidden">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-4 h-5 w-5 text-[#6A717E]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes"
                aria-label="Search dishes"
                className="min-h-[48px] w-full rounded-full border border-[#E7E5E4] bg-white py-2 pl-[44px] pr-4 text-[16px] text-[#1F2937] placeholder:text-[#6A717E] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#6A717E]">
                {showPrices
                  ? `${filteredTotal} ${filteredTotal === 1 ? "dish" : "dishes"}`
                  : "Ask staff for today's prices"}
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={vegOnly}
                onClick={() => setVegOnly((prev) => !prev)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
              >
                <VegIndicator isVeg />
                <span className="text-[14px] font-medium text-[#1F2937]">Veg only</span>
                <span
                  className={cn(
                    "flex h-6 w-10 items-center rounded-full p-0.5 transition-colors",
                    vegOnly ? "bg-[#16A34A]" : "bg-[#E7E5E4]"
                  )}
                >
                  <span
                    className={cn(
                      "h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                      vegOnly ? "translate-x-4" : "translate-x-0"
                    )}
                  />
                </span>
              </button>
            </div>

            {/* Horizontally scrollable category chips */}
            <nav
              aria-label="Menu categories"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                onClick={() => handleSelectCategory("all")}
                className={cn(
                  "min-h-[40px] shrink-0 cursor-pointer rounded-full px-4 py-1 text-[14px] font-medium transition-colors",
                  activeCategoryIdx === "all"
                    ? "bg-[#F97316] text-[#1F2937]"
                    : "border border-[#E7E5E4] bg-white text-[#1F2937]"
                )}
              >
                All
              </button>
              {filteredSections.map((section) => (
                <button
                  key={section.originalIndex}
                  type="button"
                  onClick={() => handleSelectCategory(section.originalIndex)}
                  className={cn(
                    "min-h-[40px] shrink-0 cursor-pointer rounded-full px-4 py-1 text-[14px] font-medium transition-colors",
                    activeCategoryIdx === section.originalIndex
                      ? "bg-[#F97316] text-[#1F2937]"
                      : "border border-[#E7E5E4] bg-white text-[#1F2937]"
                  )}
                >
                  {section.name}
                </button>
              ))}
            </nav>
          </div>
        ) : null}
      </div>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 py-4 md:gap-8 md:px-8 md:py-8">
        {/* Slim dismissible QR note on phone; calm non-sticky note on desktop */}
        <div className="md:hidden">
          <QrOrderBanner dismissible />
        </div>
        <div className="hidden md:block">
          <QrOrderBanner />
        </div>

        {totalItems === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF1E6]">
              <UtensilsCrossed className="h-8 w-8 text-[#C2410C]" aria-hidden="true" />
            </div>
            <div className="flex max-w-xs flex-col gap-1">
              <h1 className="text-[22px] font-bold leading-[28px] text-[#1F2937]">
                Menu is coming soon
              </h1>
              <p className="text-[16px] text-[#6A717E]">
                No dishes are listed online right now. Please ask our staff for today&apos;s menu.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12 md:gap-12">
            {/* Desktop Sticky Left Sidebar: Categories */}
            <aside className="hidden rounded-[16px] border border-[#E7E5E4] bg-white p-4 shadow-sm md:sticky md:top-[104px] md:col-span-3 md:flex md:flex-col md:gap-1">
              <h2 className="px-4 py-2 text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
                Categories
              </h2>
              <nav aria-label="Menu categories" className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => handleSelectCategory("all")}
                  className={cn(
                    "flex cursor-pointer items-center justify-between rounded-[12px] px-4 py-2 text-[14px] font-medium transition-colors",
                    activeCategoryIdx === "all"
                      ? "bg-[#F97316] text-[#1F2937]"
                      : "text-[#1F2937] hover:bg-[#F5F5F4]"
                  )}
                >
                  <span>All</span>
                  <span className="tabular-nums">{filteredTotal}</span>
                </button>
                {filteredSections.map((section) => (
                  <button
                    key={section.originalIndex}
                    type="button"
                    onClick={() => handleSelectCategory(section.originalIndex)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-[12px] px-4 py-2 text-[14px] font-medium transition-colors",
                      activeCategoryIdx === section.originalIndex
                        ? "bg-[#F97316] text-[#1F2937]"
                        : "text-[#1F2937] hover:bg-[#F5F5F4]"
                    )}
                  >
                    <span className="truncate text-left">{section.name}</span>
                    <span
                      className={cn(
                        "ml-2 shrink-0 tabular-nums",
                        activeCategoryIdx === section.originalIndex
                          ? "text-[#1F2937]"
                          : "text-[#6A717E]"
                      )}
                    >
                      {section.items.length}
                    </span>
                  </button>
                ))}
              </nav>
            </aside>

            {/* Main Menu Area */}
            <div className="flex flex-col gap-8 md:col-span-9">
              {/* Desktop Search + Veg Only Bar */}
              <div className="hidden items-center justify-between gap-6 md:flex">
                <div className="relative flex max-w-md flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-4 h-5 w-5 text-[#6A717E]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search dishes"
                    aria-label="Search dishes"
                    className="min-h-[48px] w-full rounded-full border border-[#E7E5E4] bg-white py-2 pl-[44px] pr-4 text-[16px] text-[#1F2937] placeholder:text-[#6A717E] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div className="flex items-center gap-4">
                  {!showPrices ? (
                    <span className="text-[13px] font-medium text-[#6A717E]">
                      Ask staff for today&apos;s prices
                    </span>
                  ) : null}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={vegOnly}
                    onClick={() => setVegOnly((prev) => !prev)}
                    className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-[#E7E5E4] bg-white px-4 py-2 transition-colors hover:bg-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
                  >
                    <VegIndicator isVeg />
                    <span className="text-[14px] font-medium text-[#1F2937]">
                      Veg only
                    </span>
                    <span
                      className={cn(
                        "flex h-6 w-10 items-center rounded-full p-0.5 transition-colors",
                        vegOnly ? "bg-[#16A34A]" : "bg-[#E7E5E4]"
                      )}
                    >
                      <span
                        className={cn(
                          "h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                          vegOnly ? "translate-x-4" : "translate-x-0"
                        )}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {/* Filtered Sections */}
              {filteredSections.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-4 rounded-[16px] border border-[#E7E5E4] bg-white px-6 py-14 text-center shadow-sm">
                  <Search className="h-8 w-8 text-[#6A717E]" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[18px] font-semibold text-[#1F2937]">
                      No dishes match your search
                    </h2>
                    <p className="text-[14px] text-[#6A717E]">
                      Try a different keyword or turn off the veg-only filter.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-[#F97316] px-6 py-2 text-[14px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                filteredSections.map((section, sectionPos) => {
                  const HeadingTag = sectionPos === 0 ? "h1" : "h2";
                  return (
                    <section
                      key={section.originalIndex}
                      data-category-idx={section.originalIndex}
                      ref={(el) => {
                        if (el) {
                          sectionRefs.current.set(section.originalIndex, el);
                        } else {
                          sectionRefs.current.delete(section.originalIndex);
                        }
                      }}
                      className="flex scroll-mt-[230px] flex-col gap-4 md:scroll-mt-[104px]"
                    >
                      <div className="flex items-baseline justify-between gap-2 md:justify-start">
                        <HeadingTag className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
                          {section.name}
                        </HeadingTag>
                        <span className="text-[13px] font-medium tabular-nums text-[#6A717E]">
                          ({section.items.length})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-stretch md:gap-6">
                        {section.items.map((item, itemIdx) => {
                          const available = item.is_available;
                          return (
                            <article
                              key={itemIdx}
                              className={cn(
                                "flex h-full items-start justify-between gap-4 rounded-[16px] border border-[#E7E5E4] p-4",
                                available
                                  ? "bg-white shadow-sm"
                                  : "bg-[#F5F5F4]"
                              )}
                            >
                              <div className="flex min-w-0 flex-1 flex-col gap-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <VegIndicator isVeg={item.is_veg} />
                                  {item.is_popular && available ? (
                                    <span className="rounded-full bg-[#FFF1E6] px-2 py-0.5 text-[12px] font-medium leading-[16px] text-[#9A3412]">
                                      Popular
                                    </span>
                                  ) : null}
                                  {!available ? (
                                    <span className="rounded-full border border-[#E7E5E4] bg-white px-2 py-0.5 text-[12px] font-medium leading-[16px] text-[#6A717E]">
                                      Out of stock
                                    </span>
                                  ) : null}
                                </div>

                                <h3
                                  className={cn(
                                    "text-[18px] font-semibold leading-[24px] tracking-[-0.01em]",
                                    available
                                      ? "text-[#1F2937]"
                                      : "text-[#6A717E]"
                                  )}
                                >
                                  {item.name}
                                </h3>

                                {item.description ? (
                                  <p className="line-clamp-2 text-[14px] font-normal leading-[20px] text-[#6A717E]">
                                    {item.description}
                                  </p>
                                ) : null}

                                {typeof item.price_paise === "number" ? (
                                  <span
                                    className={cn(
                                      "pt-1 text-[15px] font-semibold leading-[20px] tabular-nums",
                                      available
                                        ? "text-[#1F2937]"
                                        : "text-[#6A717E]"
                                    )}
                                  >
                                    {formatPaise(item.price_paise)}
                                  </span>
                                ) : null}
                              </div>

                              {item.image_url ? (
                                <div
                                  className={cn(
                                    "relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-[16px] md:h-[112px] md:w-[112px]",
                                    available ? "bg-[#F5F5F4]" : "bg-white"
                                  )}
                                >
                                  <Image
                                    src={item.image_url}
                                    alt={item.name}
                                    fill
                                    loading="lazy"
                                    sizes="(min-width: 768px) 112px, 96px"
                                    className={cn(
                                      "object-cover",
                                      !available && "opacity-50 grayscale"
                                    )}
                                  />
                                </div>
                              ) : (
                                <div
                                  aria-hidden="true"
                                  className={cn(
                                    "flex h-[96px] w-[96px] shrink-0 items-center justify-center rounded-[16px] md:h-[112px] md:w-[112px]",
                                    available ? "bg-[#FFF1E6]" : "bg-white"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "text-[22px] font-bold leading-[28px]",
                                      available
                                        ? "text-[#9A3412]"
                                        : "text-[#6A717E]"
                                    )}
                                  >
                                    {item.name.trim().charAt(0).toUpperCase() || "?"}
                                  </span>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>

      <PublicFooter
        restaurantName={restaurant.name}
        fssai={profile.fssai}
        address={restaurant.address}
        showHomeLink
        compact
        year={copyrightYear}
      />
    </div>
  );
}
