import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n/request';

export default createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always', // Always use /en or /am prefix
});

export const config = {
  matcher: ['/', '/(en|am)/:path*'],
};
