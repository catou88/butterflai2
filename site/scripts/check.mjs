// Number audit: every figure the site states must trace to a submitted or course file.
//
// 1. Prose numbers: walk JSX text and prose-like string literals in src/ with the TypeScript
//    parser. Each "significant" number (decimal, comma-grouped, 3+ digits, or a percentage)
//    must appear in the source corpus below (course files, REPORT.md, the submitted notebook), or in metrics.json formatted the way the site does.
// 2. Runtime numbers: run each week's formatter (src/data/derived.ts, week2.ts … week5.ts) on that
//    week's metrics.json and require every formatted value to appear in that week's REPORT.md.
// 3. Structure: the extracted assets exist and match their sources. For Week 3, the site's own belt
//    code (src/data/week3.ts) must reproduce every held-out expected count the notebook stored.
//
// Exit code 1 on any failure.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SITE = dirname(dirname(fileURLToPath(import.meta.url)));
const REPO = dirname(SITE);
const W1 = join(REPO, "submissions/weeks/week_01");
const W2 = join(REPO, "submissions/weeks/week_02");
const W3 = join(REPO, "submissions/weeks/week_03");
const W4 = join(REPO, "submissions/weeks/week_04");
const W5 = join(REPO, "submissions/weeks/week_05");
const W6 = join(REPO, "submissions/weeks/week_06");
const W7 = join(REPO, "submissions/weeks/week_07");
const W8 = join(REPO, "submissions/weeks/week_08");
const failures = [];
const fail = (msg) => failures.push(msg);

// ---------- corpus ----------
const sources = [
  join(W1, "REPORT.md"),
  join(W2, "REPORT.md"),
  join(REPO, "weeks/week_02/README.md"),
  join(W3, "REPORT.md"),
  join(REPO, "weeks/week_03/README.md"),
  join(W4, "REPORT.md"),
  join(REPO, "weeks/week_04/README.md"),
  join(W5, "REPORT.md"),
  join(REPO, "weeks/week_05/README.md"),
  join(W6, "REPORT.md"),
  join(REPO, "weeks/week_06/README.md"),
  join(W7, "REPORT.md"),
  join(W8, "REPORT.md"),
  join(REPO, "weeks/week_07/README.md"),
  join(REPO, "weeks/week_08/README.md"),
  join(REPO, "README.md"),
  join(REPO, "data/README.md"),
  join(REPO, "weeks/week_01/README.md"),
  join(REPO, "submissions/README.md"),
  join(REPO, "LICENSE"),
];
const metrics = JSON.parse(readFileSync(join(W1, "metrics.json"), "utf8"));
const report = readFileSync(join(W1, "REPORT.md"), "utf8");
const metrics2 = JSON.parse(readFileSync(join(W2, "metrics.json"), "utf8"));
const report2 = readFileSync(join(W2, "REPORT.md"), "utf8");
const source3 = JSON.parse(readFileSync(join(W3, "metrics.json"), "utf8"));
const report3 = readFileSync(join(W3, "REPORT.md"), "utf8");
const pub3 = join(SITE, "public/data/week03");
// The site ships Week 3's metrics.json without its per-event and audit keys (scripts/extract.py).
const metrics3 = JSON.parse(readFileSync(join(pub3, "metrics.json"), "utf8"));
const metrics4 = JSON.parse(readFileSync(join(W4, "metrics.json"), "utf8"));
const report4 = readFileSync(join(W4, "REPORT.md"), "utf8");
const metrics5 = JSON.parse(readFileSync(join(W5, "metrics.json"), "utf8"));
const report5 = readFileSync(join(W5, "REPORT.md"), "utf8");
const pub5 = join(SITE, "public/data/week05");
const amps5 = JSON.parse(readFileSync(join(pub5, "amplitudes.json"), "utf8"));
const metrics6 = JSON.parse(readFileSync(join(W6, "metrics.json"), "utf8"));
const report6 = readFileSync(join(W6, "REPORT.md"), "utf8");
const pub6 = join(SITE, "public/data/week06");

