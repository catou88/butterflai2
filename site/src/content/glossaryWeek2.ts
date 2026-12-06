// Glossary words added by the Week 2 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.

export const GLOSSARY_W2 = {
  inhomPoisson: {
    term: "Inhomogeneous Poisson process",
    def: "A Poisson process with a rate that changes with time. Events in one interval do not change the events in a different interval.",
  },
  obsWindow: {
    term: "Observation window",
    def: "The time interval in which we count events. This week it is s = −6 to +11 years for each wing. The integral term uses this interval.",
  },
  quadrature: {
    term: "Quadrature",
    def: "A numerical method for an integral. Calculate the function at fixed points (nodes), then add the areas between them. The trapezoid rule joins the points with straight lines.",
  },
  compensator: {
    term: "Compensator Λ(s)",
    def: "The integral of the rate from the start of the window to time s. It is the expected number of events up to s. It is a smooth curve that the counting staircase must follow.",
  },
  onsetS0: {
    term: "Onset s₀",
    def: "The time s at which the gamma-shaped rate starts. Before s₀, the rate is zero. This week, s₀ cannot be earlier than the start of the window.",
  },
  unconstrained: {
    term: "Unconstrained parameters",
    def: "Numbers that can have any real value. A fixed function changes them into allowed values, for example a positive θ. Thus, the optimizer cannot step to a value that is not allowed.",
  },
  nelderMead: {
    term: "Nelder–Mead method",
    def: "An optimizer that does not use derivatives. It moves a small set of trial points toward lower values of the function.",
  },
  multiStart: {
    term: "Multiple starts",
    def: "Run the optimizer from different start values and keep the best result. This decreases the risk of a local optimum. It does not prove that the result is the global optimum.",
  },
  expOne: {
    term: "Exp(1) distribution",
    def: "The exponential distribution with mean 1. It is the distribution of the gaps in a Poisson process with rate 1. A gap of exactly zero has probability zero.",
  },
  rmse: {
    term: "RMSE",
    def: "Root-mean-square error. Square each error, calculate the mean, then take the square root. It includes the bias and the scatter.",
  },
  pearsonR: {
    term: "Correlation r",
    def: "A number from −1 to +1. It shows how closely two quantities follow a straight line. r near +1 means that both increase together. It does not show cause.",
  },
} as const;
