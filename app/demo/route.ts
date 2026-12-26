import { NextResponse } from "next/server";
import { isDemoMode } from "@/utils/demo-mode";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.redirect(new URL("/demo/dashboard", request.url), 303);
}

