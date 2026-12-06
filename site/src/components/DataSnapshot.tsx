import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { fmt, useJson } from "../data/load";
import { GatherScenes } from "./GatherScenes";
import { Reveal } from "./Reveal";
import { Term } from "./Term";

// Week 1, "The data": real rows from the raw catalog (written by scripts/extract.py as snapshot.json),
// what each column means, and how one group's many rows become one event.

type Cell = number | string | null;
interface Snapshot {
  source: string;
  columns: string[];
  rows_total: number;
  groups_total: number;
  rows_with_group: number;
  cycle_years: Record<string, [number, number]>;
  day: [number, number, number];
  day_rows: Cell[][];
  day_count: number;
  group: string;
  track: Cell[][];
  track_cmd: number[];
  prefix_codes: Record<string, number[]>;
  prefix_years: Record<string, [number, number]>;
}

// What each column means, shown when its name is clicked.
function meanings(s: Snapshot): Record<string, { unit?: string; body: ReactNode }> {
  const codes = Object.entries(s.prefix_codes)
    .map(([p, c]) => `${c.join(", ")} = ${p}`)
    .join(" · ");
  const date = { unit: "UTC", body: <>The date of the measurement. A group has one row for each day that an observer saw it.</> };
  const clock = { unit: "UTC", body: <>The time of the measurement. Usually, the observer measured all groups at the same time. Thus, the rows for one day have the same time.</> };
  return {
    year: date,
    month: date,
    day: date,
    hour: clock,
    minute: clock,
    second: clock,
    latitude: { unit: "degrees", body: <>The distance of the group north or south of the solar equator. A positive value is north. A negative value is south.</> },
    longitude: { unit: "degrees", body: <>The position of the group around the Sun, in a frame that turns with the Sun. With the date, it gives the position of the group on the visible disk.</> },
    correctedArea: { unit: "MSH (millionths of a solar hemisphere)", body: <>The area of the group. Near the edge of the disk, a group looks smaller than it is. The correction removes this effect.</> },
    CAUnc: { unit: "MSH", body: <>The uncertainty of <code>correctedArea</code>.</> },
    uniqueID: { body: <>The name of the group. All the rows of one group have the same name. The prefix gives the source catalog.</> },
    CYCLE: { body: <>The solar cycle of the group, as this catalog gives it. Other catalogs can give a different cycle to a group near the start or the end of a cycle.</> },
    survey: { body: <>A code for the source catalog. In this catalog, each code has one ID prefix: {codes}.</> },
  };
}

const show = (v: Cell, col: string) => {
  if (v === null) return <span className="ds-null">empty</span>;
  if (typeof v === "number" && ["hour", "minute", "second", "CYCLE", "survey"].includes(col)) return String(Math.round(v));
  return String(v);
};
const dateOf = (r: Cell[]) => new Date(Date.UTC(Number(r[0]), Number(r[1]) - 1, Number(r[2]), Number(r[3] ?? 12), Number(r[4] ?? 0), Number(r[5] ?? 0)));
const shortDate = (r: Cell[]) => dateOf(r).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
function decimalYear(r: Cell[]) {
  const y = Number(r[0]);
  const start = Date.UTC(y, 0, 1);
  return y + (dateOf(r).getTime() - start) / (Date.UTC(y + 1, 0, 1) - start);
}

