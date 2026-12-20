import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Gujarati } from "next/font/google";
import { Providers } from "@/components/layout/Providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const gujarati = Noto_Sans_Gujarati({ variable: "--font-gujarati", subsets: ["gujarati"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "Nirghos Medical Shop ERP",
  description: "Smart pharmacy management — POS billing, batch & expiry, purchase, prescriptions, compliance registers, GST and multi-branch reports.",
  icons: { icon: "/logo.svg" },
};

export const viewport: Viewport = { themeColor: "#142B4A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${gujarati.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
