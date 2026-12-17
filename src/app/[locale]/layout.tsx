import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { Noto_Sans, Noto_Sans_Ethiopic } from "next/font/google";
import "../globals.css";

const notoSans = Noto_Sans({ subsets: ["latin"], variable: "--font-noto-sans" });
const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-noto-sans-ethiopic",
});

export const metadata: Metadata = {
  title: "Rummy Strategy Trainer",
  description: "13-Card Rummy Strategy Trainer with AI opponent",
};

const locales = ["en", "am"];

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!locales.includes(locale)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${notoSans.variable} ${notoSansEthiopic.variable}`}
    >
      <body className={locale === "am" ? "font-[family-name:var(--font-noto-sans-ethiopic)]" : "font-[family-name:var(--font-noto-sans)]"}>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
