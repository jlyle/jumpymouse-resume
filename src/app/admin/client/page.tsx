import { Suspense } from "react";
import type { Metadata } from "next";
import { ClientSpace } from "./ClientSpace";

export const metadata: Metadata = { title: "Client", robots: { index: false } };

export default function ClientPage() {
  return (
    <Suspense>
      <ClientSpace />
    </Suspense>
  );
}
