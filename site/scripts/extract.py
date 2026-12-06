"""Copy each week's submitted results into site/public/data/weekNN/ for the website.

Reads (never writes) submissions/weeks/week_NN/. Run from anywhere:
    python site/scripts/extract.py
"""
import base64
import json
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
REPO = SITE.parent

# Per week: submitted notebook, and notebook cell index -> figure file name (in figure order).
WEEKS = {
    1: ("01_counting_process.ipynb", {
        9: "fig1_butterfly.png",
        15: "fig2_legacy_model.png",
        26: "fig3_metrics_by_window.png",
        43: "fig4_staircases.png",
        48: "fig5_gaps.png",
        59: "fig6_poisson_check.png",
        67: "fig7_fano_vs_nulls.png",
    }),
    2: ("02_rate_1d.ipynb", {
        13: "fig1_counts_by_wing.png",
        21: "fig2_integral_term.png",
        31: "fig3_shape_convergence.png",
        38: "fig4_fits.png",
        49: "fig5_thinning_recovery.png",
        56: "fig6_failures.png",
        69: "fig7_qq_ks.png",
        83: "fig8_identifiability.png",
    }),
    3: ("03_latent_belt.ipynb", {
        21: "fig1_aligned_butterfly.png",
        29: "fig2_field_emission.png",
        46: "fig2b_mesh_refinement.png",
        59: "fig3_intensity_surface.png",
        67: "fig4_real_vs_simulated.png",
        82: "fig5_heldout.png",
        94: "fig6_width_scaling.png",
    }),
    4: ("04_scoreboard1.ipynb", {
        10: "fig1_data.png",
        22: "fig2_pooling_question.png",
        38: "fig3_knob_catalog.png",
        39: "fig4_surface.png",
        52: "fig5_cost.png",
        58: "fig6_board.png",
        64: "fig7_sum_of_knobs.png",
        70: "fig8_protocol.png",
        77: "fig9_cycle19.png",
        78: "fig10_cycle19_difference.png",
    }),
    5: ("05_neural_fields.ipynb", {
        25: "fig1_data_champion.png",
        33: "fig2_torch_likelihood.png",
        38: "fig3_warm_start.png",
        47: "fig4_unconditional.png",
        51: "fig5_stopping.png",
        59: "fig6_conditioning.png",
        60: "fig7_conditional_field.png",
        69: "fig8_board.png",
        73: "fig9_cycle18.png",
        77: "fig10_fields.png",
        81: "fig11_seeds.png",
    }),
}

# Week 5: the notebook cell that prints each wing's area-record amplitude (Task 50). metrics.json
# does not store these, and the site draws them, so they are read from that cell's printed table.
WEEK5_AMPLITUDE_CELL = 56

# Week 3's metrics.json is 1.4 MB. These keys hold per-event data and optimizer audits; the site
# ships the rest verbatim, and writes the parts it draws from to folds.json and events.json.
WEEK3_HEAVY = ("heldout_events_on_constant_fold_clock", "fold_details", "all_pooled_audits")


def butterfly_points(expected_events: int) -> dict:
    """Rebuild the Week 1 emergence table (Tasks 3-4 of the notebook) for the hero diagram.

    One event per group at its first observation; cycles 12-23; lifetime peak area > 30 MSH.
    Latitude is rounded to 0.1 degree and time to 0.01 year to keep the file small.
    """
    import numpy as np
    import pandas as pd

    daily = pd.read_csv(REPO / "data" / "composite_sunspot_groups_daily_measurements_10_23.csv")
    stamp = pd.to_datetime(dict(
        year=daily["year"], month=daily["month"], day=daily["day"],
        hour=daily["hour"].fillna(12).astype(int),
        minute=daily["minute"].fillna(0).astype(int),
        second=daily["second"].fillna(0).astype(int),
    ))
    day_of_year = (stamp.dt.dayofyear - 1 + stamp.dt.hour / 24.0
                   + stamp.dt.minute / 1440.0 + stamp.dt.second / 86400.0)
    daily["t"] = stamp.dt.year + day_of_year / np.where(stamp.dt.is_leap_year, 366.0, 365.0)
    obs = daily[daily["uniqueID"].notna()]

    ordered = obs.sort_values("t", kind="stable")
    first = ordered.drop_duplicates("uniqueID", keep="first").set_index("uniqueID").copy()
    grouped = ordered.groupby("uniqueID", sort=False)
    first["peak_area"] = grouped["correctedArea"].max()
    first["cycle"] = grouped["CYCLE"].first()
    first = first.dropna(subset=["cycle", "latitude"])
    first["cycle"] = first["cycle"].astype(int)
    sel = first[first["cycle"].between(12, 23) & (first["peak_area"] > 30.0)]

    if len(sel) != expected_events:
        raise SystemExit(f"event table has {len(sel)} rows; metrics.json says {expected_events}")
    sel = sel.sort_values("t")

    # This rebuild duplicates notebook Tasks 3-4. When the notebook's own table is cached,
    # require the same events (times and latitudes) so the two copies cannot drift apart.
    cache = REPO / "data" / "derived" / "emergences.csv"
    if cache.exists():
        nb = pd.read_csv(cache)
        same = (len(nb) == len(sel)
                and np.allclose(np.sort(nb["t"]), np.sort(sel["t"]), atol=1e-9)
                and np.allclose(np.sort(nb["latitude"]), np.sort(sel["latitude"]), atol=1e-9))
        if not same:
            raise SystemExit(f"rebuilt event table differs from the notebook's {cache.name}; "
                             "rerun the Week 1 notebook (its cache may be stale) or fix this script")
        print(f"matches notebook cache {cache.name}")
    else:
        print(f"note: {cache} absent; checked event count only")
    return {
        "source": "First observation per group, cycles 12-23, peak area > 30 MSH (Week 1, Tasks 3-4).",
        "n": int(len(sel)),
        "t": [round(float(v), 2) for v in sel["t"]],
        "lat": [round(float(v), 1) for v in sel["latitude"]],
        "cycle": [int(v) for v in sel["cycle"]],
    }


