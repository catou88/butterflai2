// Glossary words added by the Week 7 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.

export const GLOSSARY_W7 = {
  mark: {
    term: "Mark",
    def: "An extra value that each event carries. This week, the mark of a group is its longitude. The mark has its own probability density.",
  },
  markedProcess: {
    term: "Marked point process",
    def: "A point process in which each event carries a mark. Its log-likelihood is the ground term plus one mark term for each event.",
  },
  groundProcess: {
    term: "Ground process",
    def: "The point process of times and latitudes only. It is the model of Weeks 3 to 6. This week does not change it.",
  },
  unpredictableMarks: {
    term: "Unpredictable marks",
    def: "The ground intensity does not use past marks. Thus, the ground term and the mark term are separate. A mark model cannot change a ground score.",
  },
  carrington: {
    term: "Carrington longitude",
    def: "A longitude that turns with the Sun. A feature that does not move on the surface keeps the same Carrington longitude.",
  },
  subEarth: {
    term: "Central meridian L0",
    def: "The Carrington longitude that faces Earth at a given time. It moves by 13.1992° each day. It comes back to the same value every 27.3 days.",
  },
  cmd: {
    term: "Central meridian distance (CMD)",
    def: "The longitude of a group minus L0. It tells how far the group is from the centre of the visible disk. Negative values are east: the side that turns into view.",
  },
  aperture: {
    term: "Viewing window (aperture)",
    def: "The probability that a group is first seen at a given CMD. A group can only be first seen while it faces Earth. The window g is measured from the data.",
  },
  selectionFunction: {
    term: "Selection function",
    def: "A probability of detection that changes with position. The catalog is a sample through it. A model must include it. It is not removed by a cut.",
  },
  circularDensity: {
    term: "Circular density",
    def: "A probability density on a circle. The angles 359° and 1° are 2° apart. The density integrates to 1 over the full circle.",
  },
  vonMises: {
    term: "von Mises distribution",
    def: "The circle version of a normal distribution. It has a mean direction μ and a concentration κ. A large κ gives a narrow peak.",
  },
  wrappedCauchy: {
    term: "Wrapped Cauchy distribution",
    def: "A circular density with a sharp core and heavy tails. Here it is matched to the von Mises kernel at equal mean resultant length.",
  },
  concentration: {
    term: "Concentration κ",
    def: "The parameter that sets the width of a circular kernel. The width is approximately 1/√κ radians. Thus, κ = 200 gives approximately 4°.",
  },
  bandwidthCv: {
    term: "Bandwidth selection",
    def: "Choose the width of a kernel by its leave-one-out score. Each event is scored by a density that does not contain its own kernel.",
  },
  coLocation: {
    term: "Co-location ratio",
    def: "The fraction of event pairs that are within 20° in longitude, divided by the fraction that a null model gives. A value of 1 is chance.",
  },
  windowNull: {
    term: "Window-preserving null",
    def: "A null model that keeps the time of each event. It draws a new CMD from the same wing. Thus, it keeps the viewing window and removes only the coupling between events.",
  },
  rayleigh: {
    term: "Rayleigh statistic R",
    def: "Add the longitudes as unit vectors and divide by the number of events. R is the length of the result. R = 0 for an even spread. R = 1 when all longitudes are equal.",
  },
  activeLongitude: {
    term: "Active longitude",
    def: "A claimed longitude where groups appear more often, for many cycles, in a frame that turns with the Sun.",
  },
  nestedFraction: {
    term: "Nested fraction w",
    def: "The weight of the nest term in the mark density. It is the fraction of events whose longitude is drawn near an earlier event.",
  },
  parentChild: {
    term: "Parent and child",
    def: "In a pair of events, the parent is the earlier event and the child is the later event. Parents come from the same wing.",
  },
  diffRotation: {
    term: "Differential rotation",
    def: "The Sun turns faster at the equator than at higher latitudes. Thus, a feature drifts in Carrington longitude by an amount that depends on its latitude.",
  },
  advection: {
    term: "Advection",
    def: "Move a parent forward in longitude by the rotation at its own latitude, up to the time of the child. Then measure the distance between them.",
  },
  siderealRate: {
    term: "Sidereal rate",
    def: "The rotation rate relative to the stars. The synodic rate is relative to Earth. The difference is the motion of Earth round the Sun.",
  },
  farSideReturn: {
    term: "Far-side return",
    def: "One region that survives a pass round the far side. It comes back into view with a new catalog number. Thus, it enters the table as a second event.",
  },
  bracket: {
    term: "Bracket",
    def: "An interval with a stated reason for each end. Here the two ends are the nested fraction with all pairs and with possible returns removed.",
  },
  surrogate: {
    term: "Zero-information surrogate",
    def: "Data made to contain no longitude information. A method that still finds structure in it is not reliable.",
  },
  frameSearch: {
    term: "Frame search",
    def: "Try many rotation rates and report the rate with the strongest pattern. The search itself can make a pattern.",
  },
  additivity: {
    term: "Additivity",
    def: "Each parent adds its own contribution to the density of the child. A self-exciting process is additive by definition. A shared window saturates.",
  },
  sharedEnvelope: {
    term: "Shared-envelope mark",
    def: "A mark density built from a small number m of windows. The centres come from the recent past of the wing. It is the shared-cause model of this week.",
  },
  pairedSeTwo: {
    term: "Paired standard error",
    def: "The standard error of the per-wing differences between two models. With two wings, it is half the distance between the two differences.",
  },
  tasteW7: {
    term: "taste profile (Week 7)",
    def: "The CPU setting of this notebook. The mark is fitted on 3 northern training wings in each fold. It is scored on 2 held-out wings, 18N and 19N.",
  },
  lagBin: {
    term: "Lag bin",
    def: "A range of time between the two events of a pair, for example 20 to 34 days.",
  },
} as const;
