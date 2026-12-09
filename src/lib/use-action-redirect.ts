"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { safeNextPath } from "./safe-redirect";

/** Navigates when an action returns { goto }. Only ever to pages on this site. */
export function useActionRedirect(state: { goto?: string } | undefined) {
  const router = useRouter();
  useEffect(() => {
    if (state?.goto) router.replace(safeNextPath(state.goto));
  }, [state, router]);
}
