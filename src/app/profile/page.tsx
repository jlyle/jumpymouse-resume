import type { Metadata } from "next";
import { ProfileEditor } from "./ProfileEditor";

export const metadata: Metadata = { title: "My profile", robots: { index: false } };

export default function ProfilePage() {
  return <ProfileEditor />;
}
