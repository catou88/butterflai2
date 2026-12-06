// Glossary words added by the Week 4 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.

export const GLOSSARY_W4 = {
  leaderboard: {
    term: "Leaderboard",
    def: "A table of models. All models are scored in the same way on the same held-out data. The table puts them in order of that score.",
  },
  candidate: {
    term: "Candidate",
    def: "A variant that changes more than one knob. Its score tells you which model is best. It does not tell you which knob caused the gain.",
  },
  variantSpec: {
    term: "Spec",
    def: "One value for each stage of the model, for example shape = gamma and width = constant. The name of a variant comes from its spec.",
  },
  timeProfile: {
    term: "Time profile g(s)",
    def: "The shape of the rise and the decay of one wing in time. Each family is scaled so that its peak is exactly 1.",
  },
  twoSided: {
    term: "Two-sided profile",
    def: "A time profile with one width before the peak and a different width after the peak. Thus, a wing can rise fast and decay slowly.",
  },
  beltProfile: {
    term: "Belt profile",
    def: "The shape of the belt across latitude, at one time. The Week 3 belt is Gaussian. The peak is 1 on the drift track.",
  },
  studentT: {
    term: "Student-t belt",
    def: "A belt profile with heavier tails than a Gaussian. The parameter ν sets the tails. A small ν gives heavy tails. A very large ν gives the Gaussian.",
  },
  widthRule: {
    term: "Width rule",
    def: "The rule that gives the width w of the belt, in degrees. It can be constant, or it can change with amplitude, with latitude, or with both.",
  },
  marginalIntensity: {
    term: "Marginal intensity λ(s)",
    def: "The intensity surface added up over all latitudes. It is a rate in time only, in events per year. The KS statistic uses it.",
  },
  overfitting: {
    term: "Overfitting",
    def: "A model fits its own data better, but it predicts new data worse. The extra parameters describe this sample, not the process.",
  },
  generalization: {
    term: "Generalization",
    def: "How well a model predicts a unit that took no part in the fit. Here, the unit is a held-out cycle.",
  },
  metricGaming: {
    term: "Metric gaming",
    def: "A change that improves a reported score but improves no prediction. Usually it changes what the score is about, not the model.",
  },
  pairedSe: {
    term: "Paired standard error",
    def: "The standard deviation of the 18 paired differences, divided by √18. It shows how much the mean gain can change by chance.",
  },
  halfNat: {
    term: "Half-nat rule",
    def: "One parameter fitted on the scored data improves the log-likelihood by about half a nat. This is the penalty per parameter in AIC.",
  },
  foldWarmStart: {
    term: "Fold warm start",
    def: "Each fold starts its optimizer from the in-sample fit over all 18 wings. Then it runs 2 sweeps on the training wings only.",
  },
  hemiAsymmetry: {
    term: "Hemispheric asymmetry",
    def: "A difference between the north half and the south half of a cycle. It can be a difference in size, in timing or in shape.",
  },
  sweep: {
    term: "Sweep",
    def: "One pass of the pooled fit. It fits the shared parameters, then the parameters of each wing, then the scale c.",
  },
} as const;
