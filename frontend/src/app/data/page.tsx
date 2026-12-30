import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Data and sources" };

export default function DataPage() {
  return (
    <ComingSoon title="Data and sources">
      This page will list every source we use, with its version and date.
    </ComingSoon>
  );
}
