"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page">
      <div className="wrap">
        <h1 className="home-title">Streaks unavailable</h1>
        <p>We couldn’t load your streaks. Please try again in a moment.</p>
        <button type="button" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
