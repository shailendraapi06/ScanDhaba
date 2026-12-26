import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { getPublicSiteData } from "@/lib/public/site";
import {
  buildPublicDescription,
  buildRestaurantJsonLd,
  getSiteOrigin,
  pickPublicShareImage,
  serializeJsonLd,
} from "@/lib/public/seo";
import { LandingView } from "@/components/public/LandingView";
import {
  ScanTableOnlyView,
  WebsiteNotSetUpView,
} from "@/components/public/StateViews";

async function loadCachedSiteData() {
  "use cache";
  cacheLife({ revalidate: 60, stale: 60, expire: 300 });
  return getPublicSiteData();
}

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await loadCachedSiteData();

  if (!data) {
    return {
      title: "Website Not Set Up Yet",
      description: "This restaurant website is not set up yet.",
      robots: { index: false, follow: false },
    };
  }

  const { restaurant, profile, gallery } = data;
  const origin = getSiteOrigin();
  const title = profile.tagline
    ? `${restaurant.name} — ${profile.tagline}`
    : restaurant.name;
  const description = buildPublicDescription(
    profile.tagline,
    profile.about,
    restaurant.name
  );
  const canonical = origin ? `${origin}/` : undefined;
  const shareImage = pickPublicShareImage(gallery, restaurant.logo_url, origin);

  return {
    title: {
      absolute: title,
    },
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      siteName: restaurant.name,
      images: shareImage ? [{ url: shareImage, alt: restaurant.name }] : undefined,
    },
    twitter: {
      card: shareImage ? "summary_large_image" : "summary",
      title,
      description,
      images: shareImage ? [shareImage] : undefined,
    },
  };
}

export default async function PublicLandingPage() {
  const data = await loadCachedSiteData();

  if (!data) {
    return <WebsiteNotSetUpView />;
  }

  if (!data.profile.landing_enabled) {
    if (data.profile.public_menu_enabled) {
      redirect("/menu");
    }
    return (
      <ScanTableOnlyView
        restaurantName={data.restaurant.name}
        logoUrl={data.restaurant.logo_url}
      />
    );
  }

  const origin = getSiteOrigin();
  const jsonLd = buildRestaurantJsonLd(data, origin);
  const copyrightYear = await getCopyrightYear();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <LandingView data={data} copyrightYear={copyrightYear} />
    </>
  );
}
