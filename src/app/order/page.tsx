import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderWorkspace } from "./OrderWorkspace";

export const metadata: Metadata = { title: "My order", robots: { index: false } };

// Static hosting: the order is chosen with ?id=… instead of /order/[id].
export default function OrderPage() {
  return (
    <Suspense>
      <OrderWorkspace />
    </Suspense>
  );
}
