import { useEffect, useState } from "react";

// Files that scripts/extract.py copies from submissions/weeks/week_NN/ into public/data/weekNN/.
export const asset = (week: number, path: string) =>
  `${import.meta.env.BASE_URL}data/week${String(week).padStart(2, "0")}/${path}`;

type State<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; metrics: T };

const cache = new Map<string, Promise<unknown>>();

function load(url: string): Promise<unknown> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url.split("/").pop()}: HTTP ${r.status}`);
      return r.json();
    });
    cache.set(url, p);
  }
  return p;
}

// One JSON file from a week's data folder, fetched once and shared by every component that asks for it.
export function useJson<T>(week: number, path: string): State<T> {
  const [state, setState] = useState<State<T>>({ status: "loading" });
  useEffect(() => {
    let live = true;
    const url = asset(week, path);
    load(url).then(
      (metrics) => live && setState({ status: "ready", metrics: metrics as T }),
      (e: unknown) => {
        cache.delete(url);
        if (live) setState({ status: "error", message: String(e) });
      },
    );
    return () => {
      live = false;
    };
  }, [week, path]);
  return state;
}

export function useMetrics<T>(week: number) {
  return useJson<T>(week, "metrics.json");
}

export const fmt = {
  int: (n: number) => n.toLocaleString("en-US"),
  pct: (n: number, d = 2) => `${(n * 100).toFixed(d)}%`,
};
