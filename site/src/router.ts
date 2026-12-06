import { useSyncExternalStore } from "react";

// Hash routes work on GitHub Pages without a server rewrite: #/about, #/week/1 … #/week/8.
export type Route = { page: "about" } | { page: "week"; week: number };

function parseHash(hash: string): Route {
  const m = /^#\/week\/([1-8])$/.exec(hash);
  if (m) return { page: "week", week: Number(m[1]) };
  return { page: "about" };
}

export const href = (r: Route) => (r.page === "about" ? "#/about" : `#/week/${r.week}`);
export const routeKey = (r: Route) => (r.page === "about" ? "about" : `week-${r.week}`);

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}
