"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createStreakAction, deleteStreakAction } from "./actions";
import { checkInAction } from "./[handle]/[streak]/actions";
import type { StreakDisplay } from "@/lib/streaks";

type Streak = StreakDisplay & { checkedInToday: boolean };

function Calendar() {
  return <svg aria-hidden="true" width="150" height="105" viewBox="0 0 150 105" fill="none">
    <g transform="rotate(-8 75 53)">
      <rect x="34" y="16" width="82" height="76" rx="15" fill="var(--code-bg)" stroke="var(--border)" />
      <path d="M34 37h82M55 10v13M95 10v13" stroke="var(--muted-2)" strokeWidth="3" strokeLinecap="round"/>
      {[0,1,2,3,4,5].map(i => <rect key={i} x={47+i%3*21} y={46+Math.floor(i/3)*20} width="14" height="14" rx="4" fill={i<4?"var(--accent)":"var(--border)"} />)}
    </g>
    <circle cx="108" cy="76" r="20" fill="var(--accent)" stroke="var(--panel-bg)" strokeWidth="4"/>
    <path d="m100 76 5 5 10-11" stroke="var(--accent-ink)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
    <path d="M15 49h12m-6-6v12m103-36h14m-7-7v14" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}

export default function Dashboard({ handle, streaks, accessKey, description }: {
  handle: string; streaks: Streak[]; accessKey: string | null; description: string;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const done = streaks.filter(s => s.checkedInToday).length;
  const ordered = [...streaks].sort((a,b) => Number(a.checkedInToday) - Number(b.checkedInToday));

  const [deleting, setDeleting] = useState<string | null>(null);

  async function remove(target: string) {
    if (!window.confirm(`Delete “${target}” and all its check-ins? This cannot be undone.`)) return;
    setDeleting(target);
    setError("");
    try {
      await deleteStreakAction(target);
    } catch {
      setError("Couldn’t delete the streak. Refresh and try again.");
    } finally {
      setDeleting(null);
    }
  }

  async function save(target: string) {
    setPending(target);
    setError("");
    try {
      if (target) await checkInAction(target);
      else {
        if (!await createStreakAction(slug)) return setError("That streak already exists. Choose another name.");
        setName("");
        setAdding(false);
      }
      router.refresh();
    } catch {
      setError("Couldn’t save. Refresh and try again.");
    } finally {
      setPending(null);
    }
  }

  return <main className="dashboard">
    <header>
      <div><h1>My streaks</h1>
        <p aria-live="polite">
          {streaks.length ? `${done} of ${streaks.length} checked in today · ` : ""}
          <code>/{handle}/</code>
        </p>
      </div>
      {!!streaks.length && !adding && <button onClick={() => setAdding(true)}>＋ New streak</button>}
    </header>
    {description && <p className="intro">{description}</p>}
    {adding && <form onSubmit={e => { e.preventDefault(); if (slug) void save(""); }}>
      <label htmlFor="streak-name">New streak</label>
      <input id="streak-name" type="text" autoFocus maxLength={64} value={name} placeholder="e.g. Morning walk"
        onChange={e => setName(e.target.value)} />
      <small>{slug ? `Your link ends in /${handle}/${slug}` : "Use letters or numbers to create a link."}</small>
      <div><button type="button" className="secondary" onClick={() => { setAdding(false); setError(""); }}>Cancel</button>
      <button disabled={!slug || pending !== null || deleting !== null}>Create streak</button></div>
    </form>}
    {error && <p role="alert">{error}</p>}
    {!streaks.length && !adding && <section className="first-streak">
      <Calendar />
      <button onClick={() => setAdding(true)}>＋ Create your first streak</button>
    </section>}
    <div className="streak-grid">
      {ordered.map(s => <article key={s.slug}>
        <Link href={{ pathname: `/${encodeURIComponent(handle)}/${encodeURIComponent(s.slug)}`, query: accessKey ? { key: accessKey } : {} }}>
          <h2><span>{s.slug.replaceAll("-", " ")}</span><span aria-hidden="true">↗</span></h2>
          {s.description && <p>{s.description}</p>}
          <div className="days"><strong>{s.count}</strong> {s.count === 1 ? "day" : "days"}</div>
          <div className="track"><div style={{width: (100*s.count/s.nextMilestone)+"%"}} /></div>
          <div className="records"><span>Goal · {s.nextMilestone} days</span><span>Best · {s.longest} days</span></div>
        </Link>
        <div className="streak-actions">
          <button className={s.checkedInToday ? "complete" : "secondary"} disabled={s.checkedInToday || pending !== null || deleting !== null}
            aria-label={(s.checkedInToday ? "Checked in today for " : "Check in for ") + s.slug}
            onClick={() => save(s.slug)}>{s.checkedInToday ? "✓ Done today" : pending === s.slug ? "Saving…" : "Check in"}</button>
          <button type="button" className="delete-streak" aria-label={`Delete streak ${s.slug}`}
            disabled={pending !== null || deleting !== null} onClick={() => remove(s.slug)}>
            {deleting === s.slug ? "Deleting…" : "Delete"}
          </button>
        </div>
      </article>)}
    </div>
  </main>;
}
