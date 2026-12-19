/**
 * Root layout (required by Next.js)
 * Children are the locale-specific layouts
 */

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

export const metadata = {
  title: 'Rummy Trainer',
  description: '13-Card Rummy Strategy Trainer',
};
