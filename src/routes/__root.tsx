import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#4f46e5" },
      { name: "description", content: "ADHD-friendly productivity tools — visual timers, room reminders, and smart to-do lists. Built for how ADHD minds actually work." },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "MindAnchor" },
      // Open Graph
      { property: "og:title", content: "MindAnchor — ADHD-friendly productivity" },
      { property: "og:description", content: "Visual timers, room reminders, and smart to-do lists designed for ADHD brains. Reduce the friction between intention and action." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "MindAnchor" },
      // Twitter
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "MindAnchor — ADHD-friendly productivity" },
      { name: "twitter:description", content: "Visual timers, room reminders, and smart to-do lists designed for ADHD brains." },
      { title: "MindAnchor — ADHD-friendly productivity" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>⚓</text></svg>" },
    ],
  }),
  notFoundComponent: () => (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gray-50 px-4">
      <div className="text-center">
        <div className="mb-6 text-8xl" aria-hidden>
          ⚓
        </div>
        <h1 className="mb-2 text-4xl font-bold text-gray-900">404</h1>
        <p className="mb-1 text-lg text-gray-600">Page not found</p>
        <p className="mb-8 text-sm text-gray-400">
          Looks like you drifted off course. Let&apos;s get you back.
        </p>
        <a
          href="/app"
          className="inline-block rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
        >
          Back to MindAnchor
        </a>
      </div>
    </div>
  ),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