const metricStrings = new Set();
const addNumber = (v) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return;
  for (let d = 0; d <= 4; d++) metricStrings.add(v.toFixed(d));
  metricStrings.add(Math.round(v).toLocaleString("en-US"));
  metricStrings.add(`${(v * 100).toFixed(2)}%`);
};
const walk = (v) => (Array.isArray(v) ? v.forEach(walk) : v && typeof v === "object" ? Object.values(v).forEach(walk) : addNumber(v));
walk(metrics);
walk(metrics2);
walk(metrics3);
walk(metrics4);
walk(metrics5);
walk(metrics6);

const notebookText = (path) =>
  JSON.parse(readFileSync(path, "utf8")).cells.map((c) => [].concat(c.source).join("")).join("\n");
const notebooks = [join(W1, "01_counting_process.ipynb"), join(W2, "02_rate_1d.ipynb"), join(W3, "03_latent_belt.ipynb"), join(W4, "04_scoreboard1.ipynb"), join(W5, "05_neural_fields.ipynb"), join(W6, "06_memory.ipynb"), join(W7, "07_longitude.ipynb"), join(W8, "08a_train.ipynb")].map(notebookText);
// Week 7 has no metrics.json: its page quotes numbers that the executed notebook prints, so the printed
// (stream) outputs of that notebook are part of the corpus too.
const notebookOutputs = (path) =>
  JSON.parse(readFileSync(path, "utf8"))
    .cells.flatMap((c) => c.outputs ?? [])
    .filter((o) => o.output_type === "stream")
    .map((o) => [].concat(o.text).join(""))
    .join("\n");
const outputs7 = notebookOutputs(join(W7, "07_longitude.ipynb"));
const outputs8 = notebookOutputs(join(W8, "08a_train.ipynb"));
const corpus = [...sources.map((p) => readFileSync(p, "utf8")), ...notebooks, outputs7, outputs8].join("\n").replace(/[–−]/g, "-");

// ---------- 1. prose numbers ----------
const SIGNIFICANT = /\d{1,3}(?:,\d{3})+|\d+\.\d+%?|\d{3,}|\d+%/g;

function proseNodes(file) {
  const src = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const visit = (node) => {
    if (ts.isJsxText(node)) out.push(node.getText());
    else if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && /[A-Za-z].* .*[A-Za-z]/.test(node.text) && !node.text.includes("calc(")) {
      // prose-like: has words and spaces. Skips class names, colors, paths, numbers-only strings.
      const parent = node.parent;
      const isImport = parent && ts.isImportDeclaration(parent);
      if (!isImport) out.push(node.text);
    } else if (ts.isTemplateExpression(node) && !node.getText().includes("calc(")) {
      out.push(node.head.text, ...node.templateSpans.map((s) => s.literal.text));
    }
    ts.forEachChild(node, visit);
  };
  visit(src);
  return out;
}

const files = [];
const collect = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) collect(p);
    else if (/\.(tsx?|mts)$/.test(name)) files.push(p);
  }
};
collect(join(SITE, "src"));

let audited = 0;
for (const file of files) {
  for (const text of proseNodes(file)) {
    for (const token of text.match(SIGNIFICANT) ?? []) {
      audited++;
      if (corpus.includes(token) || metricStrings.has(token)) continue;
      fail(`${relative(SITE, file)}: "${token}" not found in REPORT.md, course READMEs or metrics.json  …${text.trim().slice(0, 80)}`);
    }
  }
}

