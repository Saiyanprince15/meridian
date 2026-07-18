"use server";

import { signOut } from "@/auth";

/** Sign out and return to the homepage. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
