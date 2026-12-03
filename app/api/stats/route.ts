import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.rpc("get_public_stats");
    if (error || !data) {
      return NextResponse.json({ total_profiles: 0, total_countries: 0, total_connections: 0 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json({ total_profiles: 0, total_countries: 0, total_connections: 0 });
  }
}
