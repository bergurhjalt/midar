import type { ReactNode } from "react";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <SavedProvider>
      <a
        href="#efni"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-bg"
      >
        Fara beint í efni
      </a>
      <Header />
      <main id="efni">{children}</main>
      <Footer />
      <BottomNav />
    </SavedProvider>
  );
}