// ---------- 2. runtime-derived numbers ----------
// The page formats these in src/data/derived.ts. Import that same file (Node strips the types),
// so every value the page can show is audited, not a hand-kept copy of the list.
const { derived, PEAK_AREA_GROUPS } = await import("../src/data/derived.ts");
const expect = (label, str, rep = report, name = "week_01/REPORT.md") => {
  audited++;
  if (!rep.includes(str)) fail(`runtime ${label} = "${str}" not found in ${name}`);
};
for (const [key, { text }] of Object.entries(derived(metrics))) expect(key, text);
expect("PEAK_AREA_GROUPS", PEAK_AREA_GROUPS.toLocaleString("en-US"));
// Values the page formats inline from metrics.json fields.
expect("events", metrics.events.toLocaleString("en-US"));
expect("events/hemicycle-year", metrics.mean_events_per_hemicycle_year.toFixed(2));
expect("hemicycle-years", metrics.hemicycle_years.toFixed(2));
expect("finite NLL", metrics.legacy_finite_nll.toFixed(4));
expect("tied gaps", metrics.tied_gaps.toLocaleString("en-US"));
expect("tied %", `${(metrics.tied_gap_fraction * 100).toFixed(2)}%`);

const { derived2 } = await import("../src/data/week2.ts");
for (const [key, { text }] of Object.entries(derived2(metrics2))) expect(`week 2 ${key}`, text, report2, "week_02/REPORT.md");
// Week 2 values the page formats inline from metrics.json fields.
expect("week 2 onsets at bound", `${metrics2.onset_at_lower_bound_count} of ${metrics2.hemicycles}`, report2, "week_02/REPORT.md");
expect("week 2 naive KS count", `${metrics2.naive_fitted_ks_p_above_005_count}/${metrics2.hemicycles}`, report2, "week_02/REPORT.md");
expect("week 2 sealed cycles", metrics2.withheld_cycles.slice(0, -1).join(", "), report2, "week_02/REPORT.md");

const { derived3, signCounts, foldKey, intensity, wingGains, VARIANTS, VARIANT_LABEL } = await import("../src/data/week3.ts");
const W3NAME = "week_03/REPORT.md";
for (const [key, { text }] of Object.entries(derived3(metrics3))) expect(`week 3 ${key}`, text, report3, W3NAME);
for (const v of ["amplitude", "latitude"]) {
  const { wings, cycles } = signCounts(metrics3, v);
  expect(`week 3 ${v} wings`, `${wings} wings`, report3, W3NAME);
  expect(`week 3 ${v} cycles`, `${cycles} cycle averages`, report3, W3NAME);
}
expect("week 3 sealed cycles", metrics3.withheld_cycles.slice(0, -1).join(", "), report3, W3NAME);
expect("week 3 mesh", `${metrics3.mesh_shape[0]} × ${metrics3.mesh_shape[1]}`, report3, W3NAME);

const { derived4 } = await import("../src/data/week4.ts");
for (const [key, { text }] of Object.entries(derived4(metrics4))) expect(`week 4 ${key}`, text, report4, "week_04/REPORT.md");

const { derived5, seedSummary, scaler, seedRuns, row: row5, NEURAL, CHAMPION, MY_WEEK4 } = await import("../src/data/week5.ts");
const W5NAME = "week_05/REPORT.md";
for (const [key, { text }] of Object.entries(derived5(metrics5, amps5))) expect(`week 5 ${key}`, text, report5, W5NAME);
for (const n of NEURAL) for (const [key, { text }] of Object.entries(seedSummary(metrics5, n))) expect(`week 5 ${n} ${key}`, text, report5, W5NAME);

const { derived6, boardRows, BOARD_ORDER, run: run6 } = await import("../src/data/week6.ts");
const W6NAME = "week_06/REPORT.md";
for (const [key, { text }] of Object.entries(derived6(metrics6))) expect(`week 6 ${key}`, text, report6, W6NAME);
for (const row of boardRows(metrics6)) for (const [key, text] of Object.entries(row.cells)) if (text !== "—") expect(`week 6 board ${row.base}/${row.arm} ${key}`, text, report6, W6NAME);

