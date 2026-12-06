// Program facts, taken from the repository README.md and data/README.md.

export type WeekStatus = "full" | "stub" | "blank";

export interface WeekInfo {
  number: number;
  phase: "A" | "B";
  title: string;
  deliverable: string; // the README "Deliverable" column, verbatim
  topic: string; // the README "Key ideas" column, verbatim
  status: WeekStatus;
  homework?: string;
}

export const WEEKS: WeekInfo[] = [
  {
    number: 1,
    phase: "A",
    title: "The butterfly as a counting process",
    deliverable: "Is emergence consistent with a memoryless (Poisson) process, and at what timescales?",
    topic: "1.0 recap as runnable code · events vs counts · Fano factor F(Δ)",
    status: "full",
    homework: "Tasks 1–9",
  },
  {
    number: 2,
    phase: "A",
    title: "Fitting the emergence rate in 1D",
    deliverable: "A 1D rate fit per hemispheric cycle that recovers known parameters on simulated data",
    topic: "Point-process likelihood · the integral term · thinning simulation · time-rescaling and QQ plots",
    status: "full",
    homework: "Tasks 10–19",
  },
  {
    number: 3,
    phase: "A",
    title: "From rate to magnetic field, and from 1D to 2D",
    deliverable: "A 2D latent-belt model fitted to the butterfly diagram",
    topic: "Latent belt B · buoyancy threshold · the gauge argument · extending to latitude",
    status: "full",
    homework: "Tasks 20–31",
  },
  {
    number: 4,
    phase: "A",
    title: "Scoreboard 1",
    deliverable: "Best classical model on held-out cycles",
    topic: "Experimentation and competition",
    status: "full",
    homework: "Tasks 32–43",
  },
  {
    number: 5,
    phase: "B",
    title: "Neural fields",
    deliverable: "Neural model compared against the Week 4 champion",
    topic: "Replace the parametric belt with a neural field — same likelihood, more flexible model · conditioning on amplitude and the opposite hemisphere",
    status: "full",
    homework: "Tasks 44–55",
  },
  {
    number: 6,
    phase: "B",
    title: "Does emergence have memory?",
    deliverable: "Ablation: does knowing recent emergences improve held-out likelihood?",
    topic: "History features · shared cause vs direct triggering",
    status: "full",
    homework: "Tasks 56–67",
  },
  {
    number: 7,
    phase: "B",
    title: "Where on the Sun? Longitude as a mark",
    deliverable: "A held-out mark likelihood for longitude, scored against the viewing window",
    topic: "Marked point process · the viewing window as a selection function · nests, active longitudes and re-catalogued returns",
    status: "full",
    homework: "Tasks 68–87",
  },
  {
    number: 8,
    phase: "B",
    title: "Scoreboard 2",
    deliverable: "Best model overall, revealed on withheld cycles",
    topic: "Experimentation and competition",
    status: "full",
  },
];

export const QUESTIONS = [
  {
    n: 1,
    text: "Is sunspot emergence memoryless?",
    detail: "Is it consistent with a Poisson process, and at what timescales?",
  },
  {
    n: 2,
    text: "Can a physical picture explain the butterfly?",
    detail:
      "A hidden magnetic belt drifts toward the equator. Groups emerge where its strength is more than a buoyancy threshold.",
  },
  {
    n: 3,
    text: "When emergences cluster, why?",
    detail: "Is there a shared cause, or does one emergence trigger the next?",
  },
];

export const LINKS = {
  course: "https://github.com/SwRI-IDEA-Lab/butterflai2",
  legacy: "https://github.com/SwRI-IDEA-Lab/butterflai",
  fork: "https://github.com/catou88/butterflai2",
  forkWeek1: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_01",
  forkWeek2: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_02",
  forkWeek3: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_03",
  forkWeek4: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_04",
  forkWeek5: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_05",
  forkWeek6: "https://github.com/catou88/butterflai2/tree/main/submissions/weeks/week_06",
  profile: "https://github.com/catou88",
};
