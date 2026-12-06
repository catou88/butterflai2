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
    6: ("06_memory.ipynb", {
        37: "fig1_data_bases.png",
        39: "fig2_mechanisms.png",
        42: "fig3_history_field.png",
        46: "fig4_compensator.png",
        64: "fig5_pair_counts.png",
        71: "fig6_arrow.png",
        74: "fig7_four_readings.png",
        78: "fig8_two_bases.png",
        81: "fig9_residuals.png",
        86: "fig10_board.png",
        87: "fig11_readings.png",
        91: "fig12_leak.png",
        96: "fig13_generated.png",
        98: "fig14_longitude.png",
    }),
    7: ("07_longitude.ipynb", {
        54: "fig1_strobe.png",
        62: "fig2_rotation.png",
        65: "fig3_aperture.png",
        73: "fig4_colocation_null.png",
        76: "fig5_residual.png",
        87: "fig6_gauge.png",
        91: "fig7_active_longitude.png",
        96: "fig8_variants.png",
        99: "fig9_mark_map.png",
        104: "fig10_bracket.png",
        109: "fig11_leaks.png",
        113: "fig12_generated.png",
        115: "fig13_week.png",
        123: "fig14_lag_profile.png",
        129: "fig15_arrow.png",
        132: "fig16_pooling.png",
        142: "fig17_mechanism.png",
    }),
}

# Weeks whose submission has no metrics.json: the page quotes REPORT.md and the notebook outputs only.
NO_METRICS = {7}

# Week 5: the notebook cell that prints each wing's area-record amplitude (Task 50). metrics.json
# does not store these, and the site draws them, so they are read from that cell's printed table.
WEEK5_AMPLITUDE_CELL = 56

# Week 3's metrics.json is 1.4 MB. These keys hold per-event data and optimizer audits; the site
# ships the rest verbatim, and writes the parts it draws from to folds.json and events.json.
WEEK3_HEAVY = ("heldout_events_on_constant_fold_clock", "fold_details", "all_pooled_audits")