// ---------- 3. assets ----------
const pub = join(SITE, "public/data/week01");
const copied = JSON.parse(readFileSync(join(pub, "metrics.json"), "utf8"));
if (JSON.stringify(copied) !== JSON.stringify(metrics)) fail("public metrics.json differs from submissions/weeks/week_01/metrics.json — run npm run extract");
const bf = JSON.parse(readFileSync(join(pub, "butterfly.json"), "utf8"));
if (bf.n !== metrics.events || bf.t.length !== metrics.events) fail(`butterfly.json has ${bf.n} events; metrics.json says ${metrics.events}`);
for (const f of ["fig1_butterfly", "fig2_legacy_model", "fig3_metrics_by_window", "fig4_staircases", "fig5_gaps", "fig6_poisson_check", "fig7_fano_vs_nulls"]) {
  if (!existsSync(join(pub, `${f}.png`))) fail(`missing figure ${f}.png`);
}
const pub2 = join(SITE, "public/data/week02");
const copied2 = JSON.parse(readFileSync(join(pub2, "metrics.json"), "utf8"));
if (JSON.stringify(copied2) !== JSON.stringify(metrics2)) fail("public week02/metrics.json differs from submissions/weeks/week_02/metrics.json — run npm run extract");
if (metrics2.fits.length !== metrics2.hemicycles) fail(`week 2 has ${metrics2.fits.length} fits; metrics.json says ${metrics2.hemicycles} hemicycles`);
for (const f of ["fig1_counts_by_wing", "fig2_integral_term", "fig3_shape_convergence", "fig4_fits", "fig5_thinning_recovery", "fig6_failures", "fig7_qq_ks", "fig8_identifiability"]) {
  if (!existsSync(join(pub2, `${f}.png`))) fail(`missing week 2 figure ${f}.png`);
}

