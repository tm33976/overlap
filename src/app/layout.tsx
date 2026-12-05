import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Overlap: cold emails to Indian startup founders", template: "%s · Overlap" },
  description:
    "Upload your CV, find Indian startup founders who share your school, past company, hometown or stack, and send a short email built only on true, sourced facts.",
  openGraph: {
    title: "Overlap",
    description: "Cold emails to Indian startup founders, built on what you actually have in common.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#2f62e0" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable} h-full`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
