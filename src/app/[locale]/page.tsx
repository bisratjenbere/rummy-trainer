import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations("app");

  return (
    <main className="min-h-screen p-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
    </main>
  );
}
