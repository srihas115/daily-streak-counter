"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export const GO_HOME_EVENT = "dsc:go-home";

// On the home route, reset local views without a round trip.
export default function Nav() {
  const key = useSearchParams().get("key");
  const query = key ? { key } : {};
  const pathname = usePathname();

  function handleClick(e: React.MouseEvent) {
    if (pathname === "/" && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      window.dispatchEvent(new Event(GO_HOME_EVENT));
    }
  }

  return (
    <Link href={{ pathname: "/", query }} className="home-btn" aria-label="Home" onClick={handleClick}>
      ⌂
    </Link>
  );
}
