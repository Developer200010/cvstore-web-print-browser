import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import { getSiteUrl } from "./site-url";

export type SessionUser = {
  id: number;
  email: string;
  name: string;
  company: string | null;
  role: "customer" | "admin";
};

/** Supabase Auth and the public profile table are the source of truth. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const authResult = await Promise.race([
    supabase.auth.getUser(),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
  ]);
  if (!authResult) return null;
  const { data, error } = authResult;
  if (error || !data.user?.email) return null;

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("users")
    .select("id, email, name, company, role")
    .eq("email", data.user.email.toLowerCase())
    .maybeSingle();
  if (profileError || !profile) return null;
  return profile as SessionUser;
}

export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(next = "/admin"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "admin") redirect("/account?error=admin-only");
  return user;
}

export type CredentialResult = { ok: true; userId: number } | { ok: false; error: string };

export async function authenticate(email: string, password: string): Promise<CredentialResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: normaliseEmail(email), password });
  if (error || !data.user?.email) return { ok: false, error: error?.message ?? "Unable to sign in." };

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("users")
    .select("id, email, name, company, role")
    .eq("email", data.user.email.toLowerCase())
    .maybeSingle();
  if (profileError || !profile) {
    await supabase.auth.signOut();
    return { ok: false, error: "Your Supabase account has no Digital Heroes profile yet." };
  }
  return { ok: true, userId: Number(profile.id) };
}

export type RegisterInput = { email: string; password: string; name: string; company?: string };

export async function registerUser(input: RegisterInput): Promise<CredentialResult> {
  const email = normaliseEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (input.password.length < 8) return { ok: false, error: "Use at least 8 characters for your password." };
  if (input.name.trim().length < 2) return { ok: false, error: "Please tell us your name." };
  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (existingError) return { ok: false, error: "Could not check the account profile." };
  if (existing) return { ok: false, error: "An account already exists for that email." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: { name: input.name.trim(), company: input.company?.trim() || null },
      emailRedirectTo: `${getSiteUrl()}/auth/callback`,
    },
  });
  if (error || !data.user) return { ok: false, error: error?.message ?? "Unable to create the account." };

  const { data: profile, error: profileError } = await admin
    .from("users")
    .insert({ email, password_hash: "managed-by-supabase-auth", name: input.name.trim(), company: input.company?.trim() || null, role: "customer" })
    .select("id")
    .single();
  if (profileError || !profile) return { ok: false, error: "The account was created but its profile could not be saved." };
  return { ok: true, userId: Number(profile.id) };
}

export async function startSession(_userId: number): Promise<void> {
  // Supabase Auth creates and refreshes the cookie session.
}

export async function endSession(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const jar = await cookies();
  jar.delete("dh_session");
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}
