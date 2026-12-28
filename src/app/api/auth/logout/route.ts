import { auth, signOut } from "@/auth";
import { closeUserLoginSession } from "@/lib/user-login-session";
import { appPath, stripAppBasePath } from "@/lib/app-url";

function safeReturnTo(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//")
    ? stripAppBasePath(value)
    : "/";
}

export async function GET(request: Request) {
  const session = await auth();
  if (session?.user?.id && session.loginSessionId) {
    await closeUserLoginSession(session.loginSessionId, session.user.id);
  }
  await signOut({ redirect: false });

  const requestUrl = new URL(request.url);
  const reason = requestUrl.searchParams.get("reason");
  const loginUrl = new URL(appPath("/login"), request.url);
  if (reason === "session_expired" || reason === "session_expiring") {
    loginUrl.searchParams.set("reason", reason);
    loginUrl.searchParams.set("returnTo", safeReturnTo(requestUrl.searchParams.get("returnTo")));
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: `${loginUrl.pathname}${loginUrl.search}`,
      "Cache-Control": "no-store",
    },
  });
}
