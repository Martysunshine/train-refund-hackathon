import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { isAdmin } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Back office",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const signedIn = await isAdmin();
  return (
    <div className="admin" lang="en">
      <header className="admin-header">
        <div className="admin-header-inner">
          <p className="admin-brand">
            <Link href="/admin">BahnRefund back office</Link>
          </p>
          {signedIn ? (
            <nav aria-label="Back office" className="admin-nav">
              <ul>
                <li>
                  <Link href="/admin">Dashboard</Link>
                </li>
                <li>
                  <Link href="/admin/payouts">Payouts</Link>
                </li>
                <li>
                  <form method="post" action="/api/admin/logout">
                    <button type="submit" className="btn btn-small">
                      Log out
                    </button>
                  </form>
                </li>
              </ul>
            </nav>
          ) : null}
        </div>
      </header>
      <main id="main" className="admin-main">
        {children}
      </main>
    </div>
  );
}
