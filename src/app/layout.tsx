import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HostelLens — Hostel Room Discovery & Verified Reviews",
  description:
    "Interactive floor-map hostel room discovery, verified student reviews, and facility insights.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
