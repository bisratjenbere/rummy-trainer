---
inclusion: fileMatch
fileMatchPattern: "src/app/**"
---
# Next.js Conventions

- App Router only. No pages/ directory.
- Interactive board components: "use client". Pages and layouts: Server Components.
- Locale comes from the [locale] route segment; never read navigator.language in components.
- No network calls in v1; everything is local. If an API appears later, use Route Handlers.
- Use next/font for Noto Sans Ethiopic; set `lang` on <html> from the locale.
- Cards are buttons (keyboard accessible) with aria-labels from i18n.
