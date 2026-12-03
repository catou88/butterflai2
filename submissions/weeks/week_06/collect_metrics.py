"""Collect Homework 6's numbers into metrics.json, from the Week 6 caches and the executed notebook.

Week 6 helper: it lives in this folder only and no notebook imports it. Run from anywhere, after the notebook
has been executed (the caches under data/derived/week06/<profile>/ must exist):
    python submissions/weeks/week_06/collect_metrics.py

Two sources, cross-checked against each other:
  * the cached runs (parametric/*.json, history/*.json): every per-wing score, KS value and coefficient;
  * the executed notebook's printed text: the numbers a given cell computes and does not cache (the mesh
    check, the arrow-of-time calibration, the tie check, the mass below critical, the leak, the plausibility
    table). Each is read with a regular expression, and a missing pattern raises, so a changed notebook
    cannot silently produce a half-empty metrics.json.
The output is deterministic: floats rounded to 4 decimals (4 significant figures below 0.001), keys sorted, so two runs are byte-identical.
"""
import json
import math
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[2]
PROFILE = "taste"                                   # the profile the submitted notebook was run on
WEEK6 = REPO / "data" / "derived" / "week06" / PROFILE
NOTEBOOK = HERE / "06_memory.ipynb"
SCORE, KS, KS_P = "nll/yr (area record)", "ks (area record)", "ks_p (area record)"
PRED, HIST = "predicted (area record)", "history (area record)"
DIGITS = 4


def clean(value):
    """Round every float to DIGITS places (no -0.0), NaN/inf -> None, recursively; keys become strings."""
    if isinstance(value, bool) or value is None or isinstance(value, (int, str)):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            return None
        if value != 0.0 and abs(value) < 10.0 ** -(DIGITS - 1):
            return float(f"{value:.{DIGITS}g}") + 0.0          # small numbers keep 4 significant figures
        return round(value, DIGITS) + 0.0
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean(v) for v in value]
    raise TypeError(f"cannot serialise {type(value).__name__}")


def load(folder):
    """Every cached JSON result in a folder, keyed by file stem."""
    files = sorted(folder.glob("*.json"))
    if not files:
        raise FileNotFoundError(f"no cached results in {folder}; execute the notebook first")
    # the caches contain bare NaN (in_sample of the leaky arm), which json.loads accepts
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in files}


def mean(xs):
    return sum(xs) / len(xs)


def median(xs):
    xs = sorted(xs)
    k = len(xs) // 2
    return xs[k] if len(xs) % 2 else 0.5 * (xs[k - 1] + xs[k])


# ── the notebook ──────────────────────────────────────────────────────────────────────────────────────────
nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
cells = nb["cells"]
code_cells = [c for c in cells if c["cell_type"] == "code"]
errors = [o["ename"] for c in code_cells for o in c.get("outputs", []) if o["output_type"] == "error"]
unexecuted = sum(1 for c in code_cells if c.get("execution_count") is None)
live_raises = sum(1 for c in code_cells
                  if re.search(r"^\s*raise NotImplementedError", "".join(c["source"]), re.M))
commented_raises = sum(1 for c in code_cells
                       if re.search(r"^# raise NotImplementedError\(\"Task \d+", "".join(c["source"]), re.M))


def stdout(index, marker):
    """The stdout of notebook cell `index` (0-based), which must contain `marker` in its source."""
    source = "".join(cells[index]["source"])
    if marker not in source:
        raise RuntimeError(f"cell {index} no longer contains {marker!r}; the notebook layout changed")
    text = "".join("".join(o["text"]) for o in cells[index].get("outputs", [])
                   if o["output_type"] == "stream" and o["name"] == "stdout")
    if not text:
        raise RuntimeError(f"cell {index} has no printed output; execute the notebook first")
    return text


def grab(pattern, text, cast=float, flags=0):
    """The groups of the first match of `pattern` in `text`, cast; raises if the pattern is missing."""
    m = re.search(pattern, text, flags)
    if m is None:
        raise RuntimeError(f"pattern not found in notebook output: {pattern!r}")
    groups = [cast(g) for g in m.groups()]
    return groups[0] if len(groups) == 1 else groups


def source_constant(name):
    """A numeric constant assigned at the start of a line in some code cell, e.g. `N_CAP = 0.95`."""
    for c in code_cells:
        m = re.search(rf"^{name}\s*=\s*([-+0-9.eE]+)", "".join(c["source"]), re.M)
        if m:
            return float(m.group(1))
    raise RuntimeError(f"constant {name} not found in the notebook source")


