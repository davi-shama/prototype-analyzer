import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-sans",
});

export const metadata: Metadata = {
  title: "Visual analyzer for your prototypes",
  description:
    "Get a visual breakdown, interaction insights, and a ready-to-use prompt to improve it.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={instrumentSans.variable}>
      <body
        className={`${instrumentSans.className} min-h-screen w-full overflow-x-hidden antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
