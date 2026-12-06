// Glossary words added by the Week 6 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.

export const GLOSSARY_W6 = {
  conditionalIntensity: {
    term: "Conditional intensity",
    def: "The rate at a latitude and time, given all events before that time. A model without memory gives the same rate for every history.",
  },
  triggerKernel: {
    term: "Triggering kernel",
    def: "The extra rate that one past event adds. Here it decreases exponentially with time and has a Gaussian shape in latitude.",
  },
  realizationSpecific: {
    term: "Realization-specific",
    def: "A feature that knows where the events of this one wing were. A smooth base cannot do this. It only knows what is common to many wings.",
  },
  pairCount: {
    term: "Pair count",
    def: "The number of event pairs that are closer in time than a separation δ.",
  },
  reversibility: {
    term: "Time reversibility",
    def: "A process is time-reversible if its statistics stay the same when you read the clock backwards. A smooth rate with no memory has this property. Triggering does not.",
  },
  seqThinning: {
    term: "Sequential thinning",
    def: "A simulation method for a rate that depends on past events. It moves forward in time, one candidate at a time. Each accepted event goes into the history before the next candidate.",
  },
  degeneracy: {
    term: "Degeneracy",
    def: "Two explanations that give almost the same predictions. The data can then move weight from one explanation to the other with almost no change in the score.",
  },
  subcritical: {
    term: "Subcritical region",
    def: "The part of the plane where the field B is below B_crit. There, the base gives only a small rate.",
  },
  sameTimeTie: {
    term: "Tie",
    def: "Two events with the same recorded time. The catalog records times to the day, so ties are frequent. A tie gives a gap of exactly zero.",
  },
  rotationPeriod: {
    term: "Solar rotation period",
    def: "The time for one turn of the Sun as seen from Earth: approximately 27 days. A region turns out of view and comes back after this time.",
  },
} as const;
