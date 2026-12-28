import type { NextAuthConfig } from "next-auth";
import { APP_BASE_PATH, appPath, normalizeAppBasePath } from "./app-url";

export const AUTH_BASE_PATH = appPath("/api/auth");

export function authCookiesForBasePath(
  basePath = APP_BASE_PATH,
): Required<NonNullable<NextAuthConfig["cookies"]>> | undefined {
  const normalizedBasePath = normalizeAppBasePath(basePath);
  if (!normalizedBasePath) return undefined;

  const namespace = normalizedBasePath
    .slice(1)
    .replace(/[^a-zA-Z0-9_-]+/g, "-");
  const options = { path: normalizedBasePath };

  return {
    sessionToken: { name: `authjs.${namespace}.session-token`, options },
    callbackUrl: { name: `authjs.${namespace}.callback-url`, options },
    csrfToken: { name: `authjs.${namespace}.csrf-token`, options },
    pkceCodeVerifier: { name: `authjs.${namespace}.pkce.code_verifier`, options },
    state: { name: `authjs.${namespace}.state`, options },
    nonce: { name: `authjs.${namespace}.nonce`, options },
    webauthnChallenge: { name: `authjs.${namespace}.challenge`, options },
  };
}

export const AUTH_COOKIES = authCookiesForBasePath();
