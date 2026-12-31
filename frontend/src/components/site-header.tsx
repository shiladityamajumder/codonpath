import Link from "next/link";
import { Suspense } from "react";

import { SearchDialog } from "@/features/search/search-dialog";
import { SITE_NAME } from "@/lib/site";
import { LogoMark } from "./logo";
import { MainNav, NavLinks } from "./main-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="shell flex h-16 items-center justify-between gap-3 sm:gap-6">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-3 text-lg font-medium tracking-tight"
        >
          <LogoMark className="w-6 max-[24rem]:hidden" />
          {SITE_NAME}
        </Link>
        <div className="flex items-center gap-4 max-[22rem]:gap-2 sm:gap-7">
          <nav aria-label="Main">
            <Suspense fallback={<NavLinks />}>
              <MainNav />
            </Suspense>
          </nav>
          <SearchDialog />
        </div>
      </div>
    </header>
  );
}