// Week 3: the trimmed metrics, the fold models and the held-out events must match the submission.
const HEAVY = ["heldout_events_on_constant_fold_clock", "fold_details", "all_pooled_audits"];
const trimmed = Object.fromEntries(Object.entries(source3).filter(([k]) => !HEAVY.includes(k)));
if (JSON.stringify(trimmed) !== JSON.stringify(metrics3)) fail("public week03/metrics.json differs from the submission minus its heavy keys — run npm run extract");
const folds3 = JSON.parse(readFileSync(join(pub3, "folds.json"), "utf8"));
for (const [key, f] of Object.entries(source3.fold_details)) {
  const want = { shared: f.fit.shared, reference: f.reference, rows: f.rows };
  if (JSON.stringify(folds3[key]) !== JSON.stringify(want)) fail(`week03/folds.json ${key} differs from metrics.json fold_details`);
}
if (Object.keys(folds3).length !== VARIANTS.length * metrics3.development_cycles.length) fail(`week03/folds.json has ${Object.keys(folds3).length} folds`);
const events3 = JSON.parse(readFileSync(join(pub3, "events.json"), "utf8"));
for (const [wing, [lat, s]] of Object.entries(source3.heldout_events_on_constant_fold_clock)) {
  const [plat, ps] = events3[wing] ?? [[], []];
  const n = source3.loco.find((r) => r.hemicycle === wing)?.n;
  if (plat.length !== lat.length || ps.length !== s.length || lat.length !== n) fail(`week03/events.json ${wing}: ${plat.length} events, metrics.json n = ${n}`);
  else if (lat.some((v, i) => v !== plat[i]) || s.some((v, i) => Math.abs(v - ps[i]) > 5.01e-5)) fail(`week03/events.json ${wing}: values differ beyond rounding`);
}
// The page draws each held-out belt with src/data/week3.ts. Integrating that code on the notebook's
// fixed mesh must give the expected count the notebook stored for every held-out wing.
{
  const [lo, hi] = metrics3.observation_window_years;
  const [latLo, latHi] = metrics3.latitude_domain_degrees;
  const [ns, nl] = metrics3.mesh_shape;
  const weights = (n, a, b) => Array.from({ length: n }, (_, i) => ((b - a) / (n - 1)) * (i === 0 || i === n - 1 ? 0.5 : 1));
  const ws = weights(ns, lo, hi);
  const wl = weights(nl, latLo, latHi);
  let worst = 0;
  for (const v of VARIANTS) {
    for (const cycle of metrics3.development_cycles) {
      const fold = folds3[foldKey(v, cycle)];
      for (const row of fold.rows) {
        const belt = { variant: v, shared: fold.shared, reference: fold.reference, a: row["a (area record)"], onset: lo };
        let total = 0;
        for (let i = 0; i < ns; i++) {
          const s = lo + (i * (hi - lo)) / (ns - 1);
          for (let j = 0; j < nl; j++) total += ws[i] * wl[j] * intensity(belt, latLo + (j * (latHi - latLo)) / (nl - 1), s);
        }
        worst = Math.max(worst, Math.abs(total / row["predicted (area record)"] - 1));
      }
    }
  }
  audited++;
  if (!(worst < 1e-9)) fail(`week 3 belt code: held-out expected counts differ from the notebook by up to ${worst.toExponential(2)} (relative)`);
}
// The per-wing gains the page plots (wingGains in src/data/week3.ts) must average to the paired means.
for (const v of ["amplitude", "latitude"]) {
  const gains = wingGains(metrics3, folds3, v).map((r) => r.gain);
  const meanGain = gains.reduce((a, b) => a + b, 0) / gains.length;
  const want = -metrics3.paired_width_comparison.find((r) => r.model === VARIANT_LABEL[v])["mean NLL difference"];
  audited++;
  if (Math.abs(meanGain - want) > 1e-9) fail(`week 3 ${v}: per-wing gains average ${meanGain}, metrics.json says ${want}`);
}
const pub4 = join(SITE, "public/data/week04");
if (readFileSync(join(pub4, "metrics.json"), "utf8") !== readFileSync(join(W4, "metrics.json"), "utf8")) fail("public week04/metrics.json differs from submissions/weeks/week_04/metrics.json — run npm run extract");
if (metrics4.leaderboard.length !== metrics4.variants_cached) fail(`week 4 leaderboard has ${metrics4.leaderboard.length} rows; variants_cached is ${metrics4.variants_cached}`);
if (!metrics4.leaderboard.every((r) => r.same_fingerprint)) fail("week 4: a leaderboard row was scored with a different protocol fingerprint");
if (!metrics4.leaderboard.some((r) => r.name === metrics4.submission.variant)) fail("week 4: the submitted variant is not on the leaderboard");
for (const f of ["fig1_data", "fig2_pooling_question", "fig3_knob_catalog", "fig4_surface", "fig5_cost", "fig6_board", "fig7_sum_of_knobs", "fig8_protocol", "fig9_cycle19", "fig10_cycle19_difference"]) {
  if (!existsSync(join(pub4, `${f}.png`))) fail(`missing week 4 figure ${f}.png`);
}
// Week 5: metrics copied verbatim; the amplitudes the page draws match the notebook's printed table and scaler.
if (readFileSync(join(pub5, "metrics.json"), "utf8") !== readFileSync(join(W5, "metrics.json"), "utf8")) fail("public week05/metrics.json differs from submissions/weeks/week_05/metrics.json — run npm run extract");
if (!metrics5.results.every((r) => r.same_fingerprint)) fail("week 5: a result was scored with a different protocol fingerprint");
{
  const wings = metrics5.protocol_fingerprint.recipe.wings;
  if (JSON.stringify(Object.keys(amps5)) !== JSON.stringify(wings)) fail(`week05/amplitudes.json wings ${Object.keys(amps5)} differ from the recipe's ${wings}`);
  const nb = JSON.parse(readFileSync(join(W5, "05_neural_fields.ipynb"), "utf8"));
  const printed = nb.cells.flatMap((c) => c.outputs ?? []).map((o) => [].concat(o.text ?? []).join("")).join("\n");
  for (const [w, [a, n]] of Object.entries(amps5)) {
    audited++;
    if (!new RegExp(`^${w}\\s+${a.toFixed(3)}\\s+${n}\\s`, "m").test(printed)) fail(`week05/amplitudes.json ${w} = ${a}, ${n} not in the notebook's printed table`);
  }
  // The site recomputes the scaler from the printed (3-decimal) amplitudes; it must match the notebook's.
  const hit = /mean log A (-?[\d.]+), sd ([\d.]+)/.exec(printed);
  const s = scaler(amps5, wings);
  audited++;
  if (!hit || Math.abs(s.mu - Number(hit[1])) > 0.005 || Math.abs(s.sigma - Number(hit[2])) > 0.005) fail(`week 5 scaler ${s.mu}, ${s.sigma} differs from the notebook's ${hit?.slice(1)}`);
  // The seed board averages per-wing differences; that average must equal each run's stored paired difference.
  const champ = row5(metrics5, CHAMPION);
  for (const r of [...NEURAL.flatMap((n) => seedRuns(metrics5, n)), row5(metrics5, MY_WEEK4), row5(metrics5, "baseline")]) {
    const gaps = r.scored_wings.map((w) => r.per_wing_nll[w] - champ.per_wing_nll[w]);
    audited++;
    if (Math.abs(gaps.reduce((a, b) => a + b, 0) / gaps.length - r.paired_vs_champion) > 1e-9) fail(`week 5 ${r.name}: per-wing gaps do not average to paired_vs_champion`);
  }
  if (MY_WEEK4 !== metrics4.submission.variant) fail(`week 5 MY_WEEK4 ${MY_WEEK4} is not the Week 4 submission ${metrics4.submission.variant}`);
}
for (const f of ["fig1_data_champion", "fig2_torch_likelihood", "fig3_warm_start", "fig4_unconditional", "fig5_stopping", "fig6_conditioning", "fig7_conditional_field", "fig8_board", "fig9_cycle18", "fig10_fields", "fig11_seeds"]) {
  if (!existsSync(join(pub5, `${f}.png`))) fail(`missing week 5 figure ${f}.png`);
}
// Week 6: metrics copied verbatim; the board and the history runs it is built from agree.
if (readFileSync(join(pub6, "metrics.json"), "utf8") !== readFileSync(join(W6, "metrics.json"), "utf8")) fail("public week06/metrics.json differs from submissions/weeks/week_06/metrics.json — run npm run extract");
if (!Object.values(metrics6.history_runs).every((r) => r.same_fingerprint)) fail("week 6: a history run was scored with a different protocol fingerprint");
if (metrics6.board.length !== BOARD_ORDER.length) fail(`week 6 board has ${metrics6.board.length} rows; the page shows ${BOARD_ORDER.length}`);
for (const [base, arm] of BOARD_ORDER) {
  const b = metrics6.board.find((x) => x.base === base && x.arm === arm);
  const r = run6(metrics6, base, arm);
  const own = run6(metrics6, base, "nohist");
  audited++;
  if (Math.abs(b.held_out_nll - r.held_out_nll) > 5e-5) fail(`week 6 ${base}/${arm}: board NLL ${b.held_out_nll} differs from its run ${r.held_out_nll}`);
  // Δ is the gain over the same base's no-history row, and the per-wing gains the readings chart draws average to it.
  if (arm !== "nohist") {
    audited++;
    if (Math.abs(b.delta - (r.held_out_nll - own.held_out_nll) * -1) > 2e-4) fail(`week 6 ${base}/${arm}: Δ ${b.delta} is not its base's NLL minus its own`);
    const gains = Object.values(b.per_wing_gain);
    audited++;
    if (Math.abs(gains.reduce((a, g) => a + g, 0) / gains.length - b.delta) > 2e-4) fail(`week 6 ${base}/${arm}: per-wing gains do not average to Δ`);
  }
  // The arm inspector splits each wing's expected count into base and history; the parts must add up.
  for (const [w, s] of Object.entries(r.wings)) {
    audited++;
    if (Math.abs(s.from_base + s.from_history - s.predicted) > 1e-3) fail(`week 6 ${base}/${arm} ${w}: base + history ≠ predicted`);
  }
}
for (const f of ["fig1_data_bases", "fig2_mechanisms", "fig3_history_field", "fig4_compensator", "fig5_pair_counts", "fig6_arrow", "fig7_four_readings", "fig8_two_bases", "fig9_residuals", "fig10_board", "fig11_readings", "fig12_leak", "fig13_generated", "fig14_longitude"]) {
  if (!existsSync(join(pub6, `${f}.png`))) fail(`missing week 6 figure ${f}.png`);
}
for (const f of ["fig1_aligned_butterfly", "fig2_field_emission", "fig2b_mesh_refinement", "fig3_intensity_surface", "fig4_real_vs_simulated", "fig5_heldout", "fig6_width_scaling"]) {
  if (!existsSync(join(pub3, `${f}.png`))) fail(`missing week 3 figure ${f}.png`);
}