N_CAP = source_constant("N_CAP")
NU_START = source_constant("NU_START")
NU_MAX_LEAK = source_constant("NU_MAX_LEAK")
BEST_LR = source_constant("BEST_LR")

# cell 46 — mesh quadrature against the closed form, per channel
t46 = stdout(46, "Figure 4")
mesh_ratios = [float(x) for x in grab(r"per channel: \[([^\]]+)\]", t46, str).split()]
worst_name, worst_ratio = grab(r"worst channel: (\S+) at ([\d.]+)", t46, str)
mesh_events, mesh_n, mesh_events_err, mesh_nats = grab(
    r"on 19N's ([\d,]+) events at n = ([\d.]+), that error is about ([\d.]+) events of compensator, "
    r"or ([\d.]+) nats", t46, str)

# cell 58 — the resolution floor
t58 = stdout(58, "SEED_SPREAD")
seed_spread = grab(r"seed spread ([\d.]+) nats", t58)

# cell 59 — fitted runs and the cap flags
t59 = stdout(59, "Sections 3, 4 and 5")
cap_flags = {f"{b}/{a}": float(n) for b, a, n in re.findall(r"^\s+(\w+) / (\w+): n = ([\d.]+)", t59, re.M)}
if "pressing the stability bound" not in t59:
    raise RuntimeError("cell 59 no longer prints the cap warning")
cap_printed = grab(r"n cap = ([\d.]+)", t59)

# cell 57 — the epoch budgets of the two neural arms
t57 = stdout(57, "epoch budget")
budgets = {arm: int(ep) for arm, ep in re.findall(r"neural '(\w+)': budget\s+(\d+) epochs", t57)}
if set(budgets) != {"nohist", "bank"}:
    raise RuntimeError(f"cell 57 budgets not found: {budgets}")

# cell 71 — the arrow-of-time statistic and its calibration
t71 = stdout(71, "Figure 6")
n_null, n_sim = grab(r"on \d+ wings, (\d+) memoryless draws and (\d+) simulated", t71, int)
asym = {w: dict(statistic=float(a), forward=float(f), backward=float(b))
        for w, a, f, b in re.findall(r"^(\d+[NS])\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*$", t71, re.M)}
if len(asym) != 2:
    raise RuntimeError(f"cell 71 asymmetry table not parsed: {asym}")
fwd_n = {int(k): float(v) for k, v in re.findall(r"(\d+): ([\d.]+)", grab(r"forward coefficients per fold \(n\): \{([^}]*)\}", t71, str))}
bwd_n = {int(k): float(v) for k, v in re.findall(r"(\d+): ([\d.]+)", grab(r"backward coefficients per fold \(n\): \{([^}]*)\}", t71, str))}
null_mean, null_sd = grab(r"memoryless null \(non-circular\): mean (-?[\d.]+), sd ([\d.]+)", t71)
sim_nu, sim_mean = grab(r"simulated triggering at n = ([\d.]+) \(circular\): mean ([-+][\d.]+)", t71)
real_mean, real_outside = grab(r"the real wings: mean (-?[\d.]+), (\d+) of \d+ more than two", t71, str)

# cell 77 — the tie check
t77 = stdout(77, "16.4%")
ties = {w: float(p) for w, p in re.findall(r"'(\d+[NS])': '([\d.]+)%'", grab(r"per scored wing: (\{[^}]*\})", t77, str))}
tie_rows = re.findall(r"^\s+(\d+d/\d+deg)\s+([\d.]+)\s+([\d.]+)\s+(\S+)\s*$", t77, re.M)
if len(tie_rows) != 8:
    raise RuntimeError(f"cell 77 channel table not parsed ({len(tie_rows)} rows)")
CHANNEL_NAMES = [r[0] for r in tie_rows]
tie_total = grab(r"TOTAL n\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)%", t77)
tie_short_share = grab(r"'as recorded': '([\d.]+)%', 'ties jittered': '([\d.]+)%'", t77)
catalog_zero_gaps = grab(r"([\d.]+)% of this catalog's gaps are exactly zero", stdout(36, "rate-matched null"))

# cell 78 — the board as printed (cross-checked below against the board computed from the caches)
t78 = stdout(78, "Figure 8")
printed_board, base = {}, None
for line in t78.splitlines():
    tokens = line.split()
    if len(tokens) in (12, 13) and tokens[-1] in ("True", "False"):
        if len(tokens) == 13:
            base = tokens.pop(0)
        arm = tokens.pop(0)
        keys = ["held_nll", "delta", "se", "floor", "se_cycle", "better", "wings", "ks", "ks_p", "n_hat"]
        printed_board[(base, arm)] = dict(zip(keys, [float(t) for t in tokens[:10]]),
                                          nu_at_init=tokens[10] == "True")
