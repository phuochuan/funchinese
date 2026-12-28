import type { MetadataRoute } from "next";
import { appPath } from "@/lib/app-url";

export default function manifest(): MetadataRoute.Manifest {
  const appRoot = appPath("/");
  return {
    name: "FunChinese - Học tiếng Trung",
    short_name: "FunChinese",
    description: "Học tiếng Trung và luyện thi HSK mỗi ngày.",
    start_url: appPath("/home/student"),
    scope: appRoot === "/" ? "/" : `${appRoot}/`,
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6750a4",
    icons: [
      { src: appPath("/favicon-192x192.png"), sizes: "192x192", type: "image/png" },
      { src: appPath("/favicon-512x512.png"), sizes: "512x512", type: "image/png" },
    ],
  };
}
