import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudCopyTrade – Live Dashboard",
  description: "Real-time copy trading monitor for MT5 Master/Slave EAs",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
