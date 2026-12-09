import { Suspense } from "react";
import { ConfirmHandler } from "./ConfirmHandler";

export const metadata = { title: "Confirming", robots: { index: false } };

export default function ConfirmPage() {
  return (
    <Suspense>
      <ConfirmHandler />
    </Suspense>
  );
}
