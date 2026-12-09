import { Suspense } from "react";
import { CallbackHandler } from "./CallbackHandler";

export const metadata = { title: "Signing in", robots: { index: false } };

export default function CallbackPage() {
  return (
    <Suspense>
      <CallbackHandler />
    </Suspense>
  );
}
