import type { Scene, Visual } from "./api";

const scene = (title: string, story: string, analogy: string, visual: Visual): Scene => ({ title, story, analogy, visual, mcqs: [] });
type Drawn = Extract<Visual, { type: "drawing" }>["parts"][number];
const shape = (kind: Drawn["shapes"][number]["kind"], points: number[][], more: Partial<Drawn["shapes"][number]> = {}) => ({ kind, points, r: 4, ry: null, width: 2, curved: true, outline: false, ...more });

/** One example of each kind of picture, on the home page. */
export const SAMPLES: { name: string; scene: Scene }[] = [
  { name: "Diagram", scene: scene("The eye turns light into a signal", "Light enters through the cornea and passes the iris, which sets how much gets in. The lens bends it onto the retina at the back, and the optic nerve carries the picture to the brain.",
    "Like a camera whose sensor is wired to your brain.", { type: "drawing", parts: [
      { name: "Eyeball", colour: "grey", shapes: [shape("circle", [[54, 50]], { r: 35, outline: true })] },
      { name: "Retina", colour: "pink", shapes: [shape("line", [[66, 22], [78, 31], [84, 42], [85, 52], [82, 63], [75, 72], [65, 79]], { width: 5 })] },
      { name: "Optic nerve", colour: "purple", shapes: [shape("line", [[86, 58], [92, 62], [99, 65]], { width: 8 })] },
      { name: "Cornea", colour: "blue", shapes: [shape("line", [[27, 30], [19, 39], [16, 50], [19, 61], [27, 70]], { width: 3.2 })] },
      { name: "Iris", colour: "green", shapes: [shape("area", [[29, 29], [33, 31], [32, 43], [28, 43]]), shape("area", [[28, 57], [32, 57], [33, 69], [29, 71]])] },
      { name: "Lens", colour: "blue", shapes: [shape("circle", [[39, 50]], { r: 5.5, ry: 13 })] },
      { name: "Light", colour: "yellow", shapes: [shape("line", [[1, 40], [16, 45], [38, 47], [80, 52]], { width: 1.8 }), shape("line", [[1, 60], [16, 55], [38, 53], [80, 52]], { width: 1.8 })] }] }) },
  { name: "Formula", scene: scene("Double the speed, four times the energy", "Drag the speed and watch the energy. It does not climb in a straight line, because speed counts twice in the formula.", "That is why a small rise in speed makes a crash so much worse.",
    { type: "slider", label: "Speed", unit: "m/s", min: 0, max: 30, value: 12, formula: "0.5*70*x*x/1000", result_label: "Energy of a 70 kg runner", result_unit: "kJ" }) },
  { name: "Loop", scene: scene("Water never leaves, it goes round", "The sun drives evaporation from the sea. High up, condensation makes clouds, rain falls, and rivers carry the water back.", "The glass you drink today has been a cloud many times.",
    { type: "cycle", title: "Water cycle", steps: [{ label: "Evaporation", detail: "Sun turns sea water to vapour" }, { label: "Condensation", detail: "Vapour cools into clouds" }, { label: "Rain", detail: "Drops grow heavy and fall" }, { label: "Rivers", detail: "Water runs back to the sea" }] }) },
  { name: "Comparison", scene: scene("Two ways a cell can divide", "Mitosis copies a cell for growth and repair. Meiosis makes cells for reproduction, each with half the chromosomes.", "Photocopying a page, or dealing out half a pack of cards.",
    { type: "compare", left: { title: "Mitosis", points: ["Two identical cells", "Growth and repair"] }, right: { title: "Meiosis", points: ["Four different cells", "Eggs and sperm"] } }) },
  { name: "Sequence", scene: scene("A computer repeats three small steps", "First it must fetch the next instruction, then decode what it means, then execute it. Billions of times a second.", "A cook reading a recipe one line at a time.",
    { type: "timeline", events: [{ when: "Fetch", label: "Read the next instruction from memory" }, { when: "Decode", label: "Work out what it asks for" }, { when: "Execute", label: "Do it, then start again" }] }) },
];