// Week 7: no metrics.json. The values that the page draws (src/data/week7.ts) must appear exactly as
// written in week_07/REPORT.md or in the executed notebook (its cells or its printed output); the 17 figures must exist.
{
  const { W7: values7 } = await import("../src/data/week7.ts");
  const source7 = [readFileSync(join(W7, "REPORT.md"), "utf8"), notebooks[6], outputs7].join("\n").replace(/[–−]/g, "-");
  for (const [key, text] of Object.entries(values7)) {
    audited++;
    if (!source7.includes(text.replace(/[–−]/g, "-"))) fail(`week 7 value ${key} = "${text}" not found in week_07/REPORT.md or the notebook`);
  }
  const pub7 = join(SITE, "public/data/week07");
  for (const f of ["fig1_strobe", "fig2_rotation", "fig3_aperture", "fig4_colocation_null", "fig5_residual", "fig6_gauge", "fig7_active_longitude", "fig8_variants", "fig9_mark_map", "fig10_bracket", "fig11_leaks", "fig12_generated", "fig13_week", "fig14_lag_profile", "fig15_arrow", "fig16_pooling", "fig17_mechanism"]) {
    audited++;
    if (!existsSync(join(pub7, `${f}.png`))) fail(`missing week 7 figure ${f}.png`);
  }
}

