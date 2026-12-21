"use client";

import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import type { PublicRestaurant } from "@/types/public";

interface HeaderProps {
  restaurant: PublicRestaurant;
  tableLabel: string;
}

export function Header({ restaurant, tableLabel }: HeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        {restaurant.logo_url ? (
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md border border-outline bg-surface-card shadow-sm">
            <Image
              src={restaurant.logo_url}
              alt={`${restaurant.name} logo`}
              fill
              sizes="40px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary shadow-sm">
            <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
          </div>
        )}

        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-headline text-headline-md leading-tight text-on-surface">
            {restaurant.name}
          </h1>
          <span className="truncate text-body-md text-on-surface-variant">
            ScanDhaba Menu
          </span>
        </div>
      </div>

      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-container px-3 py-1.5 text-label-md font-semibold text-on-primary-container">
        <span>{tableLabel}</span>
      </span>
    </div>
  );
}
