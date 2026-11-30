import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: {
    default: "Digital Heroes — web-to-print platform",
    template: "%s · Digital Heroes",
  },
  description:
    "Six print divisions, one platform. Configure, design, proof and order labels, race numbers, MTB boards, stamps, trophies and laser-cut work — priced live, printed properly.",
  applicationName: "Digital Heroes",
};

export const viewport: Viewport = {
  themeColor: "#14140f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
