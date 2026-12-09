"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

export function RedirectIfSignedIn({ to = "/dashboard/" }: { to?: string }) {
  const { loading, user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace(to);
  }, [loading, user, router, to]);
  return null;
}
