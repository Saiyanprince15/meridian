"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { User } from "@/components/ui/icons";
import { signOutAction } from "@/app/actions/auth";

/**
 * Account state lives client-side on purpose: pages render (and cache)
 * without reading cookies, and this menu asks Auth.js's session endpoint
 * after hydration. Signed-out visitors just see a quiet "Sign in" link.
 */

interface SessionUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function AccountMenu() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session")
      .then((response) => (response.ok ? response.json() : null))
      .then((session: { user?: SessionUser } | null) => {
        if (!cancelled) {
          setUser(session?.user ?? null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!loaded || !user) {
    return (
      <Link
        href="/signin"
        className="rounded-full border border-rule px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
      >
        Sign in
      </Link>
    );
  }

  const label = user.name ?? user.email ?? "Account";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-rule px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-accent"
      >
        <User className="size-4 text-ink-muted" aria-hidden />
        <span className="max-w-28 truncate">{label}</span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-lg border border-rule bg-surface-raised shadow-lg"
        >
          <Link
            role="menuitem"
            href="/library"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm text-ink hover:bg-background"
          >
            Your library
          </Link>
          <form action={signOutAction} className="border-t border-rule">
            <button
              type="submit"
              role="menuitem"
              className="block w-full px-4 py-2.5 text-left text-sm text-ink hover:bg-background"
            >
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
