"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";

type SignedInUser = { name?: string; email: string };

export function AuthNavigation() {
  const [user, setUser] = useState<SignedInUser | null>(null);

  useEffect(() => {
    let active = true;
    void authClient.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setUser(data?.user ? { name: data.user.name, email: data.user.email } : null);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => { active = false; };
  }, []);

  return user
    ? <Link className="nav-link" href="/account" title={user.email}>My account</Link>
    : <Link className="nav-link" href="/auth/sign-in">Sign in</Link>;
}

export function SignOutButton() {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setError("");
    try {
      const { error: signOutError } = await authClient.signOut();
      if (signOutError) throw signOutError;
      window.location.replace("/");
    } catch {
      setError("Could not sign you out. Please try again.");
      setIsSigningOut(false);
    }
  }

  return (
    <div>
      <button className="button button-secondary" disabled={isSigningOut} onClick={signOut} type="button">
        {isSigningOut ? "Signing out…" : "Sign out"}
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
