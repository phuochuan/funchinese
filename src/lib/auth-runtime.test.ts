import assert from "node:assert/strict";
import { authCookiesForBasePath } from "./auth-runtime";

assert.equal(authCookiesForBasePath(""), undefined);

const v2Cookies = authCookiesForBasePath("/v2");
assert.ok(v2Cookies);
assert.equal(v2Cookies.sessionToken.name, "authjs.v2.session-token");
assert.equal(v2Cookies.sessionToken.options?.path, "/v2");
assert.equal(v2Cookies.callbackUrl.name, "authjs.v2.callback-url");
assert.equal(v2Cookies.csrfToken.name, "authjs.v2.csrf-token");
assert.equal(v2Cookies.pkceCodeVerifier.name, "authjs.v2.pkce.code_verifier");
assert.equal(v2Cookies.state.name, "authjs.v2.state");
assert.equal(v2Cookies.nonce.name, "authjs.v2.nonce");
assert.equal(v2Cookies.webauthnChallenge.name, "authjs.v2.challenge");
for (const cookie of Object.values(v2Cookies)) {
  assert.equal(cookie.options?.path, "/v2");
}

console.log("auth-runtime tests passed");
