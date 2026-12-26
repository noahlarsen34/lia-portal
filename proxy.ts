import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";
import {
  isDemoMode,
  isMutatingMethod,
} from "@/utils/demo-mode";

export async function proxy(request: NextRequest) {
  if (isDemoMode()) {
    if (isMutatingMethod(request.method)) {
      return NextResponse.json(
        { error: "This portfolio demo is read-only." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const path = request.nextUrl.pathname;
    if (path === "/" || path === "/login") {
      return NextResponse.redirect(new URL("/demo/welcome", request.url));
    }
    if (path === "/demo" || path.startsWith("/demo/")) {
      return NextResponse.next();
    }
    if (["/dashboard", "/schools", "/activity-log", "/users"].includes(path)) {
      const url = request.nextUrl.clone();
      url.pathname = path === "/activity-log" ? "/demo/activity" : `/demo${path}`;
      return NextResponse.redirect(url);
    }
    const school = /^\/schools\/(sample-\d+)$/.exec(path);
    if (school) {
      const url = new URL("/demo/school", request.url);
      url.searchParams.set("school", school[1]);
      return NextResponse.redirect(url);
    }
    return NextResponse.json({ error: "Unavailable in the portfolio demo." }, { status: 404 });
  }

  const oldTutoringEditMatch = request.nextUrl.pathname.match(
    /^\/teacher\/classes\/([^/]+)\/tutoring\/([^/]+)\/edit$/,
  );

  if (oldTutoringEditMatch) {
    const [, classId, logId] = oldTutoringEditMatch;
    const redirectUrl = request.nextUrl.clone();

    redirectUrl.pathname = `/teacher/classes/${classId}/tutoring`;
    redirectUrl.searchParams.set("editLogId", logId);

    return NextResponse.redirect(redirectUrl);
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
