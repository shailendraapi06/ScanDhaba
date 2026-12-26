import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { hasAnyTimings } from "@/lib/timezone";
import type { PublicSiteData } from "@/types/site";
import { BrandMark } from "@/components/public/BrandMark";
import { OpenNowChip } from "@/components/public/OpenNowChip";
import { PublicFooter } from "@/components/public/PublicFooter";
import { QrOrderBanner } from "@/components/public/QrOrderBanner";
import { TimingsList } from "@/components/public/TimingsList";
import { VegIndicator } from "@/components/ui/veg-indicator";

interface LandingViewProps {
  data: PublicSiteData;
  copyrightYear?: number;
}

function InstagramIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

export function LandingView({ data, copyrightYear }: LandingViewProps) {
  const { restaurant, profile, gallery, popularItems } = data;
  const heroImage = gallery[0]?.image_url ?? null;
  const galleryPhotos = gallery.length > 1 ? gallery.slice(1) : gallery;

  const showMenu = profile.public_menu_enabled;
  const showAbout = Boolean(profile.about) || profile.features.length > 0;
  const showPopular = popularItems.length > 0;
  const showGallery = gallery.length > 0;
  const showTimings = hasAnyTimings(profile.timings);

  const phoneHref = restaurant.phone
    ? `tel:${restaurant.phone.replace(/[^+\d]/g, "")}`
    : null;
  const whatsappHref = profile.whatsapp
    ? `https://wa.me/${profile.whatsapp.replace(/\D/g, "")}`
    : null;
  const directionsHref = profile.map_url ?? null;

  const hasLocationInfo = Boolean(restaurant.address) || Boolean(directionsHref);
  const hasSocial = Boolean(profile.instagram_url) || Boolean(profile.facebook_url);
  const hasContactInfo = Boolean(phoneHref) || Boolean(whatsappHref) || hasSocial;
  const showLocationSection = hasLocationInfo || showTimings || hasContactInfo;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#FAFAF9] text-[#1F2937]">
      {/* 1. Top Bar */}
      <header className="sticky top-0 z-50 border-b border-[#E7E5E4] bg-[#FAFAF9]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 px-4 md:h-[76px] md:gap-6 md:px-8">
          <a
            href="#top"
            className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
          >
            <BrandMark name={restaurant.name} logoUrl={restaurant.logo_url} size={32} />
            <span className="truncate text-[18px] font-semibold leading-[24px] tracking-[-0.01em] text-[#1F2937]">
              {restaurant.name}
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 md:flex"
          >
            {showMenu ? (
              <Link
                href="/menu"
                className="text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
              >
                Menu
              </Link>
            ) : null}
            {showAbout ? (
              <a
                href="#about"
                className="text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
              >
                About
              </a>
            ) : null}
            {showGallery ? (
              <a
                href="#gallery"
                className="text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
              >
                Gallery
              </a>
            ) : null}
            {showLocationSection ? (
              <a
                href="#location"
                className="text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
              >
                Contact
              </a>
            ) : null}
          </nav>

          {showMenu ? (
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[12px] bg-[#F97316] px-4 py-2 text-[14px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98] md:min-h-[48px] md:px-6 md:text-[15px]"
            >
              View Menu
            </Link>
          ) : null}
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 2. Hero */}
        {heroImage ? (
          <>
            {/* Mobile full-bleed overlay hero */}
            <section className="relative flex min-h-[460px] w-full flex-col justify-end overflow-hidden bg-[#1F2937] md:hidden">
              <Image
                src={heroImage}
                alt={`${restaurant.name}`}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#1F2937] via-[#1F2937]/70 to-[#1F2937]/25"
              />
              <div className="relative z-10 flex flex-col gap-4 px-4 py-8">
                <OpenNowChip timings={profile.timings} />
                <div className="flex flex-col gap-2">
                  <h1 className="text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#FAFAF9]">
                    {restaurant.name}
                  </h1>
                  {profile.tagline ? (
                    <p className="text-[16px] font-normal leading-[24px] text-[#D1D5DB]">
                      {profile.tagline}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {showMenu ? (
                    <Link
                      href="/menu"
                      className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-[12px] bg-[#F97316] px-5 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98]"
                    >
                      View Menu
                    </Link>
                  ) : null}
                  {phoneHref ? (
                    <a
                      href={phoneHref}
                      aria-label={`Call ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <Phone className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <MessageCircle className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                  {directionsHref ? (
                    <a
                      href={directionsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Get directions to ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <Navigation className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Desktop split hero */}
            <section className="mx-auto hidden max-w-[1200px] grid-cols-12 items-center gap-12 px-8 py-16 md:grid">
              <div className="col-span-6 flex flex-col gap-6">
                <OpenNowChip timings={profile.timings} />
                <div className="flex flex-col gap-4">
                  <h1 className="text-[48px] font-bold leading-[54px] tracking-[-0.025em] text-[#1F2937]">
                    {restaurant.name}
                  </h1>
                  {profile.tagline ? (
                    <p className="max-w-prose text-[18px] font-normal leading-[28px] text-[#6A717E]">
                      {profile.tagline}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  {showMenu ? (
                    <Link
                      href="/menu"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[#F97316] px-8 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98]"
                    >
                      View Menu
                    </Link>
                  ) : null}
                  {phoneHref ? (
                    <a
                      href={phoneHref}
                      aria-label={`Call ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] border border-[#E7E5E4] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <Phone className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] border border-[#E7E5E4] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <MessageCircle className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                  {directionsHref ? (
                    <a
                      href={directionsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Get directions to ${restaurant.name}`}
                      className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] border border-[#E7E5E4] bg-white text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                    >
                      <Navigation className="h-5 w-5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="col-span-6">
                <div className="relative h-[440px] w-full overflow-hidden rounded-[20px] bg-[#F5F5F4] shadow-md">
                  <Image
                    src={heroImage}
                    alt={`${restaurant.name}`}
                    fill
                    priority
                    sizes="(min-width: 1200px) 560px, 50vw"
                    className="object-cover"
                  />
                </div>
              </div>
            </section>
          </>
        ) : (
          /* Clean balanced hero when no gallery photos are uploaded yet */
          <section className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-4 py-12 md:px-8 md:py-20">
            <div className="flex items-center gap-4">
              {restaurant.logo_url ? (
                <BrandMark
                  name={restaurant.name}
                  logoUrl={restaurant.logo_url}
                  size={64}
                />
              ) : null}
              <OpenNowChip timings={profile.timings} />
            </div>
            <div className="flex max-w-2xl flex-col gap-3">
              <h1 className="text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#1F2937] md:text-[48px] md:leading-[54px] md:tracking-[-0.025em]">
                {restaurant.name}
              </h1>
              {profile.tagline ? (
                <p className="text-[16px] font-normal leading-[24px] text-[#6A717E] md:text-[18px] md:leading-[28px]">
                  {profile.tagline}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {showMenu ? (
                <Link
                  href="/menu"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[#F97316] px-8 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98]"
                >
                  View Menu
                </Link>
              ) : null}
              {phoneHref ? (
                <a
                  href={phoneHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[#E7E5E4] bg-white px-5 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Call</span>
                </a>
              ) : null}
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[#E7E5E4] bg-white px-5 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              ) : null}
              {directionsHref ? (
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[#E7E5E4] bg-white px-5 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-colors hover:bg-[#F5F5F4]"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  <span>Directions</span>
                </a>
              ) : null}
            </div>
          </section>
        )}

        {/* 3. Order-from-your-table note */}
        <QrOrderBanner fullBleed />

        {/* 4. About & Features */}
        {showAbout ? (
          <section
            id="about"
            className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 md:gap-8 md:px-8 md:py-[72px]"
          >
            {profile.about ? (
              <div className="flex max-w-prose flex-col gap-3 md:gap-4">
                <h2 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#1F2937] md:text-[36px] md:leading-[42px]">
                  Our story
                </h2>
                <p className="whitespace-pre-line text-[16px] font-normal leading-[24px] text-[#6A717E]">
                  {profile.about}
                </p>
              </div>
            ) : null}

            {profile.features.length > 0 ? (
              <div className="flex flex-wrap gap-2 md:gap-4">
                {profile.features.map((feature, index) => (
                  <span
                    key={`${index}-${feature}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FFF1E6] px-4 py-2 text-[14px] font-medium leading-[20px] text-[#9A3412]"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{feature}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 5. Popular Dishes */}
        {showPopular ? (
          <section
            id="popular"
            className="border-t border-[#E7E5E4]"
          >
            <div className="mx-auto flex max-w-[1200px] flex-col gap-6 py-12 md:gap-8 md:px-8 md:py-[72px]">
              <div className="flex items-baseline justify-between gap-4 px-4 md:px-0">
                <h2 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#1F2937] md:text-[36px] md:leading-[42px]">
                  Customer favourites
                </h2>
                {showMenu ? (
                  <Link
                    href="/menu"
                    className="hidden items-center gap-2 text-[15px] font-semibold text-[#C2410C] hover:underline md:inline-flex"
                  >
                    <span>See full menu</span>
                    <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              {/* Phone: horizontal snap scroll; Desktop: 4-column grid */}
              <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-2 md:items-stretch md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
                {popularItems.map((item, idx) => (
                  <article
                    key={idx}
                    className="flex w-[260px] shrink-0 snap-start flex-col gap-4 rounded-[20px] border border-[#E7E5E4] bg-white p-4 shadow-sm md:h-full md:w-auto"
                  >
                    {item.image_url ? (
                      <div className="relative h-[168px] w-full overflow-hidden rounded-[16px] bg-[#F5F5F4] md:h-[180px]">
                        <Image
                          src={item.image_url}
                          alt={item.name}
                          fill
                          loading="lazy"
                          sizes="(min-width: 1024px) 248px, (min-width: 768px) 45vw, 228px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-[168px] w-full items-center justify-center rounded-[16px] bg-[#FFF1E6] md:h-[180px]"
                      >
                        <span className="text-[32px] font-bold text-[#9A3412]">
                          {item.name.trim().charAt(0).toUpperCase() || "?"}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <VegIndicator isVeg={item.is_veg} />
                          <h3 className="truncate text-[18px] font-semibold leading-[24px] tracking-[-0.01em] text-[#1F2937]">
                            {item.name}
                          </h3>
                        </div>
                        {typeof item.price_paise === "number" ? (
                          <span className="shrink-0 text-[15px] font-semibold leading-[20px] tabular-nums text-[#C2410C]">
                            {formatPaise(item.price_paise)}
                          </span>
                        ) : null}
                      </div>
                      {item.description ? (
                        <p className="line-clamp-2 text-[14px] font-normal leading-[20px] text-[#6A717E]">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>

              {showMenu ? (
                <div className="px-4 md:hidden">
                  <Link
                    href="/menu"
                    className="inline-flex min-h-[48px] items-center gap-2 text-[15px] font-semibold text-[#C2410C] hover:underline"
                  >
                    <span>See full menu</span>
                    <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 6. Gallery */}
        {showGallery ? (
          <section id="gallery" className="border-t border-[#E7E5E4]">
            <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 md:gap-8 md:px-8 md:py-[72px]">
              <h2 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#1F2937] md:text-[36px] md:leading-[42px]">
                A taste of {restaurant.name}
              </h2>

              <div className="columns-2 gap-4 md:columns-3 md:gap-6">
                {galleryPhotos.map((photo, idx) => (
                  <div
                    key={`${idx}-${photo.sort_order}`}
                    className="mb-4 break-inside-avoid overflow-hidden rounded-[20px] bg-[#F5F5F4] shadow-sm md:mb-6"
                  >
                    <Image
                      src={photo.image_url}
                      alt={`${restaurant.name} photo ${idx + 1}`}
                      width={800}
                      height={600}
                      loading="lazy"
                      sizes="(min-width: 768px) 368px, 50vw"
                      className="block h-auto w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* 7. Location & Timings (Dark charcoal section) */}
        {showLocationSection ? (
          <section id="location" className="bg-[#1F2937] text-[#FAFAF9]">
            <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-8 px-4 py-12 md:grid-cols-12 md:gap-12 md:px-8 md:py-[72px]">
              {/* Left: Address & Directions card */}
              {hasLocationInfo ? (
                <div
                  className={
                    showTimings || hasContactInfo
                      ? "flex flex-col gap-6 md:col-span-6"
                      : "flex flex-col gap-6 md:col-span-12"
                  }
                >
                  <div className="flex flex-col gap-2">
                    <h2 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#FAFAF9] md:text-[36px] md:leading-[42px]">
                      Visit us
                    </h2>
                    {restaurant.address ? (
                      <p className="text-[16px] font-normal leading-[24px] text-[#D1D5DB]">
                        {restaurant.address}
                      </p>
                    ) : null}
                  </div>

                  {directionsHref ? (
                    <div className="flex flex-col gap-5 rounded-[20px] bg-[#2B3646] p-6">
                      <div className="flex items-start gap-3 text-[#D1D5DB]">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#1F2937] text-[#FB923C]">
                          <MapPin className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <p className="text-[15px] leading-[22px] text-[#D1D5DB]">
                          {restaurant.address ?? `Open directions to ${restaurant.name} in Google Maps.`}
                        </p>
                      </div>
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 self-start rounded-[12px] bg-[#F97316] px-8 py-2 text-[15px] font-semibold text-[#1F2937] transition-opacity hover:opacity-90 active:scale-[0.98]"
                      >
                        <Navigation className="h-5 w-5" aria-hidden="true" />
                        <span>Get Directions</span>
                      </a>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Right: Timings & Contact */}
              {showTimings || hasContactInfo ? (
                <div
                  id="contact"
                  className={
                    hasLocationInfo
                      ? "flex flex-col gap-8 md:col-span-6"
                      : "flex flex-col gap-8 md:col-span-12"
                  }
                >
                  {!hasLocationInfo ? (
                    <h2 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#FAFAF9] md:text-[36px] md:leading-[42px]">
                      Contact &amp; hours
                    </h2>
                  ) : null}

                  {showTimings ? <TimingsList timings={profile.timings} /> : null}

                  {hasContactInfo ? (
                    <div className="flex flex-col gap-3">
                      {phoneHref ? (
                        <a
                          href={phoneHref}
                          className="flex min-h-[56px] items-center justify-between gap-4 rounded-[16px] bg-[#2B3646] px-6 py-4 text-[#FAFAF9] transition-opacity hover:opacity-90"
                        >
                          <div className="flex items-center gap-4">
                            <Phone
                              className="h-[22px] w-[22px] shrink-0 text-[#FB923C]"
                              aria-hidden="true"
                            />
                            <span className="text-[15px] font-semibold tabular-nums">
                              {restaurant.phone}
                            </span>
                          </div>
                          <ChevronRight
                            className="h-5 w-5 shrink-0 text-[#D1D5DB]"
                            aria-hidden="true"
                          />
                        </a>
                      ) : null}

                      {whatsappHref ? (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[56px] items-center justify-between gap-4 rounded-[16px] bg-[#2B3646] px-6 py-4 text-[#FAFAF9] transition-opacity hover:opacity-90"
                        >
                          <div className="flex items-center gap-4">
                            <MessageCircle
                              className="h-[22px] w-[22px] shrink-0 text-[#FB923C]"
                              aria-hidden="true"
                            />
                            <span className="text-[15px] font-semibold">
                              Message on WhatsApp
                            </span>
                          </div>
                          <ChevronRight
                            className="h-5 w-5 shrink-0 text-[#D1D5DB]"
                            aria-hidden="true"
                          />
                        </a>
                      ) : null}

                      {hasSocial ? (
                        <div className="flex items-center gap-3 pt-1">
                          {profile.instagram_url ? (
                            <a
                              href={profile.instagram_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${restaurant.name} on Instagram`}
                              className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] bg-[#2B3646] text-[#FAFAF9] transition-opacity hover:opacity-90"
                            >
                              <InstagramIcon />
                            </a>
                          ) : null}
                          {profile.facebook_url ? (
                            <a
                              href={profile.facebook_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${restaurant.name} on Facebook`}
                              className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] bg-[#2B3646] text-[#FAFAF9] transition-opacity hover:opacity-90"
                            >
                              <FacebookIcon />
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>

      {/* 8. Footer */}
      <PublicFooter
        restaurantName={restaurant.name}
        logoUrl={restaurant.logo_url}
        address={restaurant.address}
        fssai={profile.fssai}
        showMenuLink={showMenu}
        year={copyrightYear}
      />
    </div>
  );
}
