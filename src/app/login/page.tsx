import Link from "next/link";
import type { Metadata } from "next";
import { signInAction } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next = "/account", error } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : next.startsWith("/") ? next : "/account");

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center">
      <div>
        <p className="eyebrow">Accounts</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">Welcome back.</h1>
        <p className="mt-4 max-w-md text-ink-soft">
          Sign in to track jobs through the pipeline, approve proofs, download invoices and reorder in one click.
        </p>

      </div>

      <div className="card p-6">
        <h2 className="text-lg font-semibold">Sign in</h2>
        {error && (
          <p className="mt-3 rounded-[3px] border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent-deep">
            {error}
          </p>
        )}
        <form action={signInAction} className="mt-4 space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="block">
            <span className="spec text-ink-soft">Email</span>
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="input mt-1"
              minLength={8}
            />
          </label>
          <SubmitButton pendingLabel="Signing in, please wait…">Sign in</SubmitButton>
        </form>
        <p className="mt-4 text-sm text-ink-soft">
          New here?{" "}
          <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
