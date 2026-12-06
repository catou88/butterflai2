// Glossary words added by the Week 5 page. Same rules as glossary.ts: ASD STE-100, one idea per
// sentence, short plain definitions. Keys must not repeat a key in glossary.ts or another week's file.
// Every key starts with "w5" so that it cannot repeat a key of another week.

export const GLOSSARY_W5 = {
  w5Tensor: {
    term: "Tensor",
    def: "The array type of the PyTorch library. It is like a numpy array. It also records each operation that made it.",
  },
  w5Autodiff: {
    term: "Automatic differentiation",
    def: "The library reads the record of operations backward. Thus, it gets the derivative of the loss for each weight. Nobody writes these derivatives by hand.",
  },
  w5Mlp: {
    term: "Multilayer perceptron",
    def: "The simplest neural network. It applies a linear map, then a fixed curved function, some times in sequence. The numbers in the linear maps are the weights.",
  },
  w5Activation: {
    term: "Activation function",
    def: "The fixed curved function between two linear maps of a network. Here it is tanh. Without it, the whole network is one linear map.",
  },
  w5Init: {
    term: "Initialization",
    def: "The values of the weights before the network sees data. Here the network starts as a flat field at B = 10⁴, far above critical.",
  },
  w5GradDescent: {
    term: "Gradient descent",
    def: "Calculate the loss. Get its derivative for each weight. Move each weight a small step downhill. Do this again and again.",
  },
  w5Epoch: {
    term: "Epoch",
    def: "One pass over the training data. Here one epoch is one step, because each step uses all wings and the full mesh.",
  },
  w5LearningRate: {
    term: "Learning rate",
    def: "The size of one training step. If it is too large, the loss jumps or grows. If it is too small, training is very slow.",
  },
  w5Adam: {
    term: "Adam optimizer",
    def: "A standard type of gradient descent. It keeps a running estimate of the size of each gradient. It then scales each step with that estimate.",
  },
  w5Validation: {
    term: "Validation set",
    def: "Data that training does not use and that is not scored. We watch it to choose settings. Here it is cycle 13.",
  },
  w5Overfit: {
    term: "Overfitting",
    def: "The model learns details that occur only in the training data. The training score improves, but the score on new data becomes worse.",
  },
  w5Precision: {
    term: "float32 and float64",
    def: "Two sizes of computer number. float64 keeps approximately 16 digits. float32 keeps approximately 7 digits and is faster.",
  },
  w5Mse: {
    term: "Mean squared error",
    def: "The mean of the squared differences between two sets of values. Here it compares log B of the network with log B of the Week 3 belt.",
  },
  w5Scaler: {
    term: "Conditioning scaler",
    def: "The mean and the standard deviation of log A over the training wings. The network gets log A in these units. Each fold calculates its own scaler.",
  },
  w5Seed: {
    term: "Seed",
    def: "The number that starts the random generator. It sets the random first weights of a network. A different seed gives a different fit.",
  },
  w5Ridge: {
    term: "Ridge",
    def: "The latitude where the field B is largest, at each time s. For the parametric belt, it is the drift track μ(s).",
  },
  w5Envelope: {
    term: "Envelope",
    def: "The field B added over all latitudes, at each time s. Its peak time tells when the wing is strongest.",
  },
} as const;
