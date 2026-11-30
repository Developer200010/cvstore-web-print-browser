import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signUpAction } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next = "/account", error } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(next.startsWith("/") ? next : "/account");

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center">
      <div>
        <p className="eyebrow">Accounts</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">Keep the job on file.</h1>
        <p className="mt-4 max-w-md text-ink-soft">
          An account stores your artwork, proofs and order history so a repeat run is one click — not another design
          session.
        </p>
        <ul className="mt-6 space-y-2 text-sm text-ink-soft">
          {[
            "Saved designs and approved proofs",
            "One-click reorder from history",
            "VAT invoices and receipts to download",
            "Proof versioning with a full approval trail",
          ].map((item) => (
            <li key={item} className="flex gap-2">
              <span className="text-accent">—</span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-semibold">Create your account</h2>
        {error && (
          <p className="mt-3 rounded-[3px] border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent-deep">
            {error}
          </p>
        )}
        <form action={signUpAction} className="mt-4 space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="block">
            <span className="spec text-ink-soft">Your name</span>
            <input name="name" required autoComplete="name" className="input mt-1" minLength={2} />
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Work email</span>
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Club / company (optional)</span>
            <input name="company" autoComplete="organization" className="input mt-1" />
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Password — 8 characters minimum</span>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="input mt-1"
            />
          </label>
          <SubmitButton pendingLabel="Creating account, please wait…">Create account & continue</SubmitButton>
        </form>
        <p className="mt-4 text-sm text-ink-soft">
          Already have an account?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
