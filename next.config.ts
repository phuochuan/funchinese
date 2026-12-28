import type { NextConfig } from "next";

const configuredBasePath = process.env.NEXT_PUBLIC_APP_BASE_PATH?.trim() ?? "";
const appBasePath = configuredBasePath === "/"
  ? ""
  : configuredBasePath.replace(/\/+$/, "");

if (
  appBasePath
  && (
    !appBasePath.startsWith("/")
    || appBasePath.startsWith("//")
    || appBasePath.includes("?")
    || appBasePath.includes("#")
    || appBasePath.includes("\\")
  )
) {
  throw new Error("NEXT_PUBLIC_APP_BASE_PATH must be an absolute pathname such as /v2");
}

const nextConfig: NextConfig = {
  basePath: appBasePath,

  env: {
    NEXT_PUBLIC_APP_BASE_PATH: appBasePath,
  },

  reactCompiler: true,

  experimental: {
    proxyClientMaxBodySize: "55mb",
  },

  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
