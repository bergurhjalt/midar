import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viðburðir",
  description: "Næstu viðburðir",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="is">
      <body className="bg-white text-neutral-900 antialiased dark:bg-neutral-950 dark:text-neutral-100">
        {children}
      </body>
    </html>
  );
}