if len(printed_board) != 5:
    raise RuntimeError(f"cell 78 board not parsed: {sorted(printed_board)}")
not_identified = re.findall(r"^(\w+)/(\w+): ν not identified", t78, re.M)
degenerate = grab(r"gap between the two arms: (-?[\d.]+) \+/- ([\d.]+) nats", t78)
four_way = {b: v for b, v in re.findall(r"^\s+(champion|film)\s+gain .*-> (.+)$", t78, re.M)}

# cell 81 — the history term's mass where the base is subcritical
t81 = stdout(81, "Figure 9")
mass_below = {b: dict(share_pct=float(s), lo_pct=float(lo), hi_pct=float(hi), plane_pct=float(p))
              for b, s, lo, hi, p in re.findall(
                  r"^(champion|film)\s+: ([\d.]+)% of the history term's mass lands where B < B_crit "
                  r"\(range ([\d.]+)% to ([\d.]+)% over \d+ wings\), on ([\d.]+)% of the plane", t81, re.M)}
if set(mass_below) != {"champion", "film"}:
    raise RuntimeError("cell 81 mass-below-critical lines not parsed")

# cell 85 — which arm wins on which metric
t85 = stdout(85, "Task 65")
arm_winners = {b: dict(best_nll=n, best_ks=k, metrics=m, outside_floor=o)
               for b, n, k, m, o in re.findall(
                   r"^(champion|film)\s+best held-out NLL: (\w+)\s+· best median KS: (\w+)\s+-> the metrics "
                   r"(\w+) · arms outside the floor: (\[.*\])$", t85, re.M)}
if set(arm_winners) != {"champion", "film"}:
    raise RuntimeError("cell 85 winners not parsed")

# cell 87 — the three readings, as the notebook states them
t87 = stdout(87, "Figure 11")
readings = dict(
    arrow=dict(zip(["statistic", "null_mean", "null_sd"],
                   grab(r"arrow of time: (-?[\d.]+) against a null at (-?[\d.]+) \+/- ([\d.]+)", t87))),
    arrow_verdict=grab(r"-> (no arrow|AN ARROW IS DETECTED)", t87, str),
    two_bases={b: dict(gain=float(g), se=float(s), floor=float(f), verdict=v)
               for b, g, s, f, v in re.findall(
                   r"^2 · (champion|film)\s+([-+][\d.]+) \+/- ([\d.]+) against a floor of ([\d.]+) -> (.+)$",
                   t87, re.M)},
    four_way_cell=grab(r"-> (cell \d+: [^\n]+)", t87, str),
    short_share_pct=grab(r"two shortest timescales: ([\d.]+)%", t87),
)

# cell 91 — the leak
t91 = stdout(91, "Figure 12")
leak = dict(
    strict=grab(r"strictly past\s+:\s+(-?[\d.]+)", t91),
    leaky=grab(r"leaky \(<=\)\s+:\s+(-?[\d.]+)", t91),
    leak=grab(r"the leak\s+:\s+([-+][\d.]+)", t91),
    week5=grab(r"against Week 5's ([-+][\d.]+)", t91),
    week4=grab(r"and Week 4's ([-+][\d.]+)", t91),
    n=grab(r"fitted n\s+:\s+([\d.]+) against a cap of ([\d.]+)", t91)[0],
    cap=grab(r"fitted n\s+:\s+([\d.]+) against a cap of ([\d.]+)", t91)[1],
    panel_c_turnover_n=grab(r"an interior optimum at n = ([\d.]+)", t91),
    times_week5=grab(r"it is (\d+)x Week 5's", t91, int),
    times_week4=grab(r"and (\d+)x Week 4's", t91, int),
)

# cell 96 — generation (Ogata) of held-out cycle 18 from the champion `bank` fit
t96 = stdout(96, "Figure 13")
hist_cols = grab(r"history:\n\s+(observed[^\n]+)", t96, str).split()
hist_vals = grab(r"history:\n[^\n]+\nhemicycle\s*\n(\d+[NS])\s+([^\n]+)", t96, str)
base_cols = grab(r"champion base:\n\s+(observed[^\n]+)", t96, str).split()
base_vals = grab(r"champion base:\n[^\n]+\nhemicycle\s*\n(\d+[NS])\s+([^\n]+)", t96, str)
plausibility = dict(
    wing=hist_vals[0],
    history=dict(zip(hist_cols, [float(x) for x in hist_vals[1].split()])),
    champion_base=dict(zip(base_cols, [float(x) for x in base_vals[1].split()])),
)