// Week 8: no metrics.json either. The strings the page draws (src/data/week8.ts) must appear exactly in
// week_08/REPORT.md or in the executed 08a notebook (cells or printed output); the 13 figures must exist.
{
  const { W8: values8, W8_BOARD: board8 } = await import("../src/data/week8.ts");
  const source8 = [readFileSync(join(W8, "REPORT.md"), "utf8"), notebooks[7], outputs8].join("\n").replace(/[–−]/g, "-");
  const check8 = (key, text) => {
    audited++;
    if (!source8.includes(text.replace(/[–−]/g, "-"))) fail(`week 8 value ${key} = "${text}" not found in week_08/REPORT.md or the notebook`);
  };
  for (const [key, text] of Object.entries(values8)) check8(key, text);
  for (const row of board8) for (const k of ["held", "gain", "se", "floor", "ks", "params"]) check8(`${row.name}.${k}`, row[k]);
  const pub8 = join(SITE, "public/data/week08");
  for (const f of ["fig1_bases", "fig2_panel", "fig3_conditioning", "fig4_encodings", "fig5_hybrid", "fig6_pooling", "fig7_catalog", "fig8_price", "fig9_board", "fig10_meshes", "fig11_leak", "fig12_generated", "fig13_candidates"]) {
    audited++;
    if (!existsSync(join(pub8, `${f}.png`))) fail(`missing week 8 figure ${f}.png`);
  }
}

if (failures.length) {
  console.error(`number audit FAILED (${failures.length} of ${audited} checks):`);
  for (const f of failures) console.error(`  ✕ ${f}`);
  process.exit(1);
}
console.log(`number audit passed: ${audited} numbers checked across ${files.length} source files`);
