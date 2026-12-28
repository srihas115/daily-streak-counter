"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "./actions";

type Props = {
  variant?: "icon" | "panel";
  onLoggedOut?: () => void;
};

export default function LogoutButton({ variant = "icon", onLoggedOut }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    try {
      await logoutAction();
      onLoggedOut?.();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  if (variant === "panel") {
    return (
      <button
        type="button"
        className="logout-panel-btn"
        onClick={handleLogout}
        disabled={pending}
      >
        {pending ? "Logging out…" : "Log out"}
      </button>
    );
  }

  return (
    <button
      type="button"
      className="logout-btn"
      aria-label="Log out"
      title="Log out"
      onClick={handleLogout}
      disabled={pending}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      <span>{pending ? "Logging out…" : "Log out"}</span>
    </button>
  );
}
