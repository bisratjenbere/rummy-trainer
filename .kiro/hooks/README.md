# Suggested Kiro hooks (create these in Kiro's Agent Hooks panel)

1. On save of `src/engine/**`: run `pnpm test`.
2. On save of `messages/*.json`: verify en and am have identical keys.
3. On save of `src/coach/**`: verify every detector returns an i18n key that exists in both languages.
4. On save of `src/engine/**`: verify no imports from react, next, src/ai, src/coach, src/components, src/app.