export function DataSnapshot() {
  const state = useJson<Snapshot>(1, "snapshot.json");
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<{ col: string; x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  // Click elsewhere or press Escape to close the explanation.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".ds-th-btn, .ds-pop")) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (state.status !== "ready") return state.status === "error" ? <p className="ds-note">Could not load the data snapshot ({state.message}).</p> : null;
  const s = state.metrics;
  const mean = meanings(s);
  const col = (name: string) => s.columns.indexOf(name);
  // The day the example group was largest: easy to see in the measuring scene.
  const trackAreas = s.track.map((r) => Number(r[s.columns.indexOf("correctedArea")]));
  const peakRow = trackAreas.indexOf(Math.max(...trackAreas));
  const cycles = Object.keys(s.cycle_years).sort((p, q) => Number(p) - Number(q));
  const last = cycles[cycles.length - 1];
  const [y, m, d] = s.day;
  const dayLabel = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  // The explanation sits above the clicked column name, kept inside the table's frame.
  const toggle = (c: string, el: HTMLElement) => {
    if (open?.col === c) return setOpen(null);
    const f = frame.current!.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    setOpen({ col: c, x: b.left + b.width / 2 - f.left, y: b.top - f.top });
  };
  const POP_W = 280;
  const popLeft = open && frame.current ? Math.min(Math.max(open.x - POP_W / 2, 0), frame.current.clientWidth - POP_W) : 0;
  const cellClass = (c: string) => (open?.col === c ? "on" : undefined);

  return (
    <>
      <Reveal>
        <p className="ds-lede">
          Sunspots are dark, cool areas on the surface of the Sun. Usually, they occur in groups. The number of sunspots increases and decreases in a cycle of approximately
          eleven years. Astronomers give each cycle a number.
        </p>
        <p className="ds-lede">
          This dataset is a catalog of sunspot groups. ButterflAI 1.0 used the same catalog. The catalog has data for {cycles.length} cycles. The data starts in{" "}
          {s.cycle_years[cycles[0]][0]}, in cycle {cycles[0]}. The data stops in {s.cycle_years[last][1]}, before the end of cycle {last}.
        </p>
        <p className="ds-lede">
          On most days, an observer recorded each group on the Sun: its position and its size. The method changed with time. Scroll to see the three methods.
        </p>
      </Reveal>

      <GatherScenes
        years={s.prefix_years}
        group={s.group}
        day={`${shortDate(s.track[peakRow])} ${Number(s.track[peakRow][0])}`}
        lat={Number(s.track[peakRow][s.columns.indexOf("latitude")])}
        cmd={s.track_cmd[peakRow]}
        area={Number(s.track[peakRow][s.columns.indexOf("correctedArea")])}
      />
      <p className="ds-note gs-sources">
        Sources:{" "}
        <a href="https://arxiv.org/abs/1305.7400">Arlt and others, on Schwabe's drawings</a> ·{" "}
        <a href="https://www.ngdc.noaa.gov/stp/space-weather/online-publications/greenwich/documentation/dataset-description_greenwich-publications.pdf">NOAA, Greenwich Photoheliographic Results</a> ·{" "}
        <a href="https://arxiv.org/abs/1608.08419">Baranyi and others, on the Debrecen data</a>. Until the end of solar cycle 20, most rows are from the Greenwich (RGO) plates. The rows for
        cycles 21–23 are from the Debrecen Photoheliographic Data (DPD). Newer rows come from another catalog.
      </p>

      <Reveal>
        <p className="ds-lede">
          Each row gives the measurement of one group on one day. {fmt.int(s.rows_with_group)} rows contain a group. These rows include {fmt.int(s.groups_total)}{" "}
          different groups. The catalog also has rows for days with no recorded sunspots. These rows have no group, no latitude and no cycle. Thus, they do not become events.
        </p>
        <p className="ds-lede">
          The catalog has {fmt.int(s.rows_total)} rows in total. There is a row for almost every day. Thus, a row with no sunspots does not show that an observer examined the
          Sun on that day.
        </p>
        <p className="ds-lede">
          The table below shows {s.day_rows.length} of the {s.day_count} rows for {dayLabel}. The values are the same as the values in the catalog. To see the meaning of a
          column, click its name.
        </p>
      </Reveal>

      <Reveal>
        <div className="ds-frame" ref={frame}>
          <div className="ds-table-wrap" onScroll={() => setOpen(null)}>
            <table className="ds-table">
              <thead>
                <tr>
                  {s.columns.map((c) => (
                    <th key={c} className={cellClass(c)} scope="col">
                      <button
                        type="button"
                        className="ds-th-btn"
                        aria-expanded={open?.col === c}
                        aria-controls={open?.col === c ? "ds-pop" : undefined}
                        onClick={(e) => toggle(c, e.currentTarget)}
                      >
                        {c}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.day_rows.map((r, i) => (
                  <tr key={i} className={r[col("uniqueID")] === s.group ? "ds-follow" : undefined}>
                    {r.map((v, j) => (
                      <td key={j} className={cellClass(s.columns[j])}>
                        {show(v, s.columns[j])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AnimatePresence>
            {open && (
              <motion.div
                key={open.col}
                id="ds-pop"
                role="dialog"
                aria-label={`What ${open.col} means`}
                className="ds-pop"
                style={{ left: popLeft, top: open.y, width: POP_W }}
                initial={reduce ? { opacity: 0, y: "-100%" } : { opacity: 0, y: "calc(-100% + 6px)" }}
                animate={{ opacity: 1, y: "-100%" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <div className="ds-pop-head">
                  <code>{open.col}</code>
                  {mean[open.col]?.unit && <span>{mean[open.col].unit}</span>}
                </div>
                <p>{mean[open.col]?.body}</p>
                <i className="ds-pop-arrow" style={{ left: open.x - popLeft }} aria-hidden="true" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className="ds-note ds-key">
          <i aria-hidden="true" />
          <span>
            The orange row is group <code>{s.group}</code> on the first day that an observer saw it. The next part follows this group from its first row to its last row.
          </span>
        </p>
      </Reveal>

      <GroupTrack s={s} />
    </>
  );
}

// One group from many rows to one event, in three steps: its rows, the row we keep, and the size and cycle check.
function GroupTrack({ s }: { s: Snapshot }) {
  const ci = (n: string) => s.columns.indexOf(n);
  const rows = s.track;
  const areas = rows.map((r) => Number(r[ci("correctedArea")]));
  const maxA = Math.max(...areas);
  const peak = areas.indexOf(maxA);
  const first = rows[0];
  const lat = Number(first[ci("latitude")]);
  const cycle = Math.round(Number(first[ci("CYCLE")]));
  const bigEnough = maxA > 30;
  const inSpan = cycle >= 12 && cycle <= 23;
  const where = (c: number) => (Math.abs(c) < 5 ? "near the centre" : `${Math.abs(Math.round(c))}° ${c < 0 ? "east" : "west"} of the centre`);

  return (
    <Reveal>
      <div className="ds-track">
        <h3 className="ds-track-title">From many rows to one event</h3>
        <p className="ds-lede">
          The catalog has {rows.length} rows for group <code>{s.group}</code>, one for each day that an observer saw it. A point process needs one event for each group. These
          three steps make that event.
        </p>

        <ol className="ds-steps">
          <li>
            <span className="ds-step-n">1</span>
            <div>
              <h4>Collect all the rows of the group</h4>
              <p>The rows have the same <code>uniqueID</code>. The group moves from the east edge of the disk to the west edge as the Sun turns.</p>
              <div className="ds-table-wrap ds-mini">
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th scope="col"><span className="ds-th-plain">date</span></th>
                      <th scope="col"><span className="ds-th-plain">latitude</span></th>
                      <th scope="col"><span className="ds-th-plain">position on the disk</span></th>
                      <th scope="col"><span className="ds-th-plain">correctedArea (MSH)</span></th>
                      <th scope="col" aria-label="note" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className={i === 0 ? "ds-follow" : i === peak ? "ds-peak" : undefined}>
                        <td>{shortDate(r)} {Number(r[0])}</td>
                        <td>{Number(r[ci("latitude")]).toFixed(1)}°</td>
                        <td>{where(s.track_cmd[i])}</td>
                        <td>{areas[i]}</td>
                        <td className="ds-tagcell">{i === 0 ? "first row" : i === peak ? "largest area" : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </li>
          <li>
            <span className="ds-step-n">2</span>
            <div>
              <h4>Keep only the first row</h4>
              <p>
                The date of the first row is the event time. The latitude of the first row is the event latitude. The other rows do not give a new event.
              </p>
              <dl className="ds-event">
                <dt>event time</dt>
                <dd>{shortDate(first)} {Number(first[0])} = {decimalYear(first).toFixed(4)} (<Term k="decimalYear">decimal year</Term>)</dd>
                <dt>latitude</dt>
                <dd>{lat.toFixed(1)}°, so the group is in the {lat >= 0 ? "north" : "south"} wing</dd>
                <dt>cycle</dt>
                <dd>{cycle}</dd>
              </dl>
            </div>
          </li>
          <li>
            <span className="ds-step-n">3</span>
            <div>
              <h4>Check the size and the cycle</h4>
              <p>Week 1 keeps a group only if both conditions are true.</p>
              <ul className="ds-checks">
                <li className={bigEnough ? "yes" : "no"}>
                  Largest area is more than 30 MSH: {fmt.int(Math.round(maxA))} MSH on {shortDate(rows[peak])}.
                </li>
                <li className={inSpan ? "yes" : "no"}>Cycle is in 12–23: cycle {cycle}.</li>
              </ul>
              <p className="ds-result">{bigEnough && inSpan ? "Result: this group is one event in the Week 1 event table." : "Result: Week 1 drops this group."}</p>
            </div>
          </li>
        </ol>

        <p className="ds-note">
          An observer first saw this group {where(s.track_cmd[0])}, and it was already {Math.round(areas[0])} MSH. Thus, the group probably appeared some days before the first
          row. The event time is later than the true emergence. The section “Assumptions and limits” gives more information.
        </p>
      </div>
    </Reveal>
  );
}
