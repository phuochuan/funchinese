import assert from "node:assert/strict";
import {
  absoluteAppUrl,
  apiPath,
  appPath,
  appResourceUrl,
  normalizeAppBasePath,
  stripAppBasePath,
} from "./app-url";

assert.equal(normalizeAppBasePath(undefined), "");
assert.equal(normalizeAppBasePath("/"), "");
assert.equal(normalizeAppBasePath(" /v2/ "), "/v2");
assert.throws(() => normalizeAppBasePath("v2"));
assert.throws(() => normalizeAppBasePath("//v2"));
assert.throws(() => normalizeAppBasePath("/v2?mode=test"));

assert.equal(appPath("/admin", ""), "/admin");
assert.equal(appPath("/", "/v2"), "/v2");
assert.equal(appPath("/admin", "/v2"), "/v2/admin");
assert.equal(appPath("/v2/admin", "/v2"), "/v2/admin");
assert.equal(appPath("/admin?q=1#top", "/v2"), "/v2/admin?q=1#top");
assert.throws(() => appPath("https://example.com/admin", "/v2"));
assert.equal(appResourceUrl("/uploads/avatar.png", "/v2"), "/v2/uploads/avatar.png");
assert.equal(appResourceUrl("https://cdn.example.com/avatar.png", "/v2"), "https://cdn.example.com/avatar.png");
assert.equal(appResourceUrl("data:image/png;base64,abc", "/v2"), "data:image/png;base64,abc");

assert.equal(apiPath("/api/profile", "/v2"), "/v2/api/profile");
assert.equal(apiPath("/v2/api/profile", "/v2"), "/v2/api/profile");
assert.throws(() => apiPath("/admin", "/v2"));

assert.equal(stripAppBasePath("/v2", "/v2"), "/");
assert.equal(stripAppBasePath("/v2/admin", "/v2"), "/admin");
assert.equal(stripAppBasePath("/v20/admin", "/v2"), "/v20/admin");
assert.equal(stripAppBasePath("/admin", "/v2"), "/admin");

assert.equal(
  absoluteAppUrl("/api/health", "https://funchinese.io.vn/path", "/v2"),
  "https://funchinese.io.vn/v2/api/health",
);

console.log("app-url tests passed");
