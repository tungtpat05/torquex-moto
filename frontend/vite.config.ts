import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
    plugins: [react()],

    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },

    server: {
        port: 3000,
        proxy: {
            "/api": {
                target: "http://localhost:8081",
                changeOrigin: true,
            },
            "/oauth2": {
                target: "http://localhost:8081",
                changeOrigin: true,
            },
            "/login/oauth2": {
                target: "http://localhost:8081",
                changeOrigin: true,
            },
            "/ws": {
                target: "http://localhost:8081",
                ws: true,
                changeOrigin: true,
            },
            "/hls": {
                target: "http://localhost:8888",
                changeOrigin: true,
                rewrite: (reqPath) => reqPath.replace(/^\/hls/, ""),
                configure: (proxy) => {
                    proxy.on("proxyRes", (proxyRes) => {
                        const loc = proxyRes.headers["location"];
                        if (typeof loc === "string" && loc.startsWith("/") && !loc.startsWith("/hls/")) {
                            proxyRes.headers["location"] = `/hls${loc}`;
                        }
                        const setCookie = proxyRes.headers["set-cookie"];
                        if (Array.isArray(setCookie)) {
                            proxyRes.headers["set-cookie"] = setCookie.map((cookie) =>
                                cookie
                                    .replace(/;\s*Secure/gi, "")
                                    .replace(/;\s*Partitioned/gi, "")
                                    .replace(/;\s*SameSite=None/gi, "; SameSite=Lax")
                            );
                        }
                    });
                },
            },
        },
    },
});