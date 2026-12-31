import Link from "next/link";

import { SITE_NAME } from "@/lib/site";
import { LogoMark } from "./logo";

export function SiteFooter() {
  return (
    <footer className="bg-night text-on-night">
      <div className="shell grid gap-8 py-10 lg:grid-cols-12">
        <p className="flex items-center gap-3 self-start text-lg font-medium tracking-tight lg:col-span-3">
          <LogoMark className="w-6" />
          {SITE_NAME}
        </p>
        <p className="max-w-lg text-on-night-soft lg:col-span-5">
          For learning and research only. This is not medical advice. If you have questions about a
          test result, talk to a doctor or a genetic counsellor.
        </p>
        <ul className="flex flex-wrap gap-x-7 gap-y-2 lg:col-span-4 lg:justify-end">
          <li>
            <Link href="/explore" className="text-link">
              Explore
            </Link>
          </li>
          <li>
            <Link href="/learn" className="text-link">
              Learn
            </Link>
          </li>
          <li>
            <Link href="/dna" className="text-link">
              DNA
            </Link>
          </li>
          <li>
            <Link href="/data" className="text-link">
              Data
            </Link>
          </li>
          <li>
            <Link href="/about" className="text-link">
              About
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