def butterfly_points(expected_events: int) -> dict:
    """Rebuild the Week 1 emergence table (Tasks 3-4 of the notebook) for the hero diagram.

    One event per group at its first observation; cycles 12-23; lifetime peak area > 30 MSH.
    Latitude is rounded to 0.1 degree and time to 1e-4 year (under an hour), so same-day ties stay real.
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
        "t": [round(float(v), 4) for v in sel["t"]],
        "lat": [round(float(v), 1) for v in sel["latitude"]],
        "cycle": [int(v) for v in sel["cycle"]],
    }


def copy_week(week: int, drop: tuple = ()) -> dict:
    notebook_name, figures = WEEKS[week]
    src = REPO / "submissions" / "weeks" / f"week_{week:02d}"
    out = SITE / "public" / "data" / f"week{week:02d}"
    out.mkdir(parents=True, exist_ok=True)
    if week in NO_METRICS:
        pass
    elif drop:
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
    if week in NO_METRICS:
        print(f"week {week}: no metrics.json (by design); wrote {len(figures)} figures to {out}")
        return {}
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


# The About page's Sun replays the catalog day by day, 1878 to 2008 (the butterfly strip's years): every
# recorded group at its measured latitude, longitude and area. One file per year, loaded as the reader
# moves through time. Illustration only: the program's models do not use longitude (it is deferred).
SUN_FIRST_YEAR, SUN_LAST_YEAR = 1878, 2008
SUN_START = "1957-10-05"             # where the replay begins: the busiest four weeks of cycle 19
SUN_EDGE_DAYS = 2                    # each year's file overlaps its neighbours, so motion is continuous
CARRINGTON_EPOCH_JD = 2398167.4      # start of Carrington rotation 1 (1853 Nov 9)
CARRINGTON_SYNODIC_DAYS = 27.2753    # mean synodic rotation period


def sun_years() -> dict:
    """Daily group positions for the hero Sun, as central-meridian distance (CMD) and latitude.

    Days count from 1 Jan of SUN_FIRST_YEAR, UTC. CMD = Carrington longitude minus the Carrington longitude
    of the central meridian; the mean-period formula ignores Earth's orbital eccentricity, which shifts
    CMD by about a degree at most. Writes public/data/week01/sun/YYYY.json and returns the index.
    """
    import numpy as np
    import pandas as pd

    daily = pd.read_csv(REPO / "data" / "composite_sunspot_groups_daily_measurements_10_23.csv")
    obs = daily[daily["uniqueID"].notna()].copy()
    stamp = pd.to_datetime(dict(
        year=obs["year"], month=obs["month"], day=obs["day"],
        hour=obs["hour"].fillna(12).astype(int),
        minute=obs["minute"].fillna(0).astype(int),
        second=obs["second"].fillna(0).astype(int).clip(upper=59),
    ))
    epoch = pd.Timestamp(f"{SUN_FIRST_YEAR}-01-01")
    obs["d"] = (stamp - epoch) / pd.Timedelta(days=1)
    jd = epoch.to_julian_date() + obs["d"]
    center = (360.0 - ((jd - CARRINGTON_EPOCH_JD) / CARRINGTON_SYNODIC_DAYS % 1.0) * 360.0) % 360.0
    obs["cmd"] = (obs["longitude"] - center + 180.0) % 360.0 - 180.0

    # Sanity check on the longitude convention: nearly every catalog row must sit on the visible hemisphere.
    visible = float((obs["cmd"].abs() <= 90.0).mean())
    if visible < 0.99:
        raise SystemExit(f"only {visible:.1%} of catalog rows have |CMD| <= 90°; longitude convention changed?")

    # Some groups are measured twice on one day (two surveys); average them into one daily position.
    obs["day"] = np.floor(obs["d"]).astype(int)
    pos = (obs.groupby(["uniqueID", "day"], sort=False)
              .agg(d=("d", "mean"), lat=("latitude", "mean"), cmd=("cmd", "mean"), area=("correctedArea", "mean"))
              .reset_index()
              .sort_values(["uniqueID", "d"]))
    pos["row"] = [[round(float(d), 2), round(float(la), 1), round(float(c), 1), round(float(a))]
                  for d, la, c, a in zip(pos["d"], pos["lat"], pos["cmd"], pos["area"])]
    tracks = pos.groupby("uniqueID", sort=False).agg(first=("d", "min"), last=("d", "max"), rows=("row", list))

    end = (pd.Timestamp(f"{SUN_LAST_YEAR + 1}-01-01") - epoch).days
    out = SITE / "public" / "data" / "week01" / "sun"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    total = 0
    for year in range(SUN_FIRST_YEAR, SUN_LAST_YEAR + 1):
        lo = (pd.Timestamp(f"{year}-01-01") - epoch).days - SUN_EDGE_DAYS
        hi = (pd.Timestamp(f"{year + 1}-01-01") - epoch).days + SUN_EDGE_DAYS
        sel = tracks[(tracks["last"] >= lo) & (tracks["first"] < hi)]
        groups = [[gid, rows] for gid, rows in zip(sel.index, sel["rows"])]
        (out / f"{year}.json").write_text(json.dumps(groups, separators=(",", ":")))
        total += len(groups)
    print(f"sun: {SUN_FIRST_YEAR}-{SUN_LAST_YEAR}, {total:,} group-years in "
          f"{SUN_LAST_YEAR - SUN_FIRST_YEAR + 1} files; {visible:.2%} of catalog rows within 90° of the central meridian")
    return {"epoch": f"{SUN_FIRST_YEAR}-01-01", "first_year": SUN_FIRST_YEAR, "last_year": SUN_LAST_YEAR,
            "days": end, "start_day": (pd.Timestamp(SUN_START) - epoch).days}


def _cmd(df):
    """Distance from the central meridian, degrees, from Carrington longitude and observation time."""
    import pandas as pd
    stamp = pd.to_datetime(dict(year=df["year"], month=df["month"], day=df["day"],
                                hour=df["hour"].fillna(12).astype(int), minute=df["minute"].fillna(0).astype(int)))
    jd = stamp.map(pd.Timestamp.to_julian_date)
    center = (360.0 - ((jd - CARRINGTON_EPOCH_JD) / CARRINGTON_SYNODIC_DAYS % 1.0) * 360.0) % 360.0
    return (df["longitude"] - center + 180.0) % 360.0 - 180.0


SNAPSHOT_DAY = (1957, 10, 5)  # the About page's Sun starts here too
SNAPSHOT_GROUP = "GPR_18252"  # first seen near that day; a large northern group of cycle 19


def dataset_snapshot() -> dict:
    """Raw catalog rows for the Week 1 'The data' section, copied as they appear in the CSV."""
    import pandas as pd

    path = REPO / "data" / "composite_sunspot_groups_daily_measurements_10_23.csv"
    daily = pd.read_csv(path)
    cols = list(daily.columns)

    def rows(df):
        return [[None if pd.isna(v) else (v.item() if hasattr(v, "item") else v) for v in r] for r in df[cols].itertuples(index=False)]

    y, m, d = SNAPSHOT_DAY
    day = daily[(daily.year == y) & (daily.month == m) & (daily.day == d) & daily.uniqueID.notna()]
    day = pd.concat([day.head(7), day[day.uniqueID == SNAPSHOT_GROUP]]).drop_duplicates()
    track = daily[daily.uniqueID == SNAPSHOT_GROUP]
    obs = daily[daily.uniqueID.notna()]
    prefixes = obs.assign(prefix=obs.uniqueID.str.split("_").str[0]).groupby("prefix")["survey"].agg(lambda v: sorted(set(int(x) for x in v)))
    return {
        "source": path.name,
        "columns": cols,
        "rows_total": int(len(daily)),
        "groups_total": int(obs.uniqueID.nunique()),
        "rows_with_group": int(len(obs)),
        # First and last year of the groups assigned to each cycle (cycles overlap at their edges).
        "cycle_years": {str(int(c)): [int(v.min()), int(v.max())] for c, v in obs.dropna(subset=["CYCLE"]).groupby("CYCLE")["year"]},
        "day": list(SNAPSHOT_DAY),
        "day_rows": rows(day),
        "day_count": int(((daily.year == y) & (daily.month == m) & (daily.day == d) & daily.uniqueID.notna()).sum()),
        "group": SNAPSHOT_GROUP,
        "track": rows(track),
        # Central-meridian distance of each track row (degrees; negative = east half), as on the About page's Sun.
        "track_cmd": [round(float(c), 1) for c in _cmd(track)],
        "prefix_codes": {k: v for k, v in prefixes.items()},
    }


def main() -> None:
    week1 = copy_week(1)
    points = butterfly_points(week1["events"])
    (SITE / "public" / "data" / "week01" / "butterfly.json").write_text(json.dumps(points, separators=(",", ":")))
    (SITE / "public" / "data" / "week01" / "snapshot.json").write_text(json.dumps(dataset_snapshot(), separators=(",", ":")))
    (SITE / "public" / "data" / "week01" / "sun.json").write_text(json.dumps(sun_years(), separators=(",", ":")))
    copy_week(2)
    copy_week(3, drop=WEEK3_HEAVY)
    week3_extras()
    copy_week(4)
    copy_week(5)
    week5_extras()
    copy_week(6)
    copy_week(7)


if __name__ == "__main__":
    main()