# ── the caches ────────────────────────────────────────────────────────────────────────────────────────────
parametric = load(WEEK6 / "parametric")
history = load(WEEK6 / "history")
digest = next(iter(history.values()))["fingerprint"]["digest"]
fingerprint = next(iter(history.values()))["fingerprint"]


def wing_table(result):
    return {r["hemicycle"]: r for r in result["rows"]}


runs = {}
for name, result in history.items():
    wings = wing_table(result)
    folds = {}
    cap = NU_MAX_LEAK if result["arm"] == "bankleak" else N_CAP
    for cycle, p in sorted(result["fold_params"].items()):
        nu = [float(x) for x in p["nu"]]
        top = max(range(len(nu)), key=lambda k: nu[k])
        folds[cycle] = dict(n=sum(nu), nu=nu, train=p["train"],
                            top_channel=CHANNEL_NAMES[top] if sum(nu) > 0 else None,
                            cap=cap, at_cap=bool(sum(nu) >= cap - 1e-6))
    runs[(result["base"], result["arm"])] = dict(
        name=name, base=result["base"], arm=result["arm"], question=result["question"],
        fitted_parameters=result["n_params"], seed=result["seed"], epochs=result["epochs"], lr=result["lr"],
        channels=[CHANNEL_NAMES[k] for k in result["channels"]], run_tag=result["run_tag"],
        seconds=float(result["seconds"]), in_sample=float(result["in_sample"]),
        n_hat=float(sum(result["nu"])), nu=[float(x) for x in result["nu"]], folds=folds,
        held_out_nll=mean([w[SCORE] for w in wings.values()]),
        wings={h: dict(events=w["n"], nll=w[SCORE], ks=w[KS], ks_p=w[KS_P], predicted=w[PRED],
                       from_history=w.get(HIST, 0.0), from_base=w[PRED] - w.get(HIST, 0.0))
               for h, w in wings.items()},
        same_fingerprint=result["fingerprint"]["digest"] == digest)

# the board, recomputed from the caches: each arm paired wing by wing against its OWN base's nohist row
board = []
for (base, arm), run in sorted(runs.items()):
    if arm == "bankleak":
        continue                                     # Section 6's leak is not a board row
    ref = runs[(base, "nohist")]
    wings = sorted(run["wings"])
    gains = [ref["wings"][h]["nll"] - run["wings"][h]["nll"] for h in wings]   # + = history helped
    row = dict(base=base, arm=arm, held_out_nll=run["held_out_nll"], fitted_parameters=run["fitted_parameters"],
               wings=len(wings), ks_median=median([run["wings"][h]["ks"] for h in wings]),
               ks_p_median=median([run["wings"][h]["ks_p"] for h in wings]), n_hat=run["n_hat"],
               epochs=run["epochs"], seed=run["seed"])
    if arm == "nohist":
        row.update(delta=0.0, se=None, floor=None, wings_better=None, nu_at_init=False)
    else:
        se = math.sqrt(sum((g - mean(gains)) ** 2 for g in gains) / (len(gains) - 1)) / math.sqrt(len(gains))
        k = len(run["channels"])
        n0 = k * NU_START / (1.0 + k * NU_START / N_CAP)
        row.update(delta=mean(gains), se=se, floor=max(se, seed_spread),
                   wings_better=sum(g > 0 for g in gains), per_wing_gain=dict(zip(wings, gains)),
                   n_start=n0,
                   nu_at_init=all(abs(f["n"] - n0) <= 0.05 * n0 for f in run["folds"].values()))
    # cross-check against the printed board (cell 78), at the printed precision
    printed = printed_board[(base, arm)]
    for mine, theirs in [("held_out_nll", "held_nll"), ("delta", "delta"), ("ks_median", "ks"),
                         ("ks_p_median", "ks_p"), ("n_hat", "n_hat"), ("se", "se"), ("floor", "floor")]:
        a, b = row[mine], printed[theirs]
        if a is None:
            if not math.isnan(b):
                raise RuntimeError(f"{base}/{arm} {mine}: cache gives none, notebook prints {b}")
        elif abs(a - b) > 6e-5:
            raise RuntimeError(f"{base}/{arm} {mine}: cache {a:.6f} vs notebook {b}")
    if row["nu_at_init"] != printed["nu_at_init"]:
        raise RuntimeError(f"{base}/{arm} nu_at_init disagrees with cell 78")
    board.append(row)

