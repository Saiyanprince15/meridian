import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, availableProviders, signIn } from "@/auth";

/**
 * Sign-in. The whole product works without it — this page exists only to
 * unlock bookmarks, read-later, history, and synced preferences. Providers
 * appear automatically for whichever OAuth credentials are configured.
 */

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

const PROVIDER_LABELS: Record<string, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
};

export default async function SignInPage() {
  const session = await auth();
  if (session?.user) redirect("/");

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Sign in to Meridian</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Reading never requires an account. Signing in only saves your bookmarks, read-later list,
        and history, and syncs your theme across devices.
      </p>

      {availableProviders.length === 0 ? (
        <div className="mt-8 rounded-xl border border-rule bg-surface p-5 text-sm text-ink-muted">
          <p className="font-medium text-ink">No sign-in providers are configured yet.</p>
          <p className="mt-1.5">
            Set the <code className="text-xs">AUTH_GOOGLE_*</code> or{" "}
            <code className="text-xs">AUTH_GITHUB_*</code> environment variables to enable
            accounts. Everything else on Meridian works without them.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {availableProviders.map((provider) => (
            <form
              key={provider.id}
              action={async () => {
                "use server";
                await signIn(provider.id, { redirectTo: "/" });
              }}
            >
              <button
                type="submit"
                className="w-full rounded-full border border-rule bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                {PROVIDER_LABELS[provider.id] ?? `Continue with ${provider.name}`}
              </button>
            </form>
          ))}
        </div>
      )}

      <Link href="/" className="mt-8 text-sm text-ink-muted hover:text-accent">
        ← Back to the news
      </Link>
    </div>
  );
}
