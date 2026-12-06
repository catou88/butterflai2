// Glossary words added by the Week 3 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.

export const GLOSSARY_W3 = {
  w3Latent: {
    term: "Latent variable",
    def: "A quantity that the model needs, but that no instrument measures. We learn about it only through the events that it causes.",
  },
  w3Drift: {
    term: "Drift track μ(s)",
    def: "The latitude of the centre of the belt at time s. It moves toward the equator. Here it is an exponential curve: μ(s) = μ_a · exp(−s / μ_b).",
  },
  w3Shift: {
    term: "Time shift δ",
    def: "A correction, in years, to the start of the clock of one wing. It moves the origin of s. It does not stretch time.",
  },
  w3CondSe: {
    term: "Conditional standard error",
    def: "An error estimate from the curvature of the fit. It assumes that the model curve is correct. It also assumes that the residuals are independent and of equal size.",
  },
  w3Width: {
    term: "Belt width w",
    def: "The width of the belt in latitude, in degrees. It is the standard deviation of the Gaussian band.",
  },
  w3Softplus: {
    term: "Softplus",
    def: "The function softplus(x) = log(1 + eˣ). It is smooth and always positive. For large x, it is almost equal to x. For very negative x, it is almost zero.",
  },
  w3BCrit: {
    term: "Critical field B_crit",
    def: "The field level where the emission starts to increase quickly. This program sets B_crit = 1. Thus, B is in multiples of the critical field.",
  },
  w3EmissionScale: {
    term: "Emission scale c",
    def: "One global number that multiplies the emission of every wing. It sets how many groups one unit of excess field gives.",
  },
  w3Flat: {
    term: "Flat direction",
    def: "A change of parameters that almost does not change the likelihood. A model with too many parameters can cause it. Weak data can also cause it.",
  },
  w3Mesh: {
    term: "Quadrature mesh",
    def: "The grid of points where the code calculates Λ to estimate its integral. In Phase A, the grid is fixed at 201 × 241 nodes.",
  },
  w3CountIdentity: {
    term: "Count identity",
    def: "When c is fitted freely, the total expected count equals the observed total. Thus, a correct total count is not a test of the model.",
  },
  w3Recovery: {
    term: "Recovery test",
    def: "Make artificial data from known parameters. Fit the model to these data. Then compare the result with the known answer.",
  },
  w3RawSpread: {
    term: "Raw spread",
    def: "The standard deviation of |latitude| over all events of a wing. It includes the drift of the belt toward the equator.",
  },
  w3ResidSpread: {
    term: "Residual spread",
    def: "The standard deviation of the distance of each event from the drift track at its time. It removes the drift. Other effects stay in it.",
  },
  w3Centroid: {
    term: "Latitude centroid",
    def: "The mean |latitude| of the events of a wing. For a model, it is the mean |latitude| weighted by the predicted intensity.",
  },
} as const;
