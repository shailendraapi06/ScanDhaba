import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getPublicMenuData } from "@/lib/public/site";
import {
  buildPublicDescription,
  getSiteOrigin,
  pickPublicShareImage,
} from "@/lib/public/seo";
import { MenuBrowser } from "@/components/public/MenuBrowser";
import {
  MenuUnavailableView,
  WebsiteNotSetUpView,
} from "@/components/public/StateViews";

async function loadCachedMenuData() {
  "use cache";
  cacheLife({ revalidate: 60, stale: 60, expire: 300 });
  return getPublicMenuData();
}

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await loadCachedMenuData();

  if (!data) {
    return {
      title: "Website Not Set Up Yet",
      description: "This restaurant website is not set up yet.",
      robots: { index: false, follow: false },
    };
  }

  if (!data.profile.public_menu_enabled) {
    return {
      title: `Menu — ${data.restaurant.name}`,
      description: `The online menu for ${data.restaurant.name} is currently unavailable.`,
      robots: { index: false, follow: false },
    };
  }

  const { restaurant, profile, gallery } = data;
  const origin = getSiteOrigin();
  const title = `Menu — ${restaurant.name}`;
  const description = buildPublicDescription(
    profile.tagline,
    profile.about,
    restaurant.name
  );
  const canonical = origin ? `${origin}/menu` : undefined;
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

export default async function PublicMenuPage() {
  const data = await loadCachedMenuData();

  if (!data) {
    return <WebsiteNotSetUpView />;
  }

  if (!data.profile.public_menu_enabled) {
    return (
      <MenuUnavailableView
        restaurantName={data.restaurant.name}
        logoUrl={data.restaurant.logo_url}
        showHomeButton={data.profile.landing_enabled}
      />
    );
  }

  const copyrightYear = await getCopyrightYear();
  return <MenuBrowser data={data} copyrightYear={copyrightYear} />;
}
