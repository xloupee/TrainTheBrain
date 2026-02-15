import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Train The AI",
  description: "Community-governed AI personality training for your coin agent"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="relative min-h-screen">{children}</div>
      </body>
    </html>
  );
}
