import { GLOSSARY_W2 } from "./glossaryWeek2";
import { GLOSSARY_W3 } from "./glossaryWeek3";
import { GLOSSARY_W4 } from "./glossaryWeek4";
import { GLOSSARY_W5 } from "./glossaryWeek5";
import { GLOSSARY_W6 } from "./glossaryWeek6";
import { GLOSSARY_W7 } from "./glossaryWeek7";
import { GLOSSARY_W8 } from "./glossaryWeek8";

// Short, plain definitions. One idea per sentence.

const BASE = {
  sunspot: {
    term: "Sunspot group",
    def: "A set of dark, cooler areas on the Sun's surface. Strong magnetic fields cause them. The catalog gives each group one ID.",
  },
  emergence: {
    term: "Emergence",
    def: "The moment a new sunspot group comes up through the surface. Nobody records this moment. We use the first observation as an estimate.",
  },
  catalogPositions: {
    term: "Catalog positions",
    def: "Each group is drawn where the sunspot catalog measured it on that day: its latitude, its place on the disk and its area. Between daily measurements, groups move smoothly. The spots inside a group are drawn for illustration only. The disk shows every recorded group, including small ones that the butterfly diagram leaves out.",
  },
  butterfly: {
    term: "Butterfly diagram",
    def: "A plot of sunspot latitude against time. Each cycle starts near ±30° and moves toward the equator. The shape looks like butterfly wings.",
  },
  hemicycle: {
    term: "Hemispheric cycle (hemicycle)",
    def: "The north half or the south half of one solar cycle. Each half is one unit. Cycles 12–23 give 24 units.",
  },
  s: {
    term: "Alignment coordinate s",
    def: "Time in years since a wing's mean latitude crossed 15°. It is a shift only. It never stretches time.",
  },
  pointProcess: {
    term: "Point process",
    def: "A random set of event times. The data is a list of times, not a vector of values.",
  },
  countingProcess: {
    term: "Counting process N(s)",
    def: "The number of events up to time s. It is a staircase. It goes up by one at each event.",
  },
  gap: {
    term: "Inter-arrival time (gap)",
    def: "The time between two events that follow each other in the same wing.",
  },
  poisson: {
    term: "Poisson process",
    def: "A point process with no memory. Counts in separate windows are independent. For a constant rate, count variance equals count mean.",
  },
  fano: {
    term: "Fano factor F(Δ)",
    def: "Variance of the counts divided by the mean of the counts, in windows of width Δ. A constant-rate Poisson process gives about 1.",
  },
  overdispersion: {
    term: "Overdispersion",
    def: "Counts that vary more than Poisson counts (F > 1). Clustering, a changing rate, or observation effects can cause it.",
  },
  nullModel: {
    term: "Null model",
    def: "An artificial process that copies the data's slow rate but has no clustering. We compare the data with it.",
  },
  nll: {
    term: "Negative log-likelihood (NLL)",
    def: "A score for a probability model. Lower is better. An event the model calls impossible makes the score infinite.",
  },
  emd: {
    term: "Earth Mover's Distance (EMD)",
    def: "The smallest work to change one distribution into another. Here the unit is degrees of latitude.",
  },
  nats: {
    term: "Nats",
    def: "The unit of a log-likelihood that uses the natural logarithm. A lower NLL in nats means that the model gives the data more probability.",
  },
  hemicycleYear: {
    term: "Hemicycle-year",
    def: "One year of one wing: one hemisphere of one cycle. A count per hemicycle-year lets you compare wings that have different lengths.",
  },
  decimalYear: {
    term: "Decimal year",
    def: "The year plus the part of the year that has passed. For example, the start of July is close to the year plus one half.",
  },
  msh: {
    term: "MSH",
    def: "Millionths of a solar hemisphere. The unit of sunspot area.",
  },
  amplitude: {
    term: "Amplitude A",
    def: "One number for the strength of one wing. It is the peak of the smoothed total sunspot area, divided by A_REF. A strong wing has a large A.",
  },
  aRef: {
    term: "A_REF",
    def: "A reference area of 1000 MSH. ButterflAI 1.0 fitted its rules on area divided by this value. Thus, A must use the same scale. A then has no unit.",
  },
  hardGate: {
    term: "Hard gate",
    def: "A rule in the 1.0 model. While the mean latitude μ(s) is above the cap μ₀(A), the model gives a probability of zero. Thus, the model says that no group can appear there.",
  },
  cap: {
    term: "Cap latitude μ₀(A)",
    def: "The latitude at which the gate of the 1.0 model opens. A stronger wing has a higher cap. Before the mean latitude falls below the cap, the gate is closed.",
  },
  normal: {
    term: "Normal distribution",
    def: "A bell-shaped distribution. The mean gives its centre. The standard deviation σ gives its width.",
  },
  density: {
    term: "Probability density",
    def: "A function that shows how probable each value is. A high density at a latitude means that the model expects many groups there.",
  },
  cdf: {
    term: "Cumulative distribution",
    def: "For each value x, the fraction of the data that is less than or equal to x. It increases from 0 to 1.",
  },
  leakage: {
    term: "Leakage",
    def: "Information from the test data that gets into the fit. It makes a score look better than it is.",
  },
  replication: {
    term: "Unit of replication",
    def: "The independent unit of the analysis. Here, one wing is one unit. Validation counts wings, not rows.",
  },
  monteCarlo: {
    term: "Monte Carlo variation",
    def: "The change in a result when we repeat a random simulation with a different seed. It is not an uncertainty about the Sun.",
  },
  estimator: {
    term: "Estimator",
    def: "A rule that calculates a value from data. Here, the rule calculates the Fano factor from the counts in the windows.",
  },
  variance: {
    term: "Variance",
    def: "The mean of the squared differences from the mean. It shows how much the values vary.",
  },
  smoothing: {
    term: "Smoothing",
    def: "Replace each value with the mean of the values in a window around it. This removes fast changes and keeps slow changes.",
  },
  firstObs: {
    term: "First observation",
    def: "The first day that an observer recorded a group. It is later than the true emergence, by up to several days.",
  },
  intensity: {
    term: "Rate (intensity) λ(s)",
    def: "The expected number of events per year at time s. A high rate means many new groups. The rate can change with time.",
  },
  loglik: {
    term: "Point-process log-likelihood",
    def: "Add log λ at each event. Subtract the integral of λ over the observed window. The first term rewards rate where events are. The second term charges for rate everywhere.",
  },
  gamma: {
    term: "Gamma-shaped rate",
    def: "λ(s) = a·(s − s₀)^(k−1)·e^(−(s − s₀)/θ) after the onset s₀. It rises, has one peak, then decays slowly. Peak: s₀ + (k−1)θ. Width: √k·θ.",
  },
  mle: {
    term: "Maximum-likelihood fit",
    def: "The parameter values that give the highest likelihood (the lowest NLL) for the observed events.",
  },
  thinning: {
    term: "Thinning",
    def: "A way to simulate a changing rate. Make candidate events at a constant high rate. Keep each one with probability λ(s) ÷ that rate.",
  },
  rescaling: {
    term: "Time-rescaling",
    def: "Replace each event time with the expected count up to that time. If the model is correct, the new gaps follow Exp(1).",
  },
  qq: {
    term: "QQ plot",
    def: "Sorted data against the matching quantiles of a reference distribution. Points on the diagonal mean a good match.",
  },
  ks: {
    term: "KS distance",
    def: "The largest vertical difference between two cumulative distributions. 0 means they are the same.",
  },
  jitter: {
    term: "Day jitter",
    def: "The catalog gives times to the day. Jitter moves each time to a random point inside its day, so no two events share a time.",
  },
  identifiability: {
    term: "Identifiability",
    def: "Whether the data can fix a parameter. If two parameters can change together with almost no change in the likelihood, the data cannot separate them.",
  },
  profile: {
    term: "Profile likelihood",
    def: "Hold one parameter at a fixed value. Fit all the others. Repeat for many values. A flat profile means the data does not fix that parameter.",
  },
  withheld: {
    term: "Withheld cycles",
    def: "Cycles 16, 20 and 22. They stay sealed: no fit or score uses them before the final scoreboard. All fits so far use the other 18 wings.",
  },
  inSample: {
    term: "In-sample score",
    def: "A score on the same data the model was fitted to. It measures fit, not prediction.",
  },
  latentBelt: {
    term: "Latent belt B(|λ|, s)",
    def: "A band of magnetic field below the surface. The model infers it, but nobody measures it. Its centre drifts toward the equator, and its strength rises and falls with the cycle.",
  },
  emission: {
    term: "Threshold emission",
    def: "The rule that turns field into events: Λ = c · softplus(B − B_crit). Far above B_crit it is almost a straight line. Below B_crit it is small but not zero.",
  },
  gauge: {
    term: "Gauge",
    def: "A change of parameters that does not change the predictions. If B can grow while the emission shrinks with no change in Λ, the number B has no fixed meaning. Setting B_crit = 1 fixes the units.",
  },
  surface: {
    term: "Intensity surface Λ(|λ|, s)",
    def: "Expected new groups per degree of latitude per year, at each latitude and time. Add it up over latitude to get the rate in groups per year.",
  },
  pooling: {
    term: "Partial pooling",
    def: "All wings share the shape parameters. Each wing gets only its own size (amplitude). A small wing borrows shape information from the others.",
  },
  loco: {
    term: "Leave-one-cycle-out (LOCO)",
    def: "Remove one whole cycle, both wings. Fit everything again on the other cycles, the clock included. Score the removed cycle. Do this for each cycle.",
  },
  heldOut: {
    term: "Held-out score",
    def: "A score on events that the fit did not use. Unlike an in-sample score, it tests the model on data it has not seen.",
  },
  paired: {
    term: "Paired difference",
    def: "Score two models on the same wing and subtract. Wings differ much more from each other than the models do, so compare models wing by wing.",
  },
  areaRecord: {
    term: "Area record",
    def: "The catalog's smoothed sunspot-area summary of each cycle. Here it sets a held-out wing's amplitude. It comes from the same catalog, so it is not an independent measurement.",
  },
  knob: {
    term: "Knob",
    def: "One modelling choice with a short list of values, such as the width rule or the time-profile shape. A variant is one value for every knob.",
  },
  ablation: {
    term: "One-knob ablation",
    def: "Change exactly one knob from the baseline and keep everything else. Then any change in the score belongs to that knob.",
  },
  seRule: {
    term: "Standard-error rule",
    def: "A gain smaller than its paired standard error counts as a tie. It is a rule of thumb for this board, not a formal significance test.",
  },
  bound: {
    term: "Bound",
    def: "A variant that fits some of its parameters on the wing it is scored on. It shows how well a model could describe a wing, not how well it predicts one, so it is not ranked.",
  },
  fingerprint: {
    term: "Protocol fingerprint",
    def: "A short code made from the scoring recipe: mesh, latitude domain, time window, folds and amplitude source. Scores with different fingerprints use different rulers and cannot be compared.",
  },
  selection: {
    term: "Model selection",
    def: "Choosing the best of many models on the same folds that score them. The winner's margin is then too optimistic. Only data not used in the choice can test it.",
  },
  leak: {
    term: "Leak",
    def: "A way for the held-out data to help predict itself. A leak improves the score without improving the model, and it cannot be corrected afterwards.",
  },
  champion: {
    term: "Champion",
    def: "The course's best classical model from Week 4, with 15 fitted numbers. Every Week 5 model is scored against it, wing by wing.",
  },
  neuralField: {
    term: "Neural field",
    def: "A small neural network that takes a point (latitude, time) and returns the field B there. It replaces the belt formula. The likelihood and the emission do not change.",
  },
  warmStart: {
    term: "Warm start",
    def: "Before training on events, the network is taught to copy the Week 3 belt. Training on the likelihood then starts from a field that already works.",
  },
  conditioning: {
    term: "Conditioning",
    def: "Giving the network extra numbers about the wing, here its log amplitude and hemisphere. Without them, one field must serve every wing.",
  },
  film: {
    term: "concat and FiLM",
    def: "Two ways to condition. concat adds the wing's numbers to the inputs. FiLM uses them to scale and shift every layer of the network.",
  },
  epochBudget: {
    term: "Epoch budget",
    def: "How many training steps a network gets. It is chosen on a validation cycle (13), never on a scored cycle.",
  },
  seedSpread: {
    term: "Seed spread",
    def: "How much a score changes when only the network's random start (its seed) changes. A difference smaller than this is a tie.",
  },
  extrapolation: {
    term: "Extrapolation",
    def: "Asking a model about an input outside the range it was trained on. Here, a wing much stronger than every training wing.",
  },
  waldmeier: {
    term: "Waldmeier effect",
    def: "Stronger cycles rise to their maximum faster. Here it shows as stronger wings peaking earlier after their 15° crossing.",
  },
  taste: {
    term: "taste profile",
    def: "The notebook's small CPU setting: 4 northern wings, a width-16 network, 300 epochs and two scored folds. The full profile needs a GPU.",
  },
  sharedCause: {
    term: "Shared cause",
    def: "Groups cluster because one hidden source favours some places and times. No group affects another. In statistics this is a Cox-like process.",
  },
  triggering: {
    term: "Triggering",
    def: "Each emergence raises the rate nearby for a while, so one group makes the next more likely. In statistics this is a self-exciting (Hawkes-like) process.",
  },
  historyTerm: {
    term: "History term",
    def: "Extra rate added to the model from recent nearby emergences. Each past event adds a bump that fades with time and with distance in latitude.",
  },
  channel: {
    term: "Channel",
    def: "One fading bump shape in the history term: a timescale (2, 5, 15 or 60 days) and a latitude width (3° or 10°). Eight channels in all, each with its own coefficient ν.",
  },
  branching: {
    term: "Branching ratio n",
    def: "The mean number of direct offspring per event in the history term. Near 1, almost every event is explained by earlier ones. It is capped at 0.95 here.",
  },
  arrow: {
    term: "Arrow of time",
    def: "Triggering only works forwards: a parent comes before its children. So a history term should help more forwards than backwards. A shared cause with no memory gives no difference.",
  },
  floor: {
    term: "Resolution floor",
    def: "The smallest gain that counts. Here it is the larger of the paired standard error and the seed spread, fixed before any comparison. A gain inside it is no detection.",
  },
  nested: {
    term: "Nested arm",
    def: "A history arm is its base plus history coefficients. Set every coefficient to zero and the base comes back exactly, so the arm is compared only with its own base.",
  },
  nest: {
    term: "Active nest",
    def: "A patch of the Sun, compact in longitude, where many sunspot groups emerge. The physics literature reads nests as a shared source below the surface.",
  },
} as const;

export const GLOSSARY = { ...BASE, ...GLOSSARY_W2, ...GLOSSARY_W3, ...GLOSSARY_W4, ...GLOSSARY_W5, ...GLOSSARY_W6, ...GLOSSARY_W7, ...GLOSSARY_W8 };

export type GlossaryKey = keyof typeof GLOSSARY;
