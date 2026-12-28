import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { appPath, stripAppBasePath } from "@/lib/app-url";

const STATIC_RE = /\.(ico|png|jpg|jpeg|gif|webp|svg|woff|woff2|ttf|otf|mp3|wav|ogg|m4a|mp4|webm)$/;

export default auth((req) => {
  const requestPathname = req.nextUrl.pathname;
  const pathname = stripAppBasePath(requestPathname);

  // Serve static files directly: no auth, no redirect.
  if (
    pathname.startsWith("/_next") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/firebase-messaging-sw.js" ||
    pathname.startsWith("/api/webhooks/deepgram/") ||
    pathname.startsWith("/uploads") ||
    pathname.startsWith("/audio/") ||
    STATIC_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const session = req.auth;
  const isLoggedIn = Boolean(session?.user?.id) && session?.sessionInvalid !== true;
  const role = session?.user?.role?.toLowerCase();

  const publicRoutes = ["/", "/login", "/register"];
  const isPublic = publicRoutes.includes(pathname) || pathname.startsWith("/learn");

  if (isLoggedIn && (pathname === "/" || pathname === "/login")) {
    const dest = role === "teacher" ? "/home/teacher" : "/home/student";
    return NextResponse.redirect(new URL(appPath(dest), req.url));
  }

  if (pathname.startsWith("/home")) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL(appPath("/login"), req.url));
    }

    if (pathname.startsWith("/home/teacher") && role !== "teacher") {
      return NextResponse.redirect(new URL(appPath("/home/student"), req.url));
    }

    if (pathname.startsWith("/home/student") && role !== "student") {
      return NextResponse.redirect(new URL(appPath("/home/teacher"), req.url));
    }
  }

  if (pathname.startsWith("/admin")) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL(appPath("/login"), req.url));
    }

    if (role !== "teacher") {
      return NextResponse.redirect(new URL(appPath("/home/student"), req.url));
    }
  }

  if (!isPublic && !isLoggedIn) {
    return NextResponse.redirect(new URL(appPath("/login"), req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api(?:/|$)|learn/api(?:/|$)|_next/static|_next/image|favicon.ico|firebase-messaging-sw.js).*)",
  ],
};
