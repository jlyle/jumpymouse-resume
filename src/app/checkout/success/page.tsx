import { Suspense } from "react";
import type { Metadata } from "next";
import { Success } from "./Success";

export const metadata: Metadata = { title: "Payment received", robots: { index: false } };

export default function SuccessPage() {
  return (
    <Suspense>
      <Success />
    </Suspense>
  );
}