champion_bank, film_bank = runs[("champion", "bank")], runs[("film", "bank")]
leak_run = runs[("champion", "bankleak")]
if abs((leak["leaky"] - leak["strict"]) + leak["leak"]) > 2e-4 or abs(leak_run["held_out_nll"] - leak["leaky"]) > 1e-4:
    raise RuntimeError("cell 91 leak numbers disagree with the cache")
derived = dict(
    seed_spread_difference_of_two_arms=math.sqrt(2.0) * seed_spread,
    film_bank_n_start=next(r["n_start"] for r in board if (r["base"], r["arm"]) == ("film", "bank")),
    # full-batch training is one Adam step per epoch, and Adam moves each logit by at most ~lr per step
    film_bank_max_logit_move=film_bank["epochs"] * film_bank["lr"],
    film_bank_n_over_start=film_bank["n_hat"] / next(r["n_start"] for r in board
                                                     if (r["base"], r["arm"]) == ("film", "bank")),
    leak_over_week5=leak["leak"] / leak["week5"],
    leak_over_week4=leak["leak"] / leak["week4"],
    leak_top_channel={c: f["top_channel"] for c, f in leak_run["folds"].items()},
    champion_bank_top_channel={c: f["top_channel"] for c, f in champion_bank["folds"].items()},
    arrow_band=[null_mean - 2.0 * null_sd, null_mean + 2.0 * null_sd],
)

metrics = dict(
    profile=PROFILE,
    protocol_fingerprint=fingerprint,
    execution=dict(code_cells=len(code_cells), errors=errors, unexecuted_code_cells=unexecuted,
                   live_raise_not_implemented=live_raises, commented_raise_lines=commented_raises),
    constants=dict(N_CAP=N_CAP, NU_START=NU_START, NU_MAX_LEAK=NU_MAX_LEAK, BEST_LR=BEST_LR,
                   seed_spread=seed_spread, channels=CHANNEL_NAMES, neural_budgets=budgets),
    parametric={name: dict(fitted_parameters=r["n_params"], in_sample_nll=-float(r["in_sample"]),
                           held_out_nll=mean([w[SCORE] for w in r["rows"]]),
                           same_fingerprint=r["fingerprint"]["digest"] == digest)
                for name, r in parametric.items()},
    history_runs={f"{b}/{a}": run for (b, a), run in sorted(runs.items())},
    board=board,
    printed=dict(
        mesh_vs_exact_cell46=dict(ratios=mesh_ratios, worst_channel=worst_name, worst_ratio=float(worst_ratio),
                                  events=int(mesh_events.replace(",", "")), n=float(mesh_n),
                                  events_error=float(mesh_events_err), nats_per_hemicycle_year=float(mesh_nats)),
        cap_flags_cell59=dict(cap=cap_printed, pressing=cap_flags),
        arrow_of_time_cell71=dict(per_wing=asym, null_draws=n_null, simulated_wings=n_sim, null_mean=null_mean,
                                  null_sd=null_sd, simulated_n=sim_nu, simulated_mean=sim_mean,
                                  real_mean=float(real_mean), real_outside_2sd=int(real_outside),
                                  forward_n_per_fold=fwd_n, backward_n_per_fold=bwd_n),
        ties_cell77=dict(gaps_half_day_or_less_pct=ties, catalog_zero_gaps_pct=catalog_zero_gaps,
                         frozen_nohist_fold18_nu={r[0]: dict(as_recorded=float(r[1]), ties_jittered=float(r[2]))
                                                  for r in tie_rows},
                         total_n=dict(as_recorded=tie_total[0], ties_jittered=tie_total[1],
                                      survives_pct=tie_total[2]),
                         short_share_pct=dict(as_recorded=tie_short_share[0], ties_jittered=tie_short_share[1])),
        board_cell78=dict(not_identified=[f"{b}/{a}" for b, a in not_identified], four_way=four_way,
                          degenerate_gap=degenerate[0], degenerate_gap_se=degenerate[1]),
        mass_below_critical_cell81=mass_below,
        arm_winners_cell85=arm_winners,
        readings_cell87=readings,
        leak_cell91=leak,
        plausibility_cell96=plausibility,
    ),
    derived=derived,
)

text = json.dumps(clean(metrics), indent=2, sort_keys=True, ensure_ascii=False, allow_nan=False) + "\n"
(HERE / "metrics.json").write_text(text, encoding="utf-8")
print(f"metrics.json: {len(runs)} history runs, {len(parametric)} parametric · notebook errors {errors} · "
      f"unexecuted {unexecuted} · live raises {live_raises} · commented raises {commented_raises}")
