import type { NextConfig } from "next";

const publicMetaHeaders = [
    {
        key: "Cache-Control",
        value: "public, max-age=300, stale-while-revalidate=60"
    },
    {
        key: "Cloudflare-CDN-Cache-Control",
        value: "public, max-age=3600, stale-while-revalidate=300"
    }
];

const config: NextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    experimental: { optimizePackageImports: ["radix-ui", "motion", "@/components/marathon"] },
    images: {
        unoptimized: true
    },
    async headers() {
        return [
            {
                source: "/assets/:path*",
                headers: [
                    {
                        key: "Cache-Control",
                        value: "public, max-age=604800, stale-while-revalidate=86400"
                    },
                    {
                        key: "Cloudflare-CDN-Cache-Control",
                        value: "public, max-age=2592000, stale-while-revalidate=86400"
                    }
                ]
            },
            {
                source: "/markdown/:path*",
                headers: publicMetaHeaders
            },
            {
                source: "/social/:path*",
                headers: publicMetaHeaders
            },
            {
                source: "/llms.txt",
                headers: publicMetaHeaders
            },
            {
                source: "/llms-full.txt",
                headers: publicMetaHeaders
            },
            {
                source: "/index.json",
                headers: publicMetaHeaders
            },
            {
                source: "/sitemap.xml",
                headers: publicMetaHeaders
            }
        ];
    },
    async redirects() {
        return [{ source: "/launcherx/download", destination: "/lx/download", permanent: true }];
    }
};
export default config;
