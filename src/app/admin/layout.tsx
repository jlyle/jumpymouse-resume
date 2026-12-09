import { requireAdmin } from "@/lib/auth";

// Every page under /admin is admin-only. Non-admins are sent to /dashboard.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-600">Admin</p>
      {children}
    </div>
  );
}
