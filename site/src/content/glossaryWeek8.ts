// Glossary words added by the Week 8 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.
//
// glossary.ts does not merge this file yet. Until it does, the Week 8 page shows these entries with its own
// copy of the Term popover. After `...GLOSSARY_W8` is added to GLOSSARY, the page uses Term for them too.

export const GLOSSARY_W8 = {
  singleReveal: {
    term: "Single reveal",
    def: "The withheld cycles are scored one time only, at the end. After the reveal, no model can change. Thus, the final score is a true test.",
  },
  experimentMenu: {
    term: "Experiment menu",
    def: "The list of knobs that Scoreboard 2 lets you change. Each variant changes one knob from the baseline and asks one question.",
  },
  conditioningGroup: {
    term: "Conditioning group",
    def: "The set of numbers that the model gets about a wing, for example its amplitude, its hemisphere or the opposite hemisphere. Each set is one value of the knob.",
  },
  coordEncoding: {
    term: "Coordinate encoding",
    def: "How latitude and time go into the network. The inputs can be raw numbers or a set of waves of different widths. The encoding changes which shapes the network can make easily.",
  },
  modelCapacity: {
    term: "Capacity",
    def: "The size of the network: the number of layers and the width of each layer. More capacity can fit more shapes. It can also fit the noise in the training wings.",
  },
  hybridModel: {
    term: "Hybrid model",
    def: "A classical model with a neural correction added. The Week 4 model gives the main shape. A small network changes it only where the data needs a change.",
  },
  meshKnob: {
    term: "Mesh resolution knob",
    def: "In Scoreboard 2, the quadrature mesh can change. A coarse mesh can miss narrow peaks of the rate. Thus, every mesh choice must pass a stability check.",
  },
  antiGaming: {
    term: "Anti-gaming task",
    def: "A task that breaks the protocol on purpose and measures the score that it gives. It shows how much a leak can buy, so that a real gain can be compared with it.",
  },
  plausibilityCheck: {
    term: "Physical-plausibility check",
    def: "Generate a synthetic butterfly diagram from the model and compare it with the real wing. A model can have a good score and still make an impossible Sun.",
  },
} as const;
