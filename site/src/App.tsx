import { useEffect, type ComponentType } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { LINKS, WEEKS } from "./content/program";
import { About } from "./pages/About";
import { Week1 } from "./pages/Week1";
import { Week2 } from "./pages/Week2";
import { Week3 } from "./pages/Week3";
import { Week4 } from "./pages/Week4";
import { Week5 } from "./pages/Week5";
import { Week6 } from "./pages/Week6";
import { Week7 } from "./pages/Week7";
import { Week8 } from "./pages/Week8";
import { WeekPlaceholder } from "./pages/WeekPlaceholder";
import { href, routeKey, useRoute, type Route } from "./router";

const TABS: { route: Route; label: string; status?: string }[] = [
  { route: { page: "about" }, label: "About" },
  ...WEEKS.map((w) => ({ route: { page: "week", week: w.number } as Route, label: `Week ${w.number}`, status: w.status })),
];

function Nav({ current }: { current: Route }) {
  return (
    <header className="site-header">
      <div className="wrap">
        <a className="brand" href={href({ page: "about" })} aria-label="ButterflAI 2.0, home">
          <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">
            <circle r="11" fill="url(#brandSun)" />
            <circle cx="-3" cy="-3" r="2" fill="#2a0d04" />
            <circle cx="3.5" cy="3" r="1.4" fill="#2a0d04" />
            <defs>
              <radialGradient id="brandSun">
                <stop offset="0" stopColor="#fff1c9" />
                <stop offset="0.6" stopColor="#ffb347" />
                <stop offset="1" stopColor="#e8590c" />
              </radialGradient>
            </defs>
          </svg>
          <span className="brand-name">
            Butterfl<b>AI</b> 2.0
          </span>
        </a>
        <nav className="tabs" aria-label="Weeks">
          {TABS.map((t, i) => {
            const active = routeKey(t.route) === routeKey(current);
            return (
              <span key={t.label} style={{ display: "contents" }}>
                {i === 1 && <span className="tab-sep" aria-hidden="true" />}
                {i === 5 && <span className="tab-sep" aria-hidden="true" title="Phase B" />}
                <a className="tab" href={href(t.route)} aria-current={active ? "page" : undefined}>
                  {active && <motion.span layoutId="tab-pill" className="pill" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                  {t.label}
                </a>
              </span>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

// Weeks with a finished page. A week is shown here only when program.ts marks it "full".
const WEEK_PAGES: Record<number, ComponentType> = { 1: Week1, 2: Week2, 3: Week3, 4: Week4, 5: Week5, 6: Week6, 7: Week7, 8: Week8 };

function Page({ route }: { route: Route }) {
  if (route.page === "about") return <About />;
  const week = WEEKS[route.week - 1];
  const Full = WEEK_PAGES[week.number];
  if (week.status === "full" && Full) return <Full />;
  return <WeekPlaceholder week={week} />;
}

export function App() {
  const route = useRoute();
  const key = routeKey(route);

  useEffect(() => {
    const week = route.page === "week" ? WEEKS[route.week - 1] : null;
    document.title = week ? `Week ${week.number}: ${week.title} · ButterflAI 2.0` : "ButterflAI 2.0 · Catherine Zheng";
    window.scrollTo({ top: 0 });
    document.querySelector('.tab[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [key]); // route is fully described by key

  return (
    <MotionConfig reducedMotion="user">
      <a className="sr-only" href="#main">Skip to content</a>
      <Nav current={route} />
      <main id="main">
        <AnimatePresence mode="wait">
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <Page route={route} />
          </motion.div>
        </AnimatePresence>
      </main>
      <footer>
        <div className="wrap">
          <p>ButterflAI 2.0 homework showcase · Catherine Zheng (<a href={LINKS.profile}>catou88</a>)</p>
          <p>
            Course: <a href={LINKS.course}>SwRI-IDEA-Lab/butterflai2</a> (MIT). Supported by NASA COFFIES, Cooperative Agreement 80NSSC22M0162.
          </p>
        </div>
      </footer>
    </MotionConfig>
  );
}