def copy_week(week: int, drop: tuple = ()) -> dict:
    notebook_name, figures = WEEKS[week]
    src = REPO / "submissions" / "weeks" / f"week_{week:02d}"
    out = SITE / "public" / "data" / f"week{week:02d}"
    out.mkdir(parents=True, exist_ok=True)
    if drop:
        metrics = json.loads((src / "metrics.json").read_text())
        kept = {k: v for k, v in metrics.items() if k not in drop}
        (out / "metrics.json").write_text(json.dumps(kept, separators=(",", ":")))
    else:
        shutil.copyfile(src / "metrics.json", out / "metrics.json")

    notebook = json.loads((src / notebook_name).read_text())
    for index, name in figures.items():
        pngs = [o["data"]["image/png"] for o in notebook["cells"][index].get("outputs", [])
                if "image/png" in o.get("data", {})]
        if len(pngs) != 1:
            raise SystemExit(f"week {week} cell {index}: expected 1 figure, found {len(pngs)}")
        (out / name).write_bytes(base64.b64decode(pngs[0]))
    print(f"week {week}: wrote metrics.json and {len(figures)} figures to {out}")
    return json.loads((src / "metrics.json").read_text())


def week3_extras() -> None:
    """The held-out belt models (27 folds: 3 width rules x 9 cycles) and the held-out events.

    folds.json keeps, per fold, only the fitted shared parameters, the amplitude reference and the
    per-wing rows (held-out scores and counts). events.json keeps each wing's held-out events on its
    fold clock, as [|latitude| (deg), s (yr)]; s is rounded to 1e-4 yr (under an hour) for size.
    """
    src = REPO / "submissions" / "weeks" / "week_03" / "metrics.json"
    out = SITE / "public" / "data" / "week03"
    metrics = json.loads(src.read_text())
    folds = {key: {"shared": f["fit"]["shared"], "reference": f["reference"], "rows": f["rows"]}
             for key, f in metrics["fold_details"].items()}
    events = {h: [lat, [round(v, 4) for v in s]]
              for h, (lat, s) in metrics["heldout_events_on_constant_fold_clock"].items()}
    (out / "folds.json").write_text(json.dumps(folds, separators=(",", ":")))
    (out / "events.json").write_text(json.dumps(events, separators=(",", ":")))
    print(f"week 3: wrote folds.json ({len(folds)} folds) and events.json ({len(events)} wings)")


def week5_amplitudes(notebook: dict) -> dict:
    """Parse the Task 50 table, e.g. "13N  0.097     716  -1.106  1.0", into {wing: [A, events]}."""
    import re

    cell = notebook["cells"][WEEK5_AMPLITUDE_CELL]
    text = "".join("".join(o.get("text", [])) for o in cell.get("outputs", []))
    rows = re.findall(r"^(\d+[NS])\s+([\d.]+)\s+(\d+)\s+-?[\d.]+\s+-?[\d.]+$", text, re.M)
    if len(rows) != 4:
        raise SystemExit(f"week 5 cell {WEEK5_AMPLITUDE_CELL}: expected 4 amplitude rows, parsed {len(rows)}")
    return {wing: [float(a), int(n)] for wing, a, n in rows}


def week5_extras() -> None:
    src = REPO / "submissions" / "weeks" / "week_05" / "05_neural_fields.ipynb"
    out = SITE / "public" / "data" / "week05"
    amps = week5_amplitudes(json.loads(src.read_text()))
    (out / "amplitudes.json").write_text(json.dumps(amps, separators=(",", ":")))
    print(f"week 5: wrote amplitudes.json ({', '.join(amps)})")


def main() -> None:
    week1 = copy_week(1)
    points = butterfly_points(week1["events"])
    (SITE / "public" / "data" / "week01" / "butterfly.json").write_text(json.dumps(points, separators=(",", ":")))
    copy_week(2)
    copy_week(3, drop=WEEK3_HEAVY)
    week3_extras()
    copy_week(4)
    copy_week(5)
    week5_extras()


if __name__ == "__main__":
    main()
