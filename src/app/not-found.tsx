"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

export default function NotFound() {
  const key = useSearchParams().get("key");
  const query = key ? { key } : {};

  return (
    <main className="page">
      <div className="wrap">
        <h1 className="home-title">Streak not found</h1>
        <p className="reset-note" style={{ marginBottom: 12 }}>
          Streak links use the format <code>/user-id/streak</code>.
        </p>
        <Link
          href={{ pathname: "/", query }}
          className="password-cancel"
          style={{
            padding: "8px 18px",
            borderRadius: 999,
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
