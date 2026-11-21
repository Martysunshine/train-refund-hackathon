import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminConfigured, isAdmin } from "@/lib/admin/auth";
import { firstParam, type Search } from "../_lib/shared";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Back office login",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (await isAdmin()) redirect("/admin");
  const search = await searchParams;
  const error = firstParam(search.error);
  const done = firstParam(search.done);

  return (
    <div className="admin-login card">
      <h1>Log in</h1>
      {!adminConfigured() ? (
        <div className="notice notice--warning" role="status">
          <p>The back office is not configured.</p>
          <p>
            Set the environment variables <code>ADMIN_PASSWORD</code> (the operator password) and{" "}
            <code>SESSION_SECRET</code> (a random secret of at least 32 characters), then restart the app.
          </p>
        </div>
      ) : (
        <>
          {error === "rate" ? (
            <p className="notice admin-result admin-result--error" role="alert">
              Too many attempts. Wait 15 minutes and try again.
            </p>
          ) : error ? (
            <p className="notice admin-result admin-result--error" role="alert">
              Wrong password.
            </p>
          ) : done === "logout" ? (
            <p className="notice notice--info" role="status">
              You are logged out.
            </p>
          ) : null}
          <form method="post" action="/api/admin/login" className="admin-form">
            <div className="field">
              <label className="field-label" htmlFor="admin-password">
                Password
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                className="field-control"
                autoComplete="current-password"
                required
                maxLength={512}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Log in
            </button>
          </form>
        </>
      )}
    </div>
  );
}
