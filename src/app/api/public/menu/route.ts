import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { publicMenuQuerySchema } from "@/lib/validation/public";
import type {
  PublicCategory,
  PublicErrorResponse,
  PublicMenuItem,
  PublicMenuResponse,
  PublicSessionSummary,
  PublicSettings,
} from "@/types/public";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

function invalidTableResponse() {
  const body: PublicErrorResponse = { error: "INVALID_TABLE" };
  return NextResponse.json(body, { status: 404, headers: NO_STORE_HEADERS });
}

/**
 * GET /api/public/menu?slug=...&t=...
 * Public customer menu loader using the server-only service-role client.
 * Never returns qr_token, upi_id, restaurant_id, table_id, or session_id.
 * Never logs the token.
 *
 * TODO (M10): Add IP and token-based rate limiting before production launch.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = publicMenuQuerySchema.safeParse({
    slug: searchParams.get("slug") ?? "",
    t: searchParams.get("t") ?? "",
  });

  if (!parsed.success) {
    return invalidTableResponse();
  }

  const { slug, t } = parsed.data;

  try {
    const supabase = createSupabaseServiceClient();

    const { data: restaurant, error: restaurantErr } = await supabase
      .from("restaurants")
      .select("id, name, slug, logo_url")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (restaurantErr) {
      console.error("Public menu restaurant lookup error:", restaurantErr.code);
      return NextResponse.json(
        { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!restaurant) {
      return invalidTableResponse();
    }

    const { data: table, error: tableErr } = await supabase
      .from("restaurant_tables")
      .select("id, label")
      .eq("restaurant_id", restaurant.id)
      .eq("qr_token", t)
      .eq("is_active", true)
      .maybeSingle();

    if (tableErr) {
      console.error("Public menu table lookup error:", tableErr.code);
      return NextResponse.json(
        { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!table) {
      return invalidTableResponse();
    }

    const [settingsRes, categoriesRes, itemsRes, sessionRes] = await Promise.all([
      supabase
        .from("restaurant_settings")
        .select(
          "accept_orders, online_payment_enabled, counter_payment_enabled, tax_enabled, tax_percent, prices_include_tax, service_charge_percent, require_approval"
        )
        .eq("restaurant_id", restaurant.id)
        .maybeSingle(),
      supabase
        .from("menu_categories")
        .select("id, name, sort_order")
        .eq("restaurant_id", restaurant.id)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("menu_items")
        .select(
          "id, category_id, name, description, price_paise, image_url, is_veg, is_popular, is_available, sort_order"
        )
        .eq("restaurant_id", restaurant.id)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("session_summary")
        .select("bill_paise, paid_paise, balance_paise, payment_status")
        .eq("restaurant_id", restaurant.id)
        .eq("table_id", table.id)
        .eq("status", "open")
        .maybeSingle(),
    ]);

    if (
      settingsRes.error ||
      categoriesRes.error ||
      itemsRes.error ||
      sessionRes.error
    ) {
      console.error("Public menu data load error");
      return NextResponse.json(
        { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const items = (itemsRes.data ?? []) as PublicMenuItem[];
    const categoryIdsWithItems = new Set(items.map((item) => item.category_id));
    const categories = ((categoriesRes.data ?? []) as PublicCategory[]).filter(
      (cat) => categoryIdsWithItems.has(cat.id)
    );

    const settings: PublicSettings = settingsRes.data
      ? {
          accept_orders: Boolean(settingsRes.data.accept_orders),
          online_payment_enabled: Boolean(
            settingsRes.data.online_payment_enabled
          ),
          counter_payment_enabled: Boolean(
            settingsRes.data.counter_payment_enabled
          ),
          tax_enabled: Boolean(settingsRes.data.tax_enabled),
          tax_percent: Number(settingsRes.data.tax_percent),
          prices_include_tax: Boolean(settingsRes.data.prices_include_tax),
          service_charge_percent: Number(
            settingsRes.data.service_charge_percent
          ),
          require_approval: Boolean(settingsRes.data.require_approval),
        }
      : {
          accept_orders: true,
          online_payment_enabled: true,
          counter_payment_enabled: true,
          tax_enabled: false,
          tax_percent: 0,
          prices_include_tax: false,
          service_charge_percent: 0,
          require_approval: false,
        };

    const session: PublicSessionSummary | null = sessionRes.data
      ? {
          bill_paise: Number(sessionRes.data.bill_paise),
          paid_paise: Number(sessionRes.data.paid_paise),
          balance_paise: Number(sessionRes.data.balance_paise),
          payment_status: sessionRes.data
            .payment_status as PublicSessionSummary["payment_status"],
        }
      : null;

    const payload: PublicMenuResponse = {
      restaurant: {
        name: restaurant.name as string,
        slug: restaurant.slug as string,
        logo_url: (restaurant.logo_url as string | null) ?? null,
      },
      table: {
        label: table.label as string,
      },
      settings,
      categories,
      items,
      session,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    console.error("Unexpected public menu error");
    return NextResponse.json(
      { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
