import { redirect } from 'next/navigation';

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string; wild?: string }>;
}) {
  // Preserve query params when redirecting
  const params = await searchParams;
  const query = new URLSearchParams(params as Record<string, string>).toString();
  redirect(`/en${query ? `?${query}` : ''}`);
}
