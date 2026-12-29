import { add, ball, filling, join, lathe, luck, rod, section, spread, through, tube, unit } from "./shapes";
import { weave } from "./surface";
import type { Pose, Shape, SolidModel, SolidPart, Two, V3 } from "./solid";

/**
 * The 3D library. Every model is built from code, so it opens at once, works offline and can be taken apart.
 * Facts are standard school-textbook facts, in English and Hindi. A new model needs an entry here and a picture in
 * public/models (see docs/MODELS.md).
 */
export type Subject = "Biology" | "Physics" | "Chemistry" | "Earth" | "Computing";
export type Model = SolidModel & {
  subject: Subject; name: Two; line: Two; topic: string;
  /** words that lead here from a topic or a search */
  words: RegExp;
  open?: Two;
  begin?: number; // how far it is opened when it is first seen
  lab?: { label: Two; low: Two; high: Two; start: number; read?: (v: number) => Two };
  note?: Two;
  paper?: string; // when it does not hang on its subject's paper
};
export const SUBJECTS: Record<Subject, { hi: string; paper: string }> = {
  Biology: { hi: "जीव विज्ञान", paper: "#f2e6c8" },
  Physics: { hi: "भौतिकी", paper: "#d9e6ec" },
  Chemistry: { hi: "रसायन", paper: "#f0dcda" },
  Earth: { hi: "पृथ्वी", paper: "#dde7d3" },
  Computing: { hi: "कंप्यूटर", paper: "#e4dfec" },
};

const RED = "#c23a35", ROSE = "#cf8580", CLARET = "#8f2f3f", BLUE = "#3f74b5", SEA = "#3f9a9c", GOLD = "#d8a02f", LEAF = "#6b9a45", VIOLET = "#7a66a8", BONE = "#e9dfcd", SLATE = "#8a909c", ORANGE = "#c9652c";
const P = (name: Two, fact: Two, colour: string, at: V3, shape: Shape, more: Partial<SolidPart> = {}): SolidPart => ({ name, fact, colour, at, shape, ...more });
const TAU = Math.PI * 2;

/* ---------- heart ---------- */
const beat = (late: number, deep: number) => (t: number, lab: number): Pose => {
  const x = (t * (0.7 + lab * 1.5) + late) % 1; // 40 to 130 beats a minute
  return { size: 1 - deep * Math.exp(-(((x - 0.3) / 0.11) ** 2)) };
};
const hugging = (c: V3, r: V3, tilt: number, taper: number, pts: [number, number][]) => through(pts.map(([lon, y]) => { // a vessel lying on an egg
  const s = Math.sqrt(1 - y * y), t = 1 + taper * (y - 1) * 0.5, p: V3 = [Math.cos(lon) * s * r[0] * t * 1.03, y * r[1] * 1.02, Math.sin(lon) * s * r[2] * t * 1.03];
  return [c[0] + p[0] * Math.cos(tilt) - p[1] * Math.sin(tilt), c[1] + p[0] * Math.sin(tilt) + p[1] * Math.cos(tilt), c[2] + p[2]] as V3;
}));
const LV: [V3, V3] = [[0.16, -0.3, -0.02], [0.4, 0.62, 0.4]], RV: [V3, V3] = [[-0.16, -0.22, 0.14], [0.4, 0.54, 0.34]];
const heart: Model = {
  id: "heart", skin: "tissue", subject: "Biology", topic: "The human heart", name: ["Human heart", "मानव हृदय"], words: /heart|cardi|circulat|blood|artery|vein|pulse|हृदय|दिल|रक्त/i, view: [0.25, 0.12], size: 0.92,
  line: ["Two pumps side by side, beating about 100,000 times a day", "साथ-साथ चलते दो पंप, दिन में लगभग एक लाख धड़कनें"],
  open: ["Take it apart", "अलग करके देखें"],
  lab: { label: ["Heart rate", "धड़कन की गति"], low: ["Asleep", "सोते हुए"], high: ["Running", "दौड़ते हुए"], start: 0.25, read: (v) => [`${Math.round(60 * (0.7 + v * 1.5))} beats a minute`, `${Math.round(60 * (0.7 + v * 1.5))} धड़कन प्रति मिनट`] },
  parts: [
    P(["Left ventricle", "बायाँ निलय"], ["It pushes blood to the whole body, so its wall is the thickest of the four chambers.", "यह पूरे शरीर में रक्त भेजता है, इसलिए चारों कक्षों में इसकी दीवार सबसे मोटी है।"], "#b5443b", [0.42, -0.42, 0.12],
      ball(LV[0], LV[1], { tilt: 0.42, taper: 0.62, bump: 0.018, rough: 6 }), { weight: 2.6, out: [0.34, -0.12, 0], pose: beat(0, 0.09) }),
    P(["Right ventricle", "दायाँ निलय"], ["It sends used blood the short way to the lungs, to pick up oxygen.", "यह कम ऑक्सीजन वाला रक्त पास के फेफड़ों तक भेजता है, जहाँ उसे ऑक्सीजन मिलती है।"], "#94414a", [-0.3, -0.3, 0.42],
      ball(RV[0], RV[1], { tilt: 0.36, taper: 0.55, bump: 0.02, rough: 5, seed: 2 }), { weight: 2.1, out: [-0.26, -0.14, 0.34], pose: beat(0, 0.09) }),
    P(["Left atrium", "बायाँ अलिंद"], ["Fresh, oxygen-rich blood from the lungs arrives here first.", "फेफड़ों से ऑक्सीजन भरा रक्त सबसे पहले यहीं आता है।"], "#c2605a", [0.42, 0.3, -0.1],
      join([ball([0.24, 0.3, -0.16], [0.3, 0.22, 0.26], { bump: 0.05 }), rod([0.42, 0.36, -0.26], [0.74, 0.44, -0.36], 0.06), rod([0.42, 0.22, -0.26], [0.72, 0.2, -0.36], 0.06)], [6, 1, 1]), { weight: 1.2, out: [0.4, 0.2, -0.1], pose: beat(0.16, 0.07) }),
    P(["Right atrium", "दायाँ अलिंद"], ["Used blood from the body collects here before it is pumped to the lungs.", "शरीर से लौटा रक्त फेफड़ों में जाने से पहले यहाँ जमा होता है।"], "#875066", [-0.46, 0.24, 0.12],
      ball([-0.36, 0.2, 0.04], [0.27, 0.31, 0.29], { bump: 0.05, seed: 3 }), { weight: 1.2, out: [-0.42, 0.12, 0.04], pose: beat(0.16, 0.07) }),
    P(["Aorta", "महाधमनी"], ["The widest artery in the body. All the blood for the body leaves through it.", "शरीर की सबसे चौड़ी धमनी। शरीर के लिए सारा रक्त इसी से निकलता है।"], "#c4322c", [0.06, 0.92, -0.04],
      join([tube(through([[0.04, 0.12, 0.02], [-0.04, 0.5, 0.04], [-0.04, 0.78, 0], [0.12, 0.93, -0.12], [0.3, 0.8, -0.26], [0.34, 0.4, -0.36]]), 0.115), rod([-0.06, 0.86, -0.02], [-0.12, 1.1, -0.02], 0.045), rod([0.08, 0.94, -0.1], [0.08, 1.14, -0.12], 0.04), rod([0.2, 0.9, -0.17], [0.26, 1.1, -0.2], 0.04)], [8, 1, 1, 1]), { weight: 1.3, out: [0.04, 0.42, -0.06], flow: [0.7, 2] }),
    P(["Pulmonary artery", "फुफ्फुसीय धमनी"], ["The only artery that carries used blood: from the heart to the lungs.", "अकेली धमनी जो कम ऑक्सीजन वाला रक्त ले जाती है: हृदय से फेफड़ों तक।"], "#48699f", [0.12, 0.56, 0.24],
      join([tube(through([[-0.12, 0.08, 0.3], [0.0, 0.36, 0.28], [0.1, 0.55, 0.14], [0.2, 0.62, -0.02]]), 0.105), tube(through([[0.12, 0.58, 0.08], [0.36, 0.64, -0.04], [0.62, 0.62, -0.12]]), 0.07), tube(through([[0.1, 0.58, 0.04], [-0.2, 0.6, -0.12], [-0.6, 0.56, -0.16]]), 0.07)], [4, 2, 3]), { weight: 1.1, out: [0.02, 0.3, 0.42], flow: [0.7, 2] }),
    P(["Vena cava", "महाशिरा"], ["Two great veins that bring blood back: one from above the heart, one from below.", "दो बड़ी शिराएँ जो रक्त वापस लाती हैं: एक हृदय के ऊपर से, एक नीचे से।"], "#3d5690", [-0.4, 0.74, 0],
      join([rod([-0.4, 1.04, -0.04], [-0.38, 0.34, 0], 0.1), rod([-0.36, -0.72, -0.18], [-0.38, 0.06, -0.08], 0.095)], [4, 3]), { weight: 0.9, out: [-0.5, 0.36, -0.1], flow: [0.6, 2] }),
    P(["Coronary arteries", "हृदय धमनियाँ"], ["The heart feeds itself with these. A block here causes a heart attack.", "हृदय इन्हीं से अपना पोषण पाता है। इनमें रुकावट से दिल का दौरा पड़ता है।"], "#e2a23c", [0.16, -0.3, 0.42],
      join([tube(hugging(LV[0], LV[1], 0.42, 0.62, [[2.05, 0.72], [1.9, 0.3], [1.62, -0.15], [1.35, -0.55], [1.1, -0.86]]), 0.022), tube(hugging(LV[0], LV[1], 0.42, 0.62, [[1.9, 0.3], [1.3, 0.1], [0.8, -0.22], [0.5, -0.5]]), 0.016), tube(hugging(LV[0], LV[1], 0.42, 0.62, [[1.62, -0.15], [1.1, -0.35], [0.75, -0.62]]), 0.014), tube(hugging(RV[0], RV[1], 0.36, 0.55, [[2.6, 0.62], [2.2, 0.3], [1.9, -0.12], [1.75, -0.5]]), 0.019), tube(hugging(RV[0], RV[1], 0.36, 0.55, [[2.2, 0.3], [2.6, 0], [2.7, -0.4]]), 0.014)], [4, 3, 2, 3, 2]), { weight: 0.75, out: [0.16, -0.14, 0.24], pose: beat(0, 0.09), flow: [0.9, 1.5] }),
  ],
};

/* ---------- animal cell ---------- */
const bean = (c: V3, a: V3, l: number, r: number): Shape => { const d = unit(a), s = add(c, d, -l / 2), e = add(c, d, l / 2); return tube((t) => add(s, add(e, s, -1), t), (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4))); };
const FRONT = (p: V3) => p[2] < 0.2 || p[0] < -2;
const cell: Model = {
  id: "cell", skin: "tissue", subject: "Biology", topic: "The animal cell", name: ["Animal cell", "जंतु कोशिका"], words: /\bcell|nucleus|mitochond|organelle|golgi|ribosome|cytoplasm|कोशिका/i, view: [-0.35, 0.28], still: true, size: 1.04,
  line: ["The smallest unit of life, with a separate organelle for each job", "जीवन की सबसे छोटी इकाई, जिसमें हर काम के लिए अलग कोशिकांग है"],
  open: ["Pull it apart", "अलग करके देखें"],
  parts: [
    P(["Cell membrane", "कोशिका झिल्ली"], ["A thin skin that decides what gets in and what gets out.", "एक पतली परत जो तय करती है कि क्या अंदर आए और क्या बाहर जाए।"], SEA, [-0.72, 0.62, 0.1],
      ball([0, 0, 0], [1, 0.9, 1], { bump: 0.022, rough: 3, when: FRONT }), { clear: 0.42, skin: "glass", weight: 2.6, out: [0, 0, -0.5] }),
    P(["Nucleus", "केंद्रक"], ["The control room. It keeps the DNA, the instructions for the whole cell.", "नियंत्रण कक्ष। इसमें DNA रहता है, यानी पूरी कोशिका के निर्देश।"], VIOLET, [-0.12, 0.34, 0.24],
      ball([-0.12, 0.06, 0], 0.36, { bump: 0.012, rough: 9, when: (p) => !(p[2] > 0.14 && p[0] > -0.02) }), { weight: 1.7, out: [-0.12, 0.1, 0.42] }),
    P(["Nucleolus", "केंद्रिका"], ["The dense spot inside the nucleus where ribosomes are made.", "केंद्रक के भीतर का घना भाग, जहाँ राइबोसोम बनते हैं।"], ROSE, [-0.02, 0.06, 0.2], ball([-0.06, 0.05, 0.08], 0.15, { bump: 0.06, rough: 8 }), { weight: 0.5, out: [0.02, 0.1, 0.72] }),
    P(["Mitochondria", "माइटोकॉन्ड्रिया"], ["The power stations. They release energy from food using oxygen.", "बिजलीघर। ये ऑक्सीजन की मदद से भोजन से ऊर्जा निकालते हैं।"], ORANGE, [0.62, 0.2, 0.36],
      join([bean([0.6, 0.14, 0.26], [1, 0.7, 0.2], 0.38, 0.105), bean([-0.62, -0.3, 0.22], [1, -0.6, 0], 0.36, 0.1), bean([0.12, -0.62, 0.2], [1, 0.25, 0.2], 0.36, 0.1), bean([0.34, 0.6, 0.06], [1, -0.4, 0], 0.32, 0.09), bean([-0.62, 0.34, 0.1], [0.4, 1, 0], 0.32, 0.09)]), { weight: 1.6, out: [0.34, 0.06, 0.34] }),
    P(["Endoplasmic reticulum", "अंतर्द्रव्यी जालिका"], ["Folded sheets around the nucleus where proteins and fats are made and moved.", "केंद्रक के चारों ओर मुड़ी परतें, जहाँ प्रोटीन और वसा बनते और आगे भेजे जाते हैं।"], BLUE, [-0.12, -0.42, 0.2],
      join([0, 1, 2, 3].map((k) => weave((u: number, v: number) => { const a = 3.35 + u * 2.5, r = 0.45 + k * 0.062 + Math.sin(a * 5 + k) * 0.016, z = (v - 0.5) * 0.5; return [-0.12 + Math.cos(a) * r, 0.06 + Math.sin(a) * r, z + 0.02, Math.cos(a), Math.sin(a), 0.35, u]; }, { grid: [90, 6] }))), { weight: 1.5, out: [-0.34, -0.34, 0.3] }),
    P(["Golgi body", "गॉल्जी काय"], ["The post office. It packs proteins and sends them where they are needed.", "डाकघर। यह प्रोटीन को पैक करके सही जगह भेजता है।"], GOLD, [0.46, -0.3, 0.36],
      join([...[0, 1, 2, 3, 4].map((k) => tube((t: number): V3 => { const a = -1.15 + t * 2.3; return [0.3 + k * 0.062 + Math.cos(a) * 0.13, -0.27 + Math.sin(a) * (0.24 - k * 0.018), 0.2]; }, (t) => 0.026 + 0.012 * Math.abs(2 * t - 1))), ...[[0.76, -0.1], [0.78, -0.42], [0.7, -0.52]].map(([x, y]) => ball([x, y, 0.22], 0.035))], [4, 4, 4, 4, 4, 1, 1, 1]), { weight: 1, out: [0.36, -0.3, 0.36] }),
    P(["Ribosomes", "राइबोसोम"], ["Tiny machines that join amino acids into proteins.", "नन्ही मशीनें जो अमीनो अम्लों को जोड़कर प्रोटीन बनाती हैं।"], BONE, [-0.36, -0.68, 0.2],
      join(Array.from({ length: 34 }, (_, i) => { const a = luck(i) * TAU, r = 0.56 + luck(i + 50) * 0.3; return ball([Math.cos(a) * r, Math.sin(a) * r * 0.86, luck(i + 90) * 0.3], 0.022); })), { weight: 0.5, out: [0, 0, 0.6] }),
    P(["Lysosomes", "लाइसोसोम"], ["The clean-up crew. They break down waste and worn-out parts.", "सफ़ाई दल। ये कचरे और पुराने हिस्सों को तोड़ते हैं।"], LEAF, [-0.36, 0.64, 0.24], join([ball([-0.34, 0.6, 0.18], 0.085), ball([0.7, -0.1, -0.1], 0.08), ball([-0.3, -0.62, 0.04], 0.07)]), { weight: 0.5, out: [-0.2, 0.34, 0.3] }),
  ],
};

/* ---------- DNA ---------- */
const RUNGS = 22, twist = (y: number, side: number): V3 => [Math.cos(y * 5.4 + side) * 0.4, y, Math.sin(y * 5.4 + side) * 0.4];
const half = (kind: number) => join(Array.from({ length: RUNGS }, (_, i) => i).flatMap((i) => { // four letters: A pairs with T, G pairs with C
  const y = -1.06 + (i * 2.12) / (RUNGS - 1), at = Math.floor(luck(i + 5) * 4), a = twist(y, 0), b = twist(y, Math.PI), m = add(a, add(b, a, -1), at < 2 ? 0.46 : 0.54);
  return [...(at === kind ? [rod(a, m, 0.034)] : []), ...((at ^ 1) === kind ? [rod(m, b, 0.034)] : [])];
}));
const dna: Model = {
  id: "dna", subject: "Biology", topic: "The structure of DNA", name: ["DNA", "DNA"], words: /\bdna|gene|chromosom|hered|double helix|आनुवंश|जीन/i, view: [0.3, 0.18], size: 0.84,
  line: ["Four letters, written three billion times, that build a person", "चार अक्षर, तीन अरब बार लिखे हुए, जिनसे एक इंसान बनता है"],
  open: ["Unzip it", "खोलकर देखें"],
  parts: [
    P(["Sugar-phosphate backbone", "शर्करा-फ़ॉस्फ़ेट आधार"], ["The two outer rails. They run in opposite directions and hold the letters in order.", "बाहर की दो पटरियाँ। ये उल्टी दिशाओं में चलती हैं और अक्षरों को क्रम में रखती हैं।"], ROSE, [0.3, 0.86, 0.26],
      join([tube((t) => twist(-1.12 + t * 2.24, 0), 0.062), join(Array.from({ length: 30 }, (_, i) => ball(add(twist(-1.1 + i * 0.076, 0), [0, 0, 0]), 0.078)))], [2, 1]), { weight: 1.7, out: [0, 0, 0.36], flow: [0.16, 1] }),
    P(["Second strand", "दूसरा सूत्र"], ["Its letters are fixed by the first strand, so each half can rebuild the other.", "इसके अक्षर पहले सूत्र से तय होते हैं, इसलिए हर आधा भाग दूसरे को फिर बना सकता है।"], SEA, [-0.4, 0.3, 0],
      join([tube((t) => twist(1.12 - t * 2.24, Math.PI), 0.062), join(Array.from({ length: 30 }, (_, i) => ball(twist(-1.1 + i * 0.076, Math.PI), 0.078)))], [2, 1]), { weight: 1.7, out: [0, 0, -0.36], flow: [0.16, 1] }),
    P(["Adenine (A)", "एडेनीन (A)"], ["A always pairs with T, using two hydrogen bonds.", "A हमेशा T से जुड़ता है, दो हाइड्रोजन बंधों से।"], GOLD, [0.1, 0.52, 0.1], half(0), { weight: 0.75 }),
    P(["Thymine (T)", "थायमीन (T)"], ["T is A's partner. In RNA its place is taken by uracil.", "T, A का साथी है। RNA में इसकी जगह यूरेसिल होता है।"], ORANGE, [-0.1, 0.02, 0.1], half(1), { weight: 0.75 }),
    P(["Guanine (G)", "ग्वानीन (G)"], ["G always pairs with C, using three hydrogen bonds.", "G हमेशा C से जुड़ता है, तीन हाइड्रोजन बंधों से।"], LEAF, [0.1, -0.4, 0.1], half(2), { weight: 0.75 }),
    P(["Cytosine (C)", "साइटोसीन (C)"], ["C is G's partner. Three letters in a row name one amino acid.", "C, G का साथी है। लगातार तीन अक्षर एक अमीनो अम्ल का नाम बताते हैं।"], VIOLET, [-0.1, -0.8, 0.1], half(3), { weight: 0.75 }),
  ],
};

/* ---------- neuron ---------- */
const SOMA: V3 = [-0.86, 0.12, 0], AXON = through([[-0.68, 0.06, 0], [-0.3, -0.1, 0.06], [0.1, 0.0, -0.04], [0.5, 0.1, 0.02], [0.8, 0.02, 0]]);
const branches = (from: V3, dirs: V3[], len: number, r: number): Shape[] => dirs.flatMap((d, i) => {
  const e = unit(d), mid = add(from, e, len), side = unit([luck(i) - 0.5, luck(i + 9) - 0.5, luck(i + 21) - 0.5]);
  return [tube(through([from, add(add(from, e, len * 0.5), side, len * 0.12), mid]), (t) => r * (1 - 0.55 * t)), ...[1, -1].map((s) => tube(through([mid, add(add(mid, e, len * 0.34), side, s * len * 0.2), add(add(mid, e, len * 0.62), side, s * len * 0.44)]), (t) => r * 0.45 * (1 - 0.6 * t)))];
});
const neuron: Model = {
  id: "neuron", skin: "tissue", subject: "Biology", topic: "How a nerve cell works", name: ["Nerve cell", "तंत्रिका कोशिका"], words: /neuron|nerve|brain|nervous|synapse|reflex|तंत्रिका|मस्तिष्क/i, view: [0.15, 0.2], still: true, size: 1.02,
  line: ["A message runs down it as a spark, up to 120 metres a second", "इसमें संदेश चिंगारी की तरह दौड़ता है, 120 मीटर प्रति सेकंड तक"],
  open: ["Take it apart", "अलग करके देखें"],
  parts: [
    P(["Cell body", "कोशिका काय"], ["It adds up the signals coming in and decides whether to fire.", "यह आने वाले संकेतों को जोड़ती है और तय करती है कि संदेश भेजना है या नहीं।"], VIOLET, [-0.86, 0.36, 0.1], ball(SOMA, [0.25, 0.23, 0.23], { bump: 0.07, rough: 5, when: (p) => !(p[2] > 0.08 && p[0] > 0.02) }), { weight: 1.5, out: [-0.1, 0, 0] }),
    P(["Nucleus", "केंद्रक"], ["Keeps the DNA and runs the cell, as in any other cell.", "किसी भी दूसरी कोशिका की तरह इसमें DNA रहता है और यह कोशिका को चलाता है।"], ROSE, [-0.82, 0.12, 0.16], ball([-0.84, 0.12, 0.05], 0.1), { weight: 0.5, out: [-0.1, 0, 0.42] }),
    P(["Dendrites", "द्रुमिका"], ["Branches that catch messages from other nerve cells.", "शाखाएँ जो दूसरी तंत्रिका कोशिकाओं से संदेश पकड़ती हैं।"], BLUE, [-1.06, 0.72, 0], join(branches(SOMA, [[-1, 0.9, 0.2], [-0.25, 1, -0.3], [-1, -0.7, 0.3], [-1.2, 0.1, -0.5], [-0.3, -1, 0.1], [-0.5, 0.8, 0.9], [-0.7, -0.4, -1]], 0.42, 0.045)), { weight: 1.5, out: [-0.28, 0, 0], flow: [-0.6, 0.6] }),
    P(["Axon", "तंत्रिकाक्ष"], ["One long wire that carries the message away. The longest in your body reach from your spine to your toes.", "एक लंबा तार जो संदेश आगे ले जाता है। शरीर में सबसे लंबे तार रीढ़ से पैर की उँगलियों तक जाते हैं।"], GOLD, [-0.12, -0.24, 0.06], tube(AXON, 0.032), { weight: 0.7, flow: [0.75, 1] }),
    P(["Myelin sheath", "माइलिन आवरण"], ["A fatty wrap. The signal jumps from gap to gap, so it travels much faster.", "वसा की परत। संकेत एक खाली जगह से दूसरी पर कूदता है, इसलिए बहुत तेज़ चलता है।"], BONE, [0.3, 0.26, 0], join([0, 1, 2, 3, 4].map((k) => tube((t: number) => AXON(0.1 + k * 0.17 + t * 0.135), (t) => 0.085 * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 6), 0.5)))), { weight: 1.7, out: [0, 0.36, 0] }),
    P(["Axon terminals", "तंत्रिकाक्ष सिरे"], ["Here the spark becomes a chemical that crosses a tiny gap to the next cell.", "यहाँ चिंगारी एक रसायन बन जाती है, जो छोटी-सी खाली जगह पार करके अगली कोशिका तक पहुँचता है।"], ORANGE, [1.08, 0.42, 0], join([...branches([0.8, 0.02, 0], [[1, 0.9, 0.1], [1, 0.25, -0.4], [1, -0.4, 0.4], [1, -1, 0]], 0.2, 0.024), ...[[1.02, 0.34, 0.04], [1.08, 0.12, -0.12], [1.06, -0.14, 0.13], [1, -0.3, 0]].map((p) => ball(p as V3, 0.055))]), { weight: 1, out: [0.22, 0, 0], flow: [0.8, 0.6] }),
  ],
};

/* ---------- eye ---------- */
const eye: Model = {
  id: "eye", begin: 1, skin: "tissue", subject: "Biology", topic: "How the human eye sees", name: ["Human eye", "मानव नेत्र"], words: /\beye|vision|retina|\blens|आँख|नेत्र/i, view: [-0.62, 0.2], still: true, size: 0.98, cutFrom: [0, 0, 1],
  line: ["A living camera that focuses itself in a blink", "एक जीवित कैमरा, जो पलक झपकते ही फ़ोकस कर लेता है"], open: ["Cut it open", "काटकर देखें"],
  parts: [
    P(["Sclera", "श्वेतपटल"], ["The tough white coat that keeps the eye round.", "सख़्त सफ़ेद परत जो आँख को गोल बनाए रखती है।"], BONE, [0.2, 0.86, 0], ball([0.06, 0, 0], 0.88, { when: (p) => p[0] > -0.66 }), { skin: "plain", weight: 3, cut: true }),
    P(["Cornea", "कॉर्निया"], ["The clear window at the front. It does most of the bending of light.", "सामने की पारदर्शी खिड़की। प्रकाश को सबसे ज़्यादा यही मोड़ती है।"], SEA, [-0.98, 0.26, 0], ball([-0.38, 0, 0], 0.62, { when: (p) => p[0] < -0.27 }), { skin: "glass", clear: 0.28, weight: 0.55, cut: true }),
    P(["Iris", "परितारिका"], ["The coloured ring. It opens in the dark and closes in bright light.", "रंगीन घेरा। यह अँधेरे में फैलता है और तेज़ रोशनी में सिकुड़ता है।"], LEAF, [-0.62, 0.42, 0.1], (u, v) => { const r = 0.2 + 0.36 * Math.sqrt(u), a = v * TAU; return [-0.6 - 0.05 * Math.cos(a * 30) * (1 - u) + u * 0.06, Math.cos(a) * r, Math.sin(a) * r, -1, 0.1, 0.35, u]; }, { weight: 0.9 }),
    P(["Lens", "लेंस"], ["It changes shape to focus: fatter for near things, thinner for far ones.", "फ़ोकस के लिए यह आकार बदलता है: पास की चीज़ों के लिए मोटा, दूर के लिए पतला।"], BLUE, [-0.42, 0.3, 0.2], ball([-0.42, 0, 0], [0.16, 0.32, 0.32]), { skin: "glass", clear: 0.6, weight: 1, pose: (t) => ({ size: 1 + 0.03 * Math.sin(t * 1.4) }) }),
    P(["Retina", "दृष्टिपटल"], ["A screen of light-sensitive cells. The picture lands here upside down.", "प्रकाश को पहचानने वाली कोशिकाओं का पर्दा। यहाँ चित्र उल्टा बनता है।"], ROSE, [0.62, -0.5, 0], ball([0.06, 0, 0], 0.82, { when: (p) => p[0] > -0.08 }), { weight: 1.7, cut: true }),
    P(["Optic nerve", "दृक तंत्रिका"], ["It carries the picture to the brain, which turns it the right way up.", "यह चित्र को मस्तिष्क तक ले जाती है, जो उसे सीधा कर देता है।"], GOLD, [1.16, -0.18, 0], tube(through([[0.86, -0.1, 0], [1.06, -0.18, -0.02], [1.3, -0.3, -0.08]]), (t) => 0.11 - 0.02 * t), { weight: 0.7, flow: [0.8, 1.2] }),
    P(["Light", "प्रकाश"], ["Rays cross inside the eye, so the picture on the retina is upside down.", "किरणें आँख के भीतर एक-दूसरे को पार करती हैं, इसलिए दृष्टिपटल पर चित्र उल्टा होता है।"], "#fff0a8", [-1.24, 0.2, 0.1], join([[0.22, -0.34], [0, 0], [-0.22, 0.34]].map(([a, b]) => tube(through([[-1.5, a * 1.5, 0.02], [-0.95, a, 0.02], [-0.42, a * 0.8, 0.02], [0.84, b, 0.02]]), 0.012))), { skin: "glow", weight: 0.5, flow: [0.5, 1.5] }),
  ],
};

/* ---------- inside the Earth ---------- */
const FACE: V3 = unit([0.35, 0.25, 1]);
const layer = (r0: number, r1: number): Shape => join([ball([0, 0, 0], r1), section(r0, r1, FACE), filling(r0, r1, FACE)], [1, 5, 2]);
/** Where there is land, 4 degrees at a time, from the north pole down (NASA's water mask). */
const LAND = "000000000000000000000000000000000000000000000000003ffff00000000000000000020ffc0000000e00000002e5c1fe0000027ff88023fffb843e001f1ffffffff0ffffc10e000dfffffffffc38ffe080000e7fffffffc0000ffe3c00003ffffffe080001ffff8002ffffffffc000003fff80007ffffffff000000ffdc0001dc6fffff8000003ffc000182fbfffe80000007ff0000180fffff84000000ff80001fa3ffffe00000001e00000fffeffff800000003000007ffde3ffc00000000680001fff7873c000000000200007ffec087000000000040001fffc020400000000003c003fff800000000000000fc0007fe000800000000007f8001ff0002c0000000001ff8003f8000006000000007ff000fe000000800000000ffc003f8000000000000001fe000fe00000e8000000003f8003f200007f000000001f80007c80007fe000000007e0001e00000ff800000001f00003000003be0000000078000000000003000000001800000000000000000000060000000000000000000003000000000000000000000040000000000000000000000000000000000000000000000000000000000000000000000000000000000000000030000003e1fffe000000003c003ffffffffffe003fffff80ffffffffffff0fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc";
const land = (p: V3) => { const l = Math.hypot(...p), x = Math.floor(((1 - Math.atan2(p[2], p[0]) / TAU) % 1) * 90), y = Math.min(44, Math.floor((Math.acos(Math.max(-1, Math.min(1, p[1] / l))) / Math.PI) * 45)), i = y * 90 + x; return (parseInt(LAND[i >> 2], 16) >> (3 - (i & 3))) & 1; };
const earth: Model = {
  id: "earth", subject: "Earth", topic: "The layers of the Earth", name: ["Inside the Earth", "पृथ्वी के भीतर"], words: /earth|crust|mantle|core|planet|layer|पृथ्वी|भूपर्पटी/i, view: [0.2, 0.18], still: true, size: 0.98, cutFrom: FACE,
  line: ["The centre is 6,371 km below your feet, about as hot as the Sun's surface", "केंद्र आपके पैरों से 6,371 किमी नीचे है, लगभग सूर्य की सतह जितना गर्म"], open: ["Cut it open", "काटकर देखें"],
  parts: [
    P(["Oceans", "महासागर"], ["Water covers about 71% of the surface.", "सतह का लगभग 71% भाग पानी से ढका है।"], BLUE, [-0.7, 0.62, 0.36], weave(ball([0, 0, 0], 1, { when: (p) => !land(p) }), { grid: [90, 180] }), { skin: "planet", map: "/planets/earth.webp", weight: 3.4, cut: true }),
    P(["Crust", "भूपर्पटी"], ["The thin rock we live on, only 5 to 70 km thick.", "चट्टान की पतली परत जिस पर हम रहते हैं: 5 से 70 किमी मोटी।"], LEAF, [0.2, 0.98, 0.1], weave(ball([0, 0, 0], 1.003, { when: (p) => !!land(p) }), { grid: [90, 180] }), { skin: "planet", map: "/planets/earth.webp", weight: 2, cut: true }),
    P(["Mantle", "मैंटल"], ["Hot rock that creeps like thick syrup and carries the continents with it.", "गर्म चट्टान जो गाढ़ी चाशनी की तरह सरकती है और महाद्वीपों को साथ ले जाती है।"], "#f2603a", [0.52, 0.5, 0.3], layer(0.56, 0.96), { skin: "rock", weight: 3, cut: true }),
    P(["Outer core", "बाह्य क्रोड"], ["Liquid iron and nickel. Its swirling makes Earth's magnetic field.", "पिघला हुआ लोहा और निकल। इसके घूमने से पृथ्वी का चुंबकीय क्षेत्र बनता है।"], GOLD, [-0.36, -0.16, 0.16], layer(0.24, 0.55), { skin: "lava", weight: 1.6, cut: true }),
    P(["Inner core", "आंतरिक क्रोड"], ["Solid iron. The pressure is so high that it cannot melt.", "ठोस लोहा। दबाव इतना अधिक है कि यह पिघल नहीं पाता।"], "#fff3c4", [0, 0.02, 0.24], ball([0, 0, 0], 0.235), { skin: "glow", weight: 0.6 }),
  ],
};

/* ---------- volcano ---------- */
const slope = (t: number): [number, number] => { const r = 0.16 + 0.92 * t; return [r, 0.52 - 0.98 * Math.pow(t, 0.62)]; };
const onSlope = (a: number, wander: number) => (t: number): V3 => { const [r, y] = slope(t * 0.86), b = a + Math.sin(t * 7 + a) * wander; return [Math.cos(b) * r, y + 0.015, Math.sin(b) * r]; };
const volcano: Model = {
  id: "volcano", subject: "Earth", topic: "How a volcano erupts", name: ["Volcano", "ज्वालामुखी"], words: /volcan|lava|magma|erupt|ज्वालामुखी/i, view: [0.5, 0.24], still: true, size: 0.84, cutFrom: [0, 0, 1],
  line: ["Melted rock rises because it is lighter than the rock around it", "पिघली चट्टान ऊपर उठती है, क्योंकि वह आसपास की चट्टान से हल्की होती है"], open: ["Cut it open", "काटकर देखें"],
  parts: [
    P(["Cone", "शंकु"], ["Built up by layer after layer of old lava and ash.", "पुराने लावा और राख की परत पर परत जमने से बना है।"], "#a9786a", [0.66, 0.02, 0.2], join([lathe(slope, 0.045), lathe((t) => [1.08, -0.46 - 0.5 * t]),
      (u, v) => { const x = (u - 0.5) * 2.16, r = Math.max(0, (Math.abs(x) - 0.16) / 0.92), top = 0.52 - 0.98 * Math.pow(r, 0.62); return [x, -0.96 + (top + 0.96) * v, -0.03, 0, 0, 1, u]; }], [4, 1, 3]), { skin: "rock", weight: 3.6, cut: true }),
    P(["Rock layers", "चट्टान की परतें"], ["Each band is one past eruption, the oldest at the bottom.", "हर पट्टी एक पुराना विस्फोट है, सबसे पुरानी सबसे नीचे।"], "#7a5a78", [-0.62, -0.4, 0], join([0, 1, 2, 3, 4].map((k) => tube((t: number): V3 => { const x = -1.04 + t * 2.08, r = Math.min(1, Math.max(0.0001, (Math.abs(x) - 0.16) / 0.92)); return [x, Math.min(0.4, 0.52 - 0.98 * Math.pow(r, 0.62)) - 0.1 - k * 0.11 * (1 + 0.6 * (1 - r)), -0.02]; }, 0.018))), { skin: "rock", weight: 0.9 }),
    P(["Magma chamber", "मैग्मा कक्ष"], ["A pocket of melted rock, often several kilometres down.", "पिघली चट्टान का भंडार, अक्सर कई किलोमीटर नीचे।"], "#ff7a1f", [0.34, -0.8, 0.1], ball([0, -0.82, 0], [0.44, 0.17, 0.3], { bump: 0.08 }), { skin: "lava", weight: 1.3, pose: (t) => ({ size: 1 + 0.012 * Math.sin(t * 2) }) }),
    P(["Vent", "निकास नली"], ["The pipe that magma climbs. Gas bubbles push it up, as in a shaken bottle.", "वह नली जिससे मैग्मा ऊपर चढ़ता है। गैस के बुलबुले इसे धकेलते हैं, जैसे हिलाई हुई बोतल में।"], GOLD, [0.02, -0.16, 0.1], tube(through([[0, -0.74, 0], [0.02, -0.3, 0], [-0.02, 0.1, 0], [0, 0.5, 0]]), (t) => 0.06 + 0.05 * t * t), { skin: "lava", weight: 0.8, flow: [0.6, 1.4] }),
    P(["Lava", "लावा"], ["Magma that has reached the surface, at 700 to 1,200 °C.", "सतह पर पहुँचा मैग्मा, 700 से 1,200 °C पर।"], RED, [-0.5, 0.1, 0.42], join([0.6, 1.7, 2.5, 3.6, 4.9].map((a, i) => tube(onSlope(a, 0.14), (t) => 0.05 * (1 - 0.5 * t) * (1 + (i % 2) * 0.4)))), { skin: "lava", weight: 1.1, flow: [0.35, 1.6], cut: true }),
    P(["Ash cloud", "राख का बादल"], ["Tiny bits of broken rock and glass, light enough to cross countries.", "टूटी चट्टान और काँच के महीन कण, इतने हल्के कि देशों को पार कर जाएँ।"], SLATE, [0.3, 0.98, 0.1], join(Array.from({ length: 11 }, (_, i) => { const k = i / 10; return ball([Math.sin(i * 2.4) * 0.26 * k + 0.05 * k, 0.6 + k * 0.52, Math.cos(i * 2.4) * 0.22 * k], 0.09 + k * 0.15, { bump: 0.14, rough: 6, seed: i }); }), Array.from({ length: 11 }, (_, i) => 1 + Math.floor(i / 3))), { skin: "smoke", weight: 1.6, pose: (t) => ({ at: [0, 0.015 * Math.sin(t * 0.8), 0], turn: [[0, 1, 0], t * 0.12] }) }),
  ],
};

/* ---------- solar system: sizes and gaps are squeezed to fit, the years are to scale ---------- */
/** Turning about an axis that leans, as one turn. */
const leaning = (lean: number, spin: number): [V3, number] => { const [a, b] = [lean / 2, spin / 2], w = Math.cos(a) * Math.cos(b); return [[Math.sin(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b)], 2 * Math.acos(Math.max(-1, Math.min(1, w)))]; };
const LEAN: Record<string, number> = { earth: 0.41, mars: 0.44, jupiter: 0.05, saturn: 0.47, uranus: 1.71, neptune: 0.49 }; // radians
const orbit = (r: number, years: number, start: number, lean = 0) => (t: number, lab: number): Pose => { const a = start + (t * (0.05 + lab * 0.9)) / years; return { at: [Math.cos(a) * r, 0, -Math.sin(a) * r], turn: leaning(lean, t * 0.35) }; };
const round = (r: number): Shape => weave(ball([0, 0, 0], r), { grid: [40, 80] });
const planet = (name: Two, fact: Two, colour: string, r: number, size: number, years: number, start: number, map: string, extra?: Shape) => P(name, fact, colour, [0, size + 0.03, 0], extra ? join([round(size), extra], [3, 2]) : round(size), { weight: 0.28 + size * 5, pose: orbit(r, years, start, LEAN[map]), skin: "planet", map: `/planets/${map}.webp`, near: size });
const RINGS = [0.3, 0.4, 0.52, 0.64, 0.86, 1.1, 1.31, 1.47];
const solar: Model = {
  id: "solar", subject: "Physics", topic: "The solar system", name: ["Solar system", "सौर मंडल"], words: /solar|planet|\bsun\b|orbit|space|astronom|jupiter|saturn|सौर|ग्रह|सूर्य/i, view: [0.3, 0.42], size: 0.93, night: true, paper: "#0a0e1a",
  line: ["Everything you see here is falling around the Sun", "यहाँ जो कुछ दिखता है, वह सूर्य के चारों ओर गिर रहा है"],
  lab: { label: ["Speed of time", "समय की गति"], low: ["Slow", "धीमी"], high: ["Fast", "तेज़"], start: 0.3 },
  note: ["The years are to scale. Sizes and distances are squeezed so that everything fits. Planet surfaces: Solar System Scope, CC BY 4.0.", "वर्षों का अनुपात सही है। आकार और दूरियाँ छोटी की गई हैं, ताकि सब समा जाए। ग्रहों की सतहें: Solar System Scope, CC BY 4.0."],
  parts: [
    P(["The Sun", "सूर्य"], ["A star. It holds 99.8% of all the mass in the solar system.", "एक तारा। सौर मंडल का 99.8% द्रव्यमान इसी में है।"], GOLD, [0, 0.2, 0], round(0.19), { weight: 1.5, skin: "star", map: "/planets/sun.webp", near: 0.19, pose: (t) => ({ turn: [[0, 1, 0], t * 0.2] }) }),
    planet(["Mercury", "बुध"], ["The smallest planet, and the fastest: one year takes 88 days.", "सबसे छोटा और सबसे तेज़ ग्रह: एक वर्ष केवल 88 दिन का।"], BONE, RINGS[0], 0.026, 0.24, 1, "mercury"),
    planet(["Venus", "शुक्र"], ["The hottest planet, about 465 °C, because its thick air traps heat.", "सबसे गर्म ग्रह, लगभग 465 °C, क्योंकि इसकी घनी हवा गर्मी रोक लेती है।"], ORANGE, RINGS[1], 0.043, 0.62, 3.4, "venus"),
    planet(["Earth", "पृथ्वी"], ["The only place we know of with life, and with liquid seas on its surface.", "एकमात्र ज्ञात जगह जहाँ जीवन है, और सतह पर तरल समुद्र हैं।"], BLUE, RINGS[2], 0.046, 1, 5, "earth"),
    planet(["Mars", "मंगल"], ["Red because its dust is full of rust.", "लाल, क्योंकि इसकी धूल में ज़ंग भरा है।"], RED, RINGS[3], 0.035, 1.88, 0.4, "mars"),
    planet(["Jupiter", "बृहस्पति"], ["The biggest: more than 1,300 Earths would fit inside.", "सबसे बड़ा: इसमें 1,300 से ज़्यादा पृथ्वियाँ समा सकती हैं।"], "#e8b48a", RINGS[4], 0.115, 11.9, 2.5, "jupiter"),
    planet(["Saturn", "शनि"], ["Its rings are pieces of ice and rock, most of them smaller than a house.", "इसके वलय बर्फ़ और चट्टान के टुकड़े हैं, ज़्यादातर एक घर से छोटे।"], "#f3d58a", RINGS[5], 0.092, 29.5, 5.6, "saturn", weave((u, v) => { const r = 0.092 * (1.22 + 1.05 * u), a = v * TAU; return [Math.cos(a) * r, 0, Math.sin(a) * r, 0, 1, 0, u]; }, { grid: [2, 160], skin: "rings" })),
    planet(["Uranus", "अरुण"], ["It spins lying on its side.", "यह करवट लेकर घूमता है।"], SEA, RINGS[6], 0.068, 84, 1.3, "uranus"),
    planet(["Neptune", "वरुण"], ["The farthest planet. One year there is 165 of ours.", "सबसे दूर का ग्रह। वहाँ का एक वर्ष हमारे 165 वर्षों के बराबर है।"], "#5f74ff", RINGS[7], 0.066, 165, 3.9, "neptune"),
    P(["Orbits", "कक्षाएँ"], ["The Sun's gravity bends each planet's path into a loop.", "सूर्य का गुरुत्वाकर्षण हर ग्रह के रास्ते को मोड़कर घेरा बना देता है।"], "#7f8ab8", [-1.47, 0, 0], join(RINGS.map((r) => weave(tube((t: number): V3 => [Math.cos(t * TAU) * r, 0, Math.sin(t * TAU) * r], 0.0016), { grid: [160, 5] })), [2, 3, 4, 5, 6, 8, 9, 10]), { weight: 1.3, skin: "glow" }),
    P(["Asteroid belt", "क्षुद्रग्रह पट्टी"], ["Leftover rocks between Mars and Jupiter that never became a planet.", "मंगल और बृहस्पति के बीच बची चट्टानें, जो कभी ग्रह नहीं बन पाईं।"], SLATE, [0.74, 0.05, 0], weave((u, v, w) => { const r = 0.69 + 0.055 * u, a = v * TAU; return [Math.cos(a) * r, (w - 0.5) * 0.03, Math.sin(a) * r, 0, 0.8, 0.6, u]; }, { loose: true }), { weight: 0.07, pose: (t, lab) => ({ turn: [[0, 1, 0], (t * (0.05 + lab * 0.9)) / 4.6] }) }),
  ],
};

/* ---------- atom ---------- */
const NUC = Array.from({ length: 12 }, (_, i) => spread(i, 12).map((v) => v * 0.175) as V3);
const electron = (r: number, n: number, tilt: V3, speed: number) => ({ shape: join(Array.from({ length: n }, (_, i) => ball([Math.cos((i * TAU) / n) * r, 0, Math.sin((i * TAU) / n) * r], 0.052))), tilt, speed });
const spinAbout = (tilt: V3, speed: number) => (t: number): Pose => ({ turn: [tilt, t * speed] });
const ring = (r: number): Shape => tube((t) => [Math.cos(t * TAU) * r, 0, Math.sin(t * TAU) * r], 0.005);
const atom: Model = {
  id: "atom", subject: "Physics", topic: "The structure of the atom", name: ["Carbon atom", "कार्बन परमाणु"], words: /atom|electron|proton|neutron|shell|bohr|परमाणु|इलेक्ट्रॉन/i, view: [0.4, 0.5], size: 1,
  line: ["Almost all of it is empty space", "इसका लगभग सारा भाग खाली जगह है"], open: ["Open the nucleus", "नाभिक खोलें"],
  note: ["This is Bohr's picture, the one school uses. Real electrons are spread out like clouds.", "यह बोर का चित्र है, जो स्कूल में पढ़ाया जाता है। असल में इलेक्ट्रॉन बादल की तरह फैले होते हैं।"],
  parts: [
    P(["Protons", "प्रोटॉन"], ["Six, each with a positive charge. This number is what makes it carbon.", "छह, हर एक पर धन आवेश। यही संख्या इसे कार्बन बनाती है।"], RED, [0.12, 0.26, 0.1], join(NUC.filter((_, i) => i % 2 === 0).map((c) => ball(c, 0.1))), { weight: 1.6, out: [-0.24, 0.1, 0.1], pose: (t) => ({ turn: [[0.3, 1, 0], t * 0.3] }) }),
    P(["Neutrons", "न्यूट्रॉन"], ["Six, with no charge. They help hold the nucleus together.", "छह, बिना आवेश के। ये नाभिक को जोड़े रखने में मदद करते हैं।"], SLATE, [-0.14, -0.26, 0.1], join(NUC.filter((_, i) => i % 2).map((c) => ball(c, 0.1))), { weight: 1.6, out: [0.24, -0.1, -0.1], pose: (t) => ({ turn: [[0.3, 1, 0], t * 0.3] }) }),
    P(["Inner electrons", "भीतरी इलेक्ट्रॉन"], ["The first shell is full with two.", "पहला कोश दो इलेक्ट्रॉन से भर जाता है।"], SEA, [0.52, 0.1, 0], electron(0.52, 2, [0, 1, 0], 1).shape, { weight: 0.5, pose: spinAbout([0, 1, 0], 1.3) }),
    P(["Outer electrons", "बाहरी इलेक्ट्रॉन"], ["Four in the outer shell, with room for four more. That is why carbon makes so many compounds.", "बाहरी कोश में चार, और चार के लिए जगह। इसीलिए कार्बन इतने सारे यौगिक बनाता है।"], GOLD, [-0.98, 0.1, 0], electron(0.98, 4, [0, 1, 0], 1).shape, { weight: 0.8, pose: spinAbout([0, 1, 0], 0.7) }),
    P(["Shells", "कोश"], ["The energy levels electrons can have. Nothing in between is allowed.", "वे ऊर्जा स्तर जिनमें इलेक्ट्रॉन रह सकते हैं। इनके बीच में नहीं।"], "#7d88c9", [0, 0, 0.98], join([ring(0.52), ring(0.98)], [1, 2]), { skin: "glow", weight: 0.7 }),
  ],
};

/* ---------- bar magnet ---------- */
const line3 = (size: number, turn: number) => (t: number): V3 => { const a = 0.2 + t * (Math.PI - 0.4), r = size * Math.sin(a) ** 2, y = Math.cos(a) * r, x = Math.sin(a) * r + 0.1; return [Math.cos(turn) * x, y * 1.15, Math.sin(turn) * x]; };
const block = (y0: number, y1: number, r: number): Shape => weave((u, v, w) => { const f = Math.floor(w * 5), a = (u - 0.5) * 2 * r, y = y0 + (y1 - y0) * v; return f === 4 ? [a, y1 > 0 ? y1 : y0, (v - 0.5) * 2 * r, 0, y1 > 0 ? 1 : -1, 0, u] : f === 0 ? [a, y, r, 0, 0, 1, u] : f === 1 ? [a, y, -r, 0, 0, -1, u] : f === 2 ? [r, y, a, 1, 0, 0, u] : [-r, y, a, -1, 0, 0, u]; }, { faces: [0.1, 0.3, 0.5, 0.7, 0.9], grid: [1, 1] });
const magnet: Model = {
  id: "magnet", subject: "Physics", topic: "Magnetic field of a bar magnet", name: ["Bar magnet", "छड़ चुंबक"], words: /magnet|compass|field line|चुंबक/i, view: [0.4, 0.22], size: 0.98,
  line: ["Cut it in half and you get two magnets, never a single pole", "आधा काटने पर दो चुंबक मिलते हैं, अकेला ध्रुव कभी नहीं"], open: ["Break it in half", "आधा तोड़ें"],
  parts: [
    P(["North pole", "उत्तरी ध्रुव"], ["Outside the magnet, field lines come out here.", "चुंबक के बाहर क्षेत्र रेखाएँ यहाँ से निकलती हैं।"], RED, [0, 0.44, 0.13], block(0.01, 0.42, 0.13), { skin: "metal", weight: 1.1, out: [0, 0.2, 0] }),
    P(["South pole", "दक्षिणी ध्रुव"], ["The lines go back in here. Opposite poles attract, like poles repel.", "रेखाएँ यहाँ वापस जाती हैं। विपरीत ध्रुव खींचते हैं, समान ध्रुव धकेलते हैं।"], BLUE, [0, -0.44, 0.13], block(-0.42, -0.01, 0.13), { skin: "metal", weight: 1.1, out: [0, -0.2, 0] }),
    P(["Strong field", "प्रबल क्षेत्र"], ["Where the lines are close together, the pull is strong.", "जहाँ रेखाएँ पास-पास हैं, वहाँ खिंचाव ज़्यादा है।"], GOLD, [0.4, 0.26, 0.2], join(Array.from({ length: 8 }, (_, i) => tube(line3(0.42, (i * TAU) / 8), 0.007))), { skin: "glow", weight: 0.9, flow: [0.35, 1.5] }),
    P(["Weak field", "दुर्बल क्षेत्र"], ["Farther out, the lines spread apart and the pull fades.", "दूर जाने पर रेखाएँ फैल जाती हैं और खिंचाव घटता है।"], SEA, [0.98, 0.2, 0], join([...Array.from({ length: 10 }, (_, i) => tube(line3(0.7, (i * TAU) / 10 + 0.2), 0.006)), ...Array.from({ length: 12 }, (_, i) => tube(line3(1, (i * TAU) / 12), 0.0055))], [...Array(10).fill(2), ...Array(12).fill(3)]), { skin: "glow", weight: 2.1, flow: [0.25, 1.5] }),
  ],
};

/* ---------- light as a wave: the slider runs through the colours ---------- */
const HUES: [number, string, Two][] = [[0, "#ff4545", ["Red", "लाल"]], [0.2, "#ff9a3d", ["Orange", "नारंगी"]], [0.35, "#ffe04d", ["Yellow", "पीला"]], [0.55, "#5fe06b", ["Green", "हरा"]], [0.75, "#4aa3ff", ["Blue", "नीला"]], [1, "#a05cff", ["Violet", "बैंगनी"]]];
const hue = (v: number) => { const i = Math.max(1, HUES.findIndex(([k]) => v <= k)), [a, ca] = HUES[i - 1], [b, cb] = HUES[i], f = (v - a) / (b - a), n = (c: string, j: number) => parseInt(c.slice(j, j + 2), 16); return "#" + [1, 3, 5].map((j) => Math.round(n(ca, j) + (n(cb, j) - n(ca, j)) * f).toString(16).padStart(2, "0")).join(""); };
const arrows = (axis: 1 | 2): Shape => join([ // the crest line, and the arrows that reach up to it
  weave((u, v) => { const a = v * TAU, x = -1.3 + 2.6 * u; return [x, Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0, Math.cos(a), Math.sin(a), 1]; }, { grid: [180, 10] }),
  weave((u, v, w) => { const x = -1.3 + (Math.floor(w * 40) / 39) * 2.6, a = v * TAU; return [x + Math.cos(a) * 0.005, axis === 2 ? Math.sin(a) * 0.005 : 0, axis === 1 ? Math.sin(a) * 0.005 : 0, Math.cos(a), axis === 2 ? Math.sin(a) : 0.3, axis === 1 ? Math.sin(a) : 0.6, u]; }, { faces: Array.from({ length: 40 }, (_, i) => (i + 0.5) / 40), grid: [2, 7] }),
], [3, 5]);
const light: Model = {
  id: "light", subject: "Physics", topic: "Light as an electromagnetic wave", name: ["A ray of light", "प्रकाश की किरण"], words: /\blight|wave|electromagnet|spectrum|colou?r|wavelength|प्रकाश|तरंग/i, view: [0.55, 0.3], still: true, size: 1.02,
  line: ["Electricity and magnetism travelling together, at 300,000 km a second", "विद्युत और चुंबकत्व, साथ-साथ, 3 लाख किमी प्रति सेकंड की गति से"],
  lab: { label: ["Colour", "रंग"], low: ["Longer wave", "लंबी तरंग"], high: ["Shorter wave", "छोटी तरंग"], start: 0.55, read: (v) => { const h = HUES.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a)), nm = Math.round(700 - v * 300); return [`${h[2][0]}, ${nm} nm`, `${h[2][1]}, ${nm} nm`]; } },
  parts: [
    P(["Electric field", "विद्युत क्षेत्र"], ["This part pushes on charges. It makes the cells in your eye respond.", "यह भाग आवेशों को धकेलता है। इसी से आँख की कोशिकाएँ प्रतिक्रिया करती हैं।"], LEAF, [-0.6, 0.46, 0], arrows(1), { skin: "glow", weight: 2, wave: 1, tint: hue }),
    P(["Magnetic field", "चुंबकीय क्षेत्र"], ["Always at a right angle to the electric field, rising and falling with it.", "हमेशा विद्युत क्षेत्र से समकोण पर, उसी के साथ बढ़ता-घटता।"], BONE, [0.5, 0, 0.48], arrows(2), { skin: "glow", weight: 1.7, wave: 2 }),
    P(["Direction of travel", "चलने की दिशा"], ["Light needs nothing to travel through, so it can cross empty space.", "प्रकाश को चलने के लिए किसी माध्यम की ज़रूरत नहीं, इसलिए वह ख़ाली अंतरिक्ष पार कर लेता है।"], "#8d97d8", [1.36, 0.02, 0], join([rod([-1.36, 0, 0], [1.42, 0, 0], 0.008), (u, v) => { const a = v * TAU, r = 0.05 * (1 - u); return [1.42 + u * 0.14, Math.cos(a) * r, Math.sin(a) * r, 0.3, Math.cos(a), Math.sin(a), 1]; }], [3, 1]), { skin: "glow", weight: 0.5, flow: [0.7, 1] }),
  ],
};

/* ---------- salt ---------- */
const GRID = Array.from({ length: 64 }, (_, i) => [i % 4, Math.floor(i / 4) % 4, Math.floor(i / 16)]), spot = (g: number[]) => g.map((v) => (v - 1.5) * 0.4) as V3;
const salt: Model = {
  id: "salt", subject: "Chemistry", topic: "Ionic bonding in sodium chloride", name: ["Salt crystal", "नमक का क्रिस्टल"], words: /salt|ionic|\bion|sodium|chlor|crystal|नमक|आयन|क्रिस्टल/i, view: [0.55, 0.42], size: 0.9,
  line: ["A metal that burns in water and a poison gas, joined into something you eat", "पानी में जल उठने वाली धातु और ज़हरीली गैस, मिलकर खाने की चीज़ बन गए"], open: ["Pull the ions apart", "आयन अलग करें"],
  parts: [
    P(["Sodium ion (Na⁺)", "सोडियम आयन (Na⁺)"], ["Gave away one electron, so it is positive, and smaller than before.", "एक इलेक्ट्रॉन दे चुका है, इसलिए धनात्मक है और पहले से छोटा भी।"], GOLD, [0.6, 0.72, 0.6], join(GRID.filter((g) => (g[0] + g[1] + g[2]) % 2).map((g) => ball(spot(g), 0.115))), { weight: 1.3, out: [0.3, 0.34, 0.3] }),
    P(["Chloride ion (Cl⁻)", "क्लोराइड आयन (Cl⁻)"], ["Took that electron, so it is negative, and bigger.", "उसने वह इलेक्ट्रॉन ले लिया, इसलिए ऋणात्मक है और बड़ा भी।"], LEAF, [-0.6, 0.8, 0.6], join(GRID.filter((g) => (g[0] + g[1] + g[2]) % 2 === 0).map((g) => ball(spot(g), 0.185))), { weight: 2.4, out: [-0.12, -0.16, -0.12] }),
    P(["Ionic bond", "आयनिक बंध"], ["Opposite charges pull on each other in every direction. That is why salt melts only at 801 °C.", "विपरीत आवेश हर दिशा में एक-दूसरे को खींचते हैं। इसीलिए नमक 801 °C पर ही पिघलता है।"], "#b7a3e6", [0, -0.72, 0.6], join(GRID.flatMap((g) => [0, 1, 2].filter((j) => g[j] < 3).map((j) => { const b = [...g]; b[j]++; return rod(spot(g), spot(b), 0.014); }))), { skin: "glow", weight: 0.9, out: [0, 0, 0] }),
  ],
};

/* ---------- water ---------- */
const MOLS: { o: V3; h: [V3, V3] }[] = ([[[0, 0, 0], [1, 0.5, 0.3], [-1, 0.5, 0.2]], [[-0.02, 0.74, -0.36], [0.9, 0.5, 0.2], [-0.6, 0.8, 0.4]], [[0.74, -0.32, 0.36], [0.9, -0.6, 0.2], [0.2, 1, 0.5]], [[-0.76, -0.36, 0.3], [-0.9, -0.5, 0.3], [-0.1, 1, 0.4]], [[0.04, -0.78, -0.2], [0.9, -0.4, -0.3], [-0.9, -0.4, 0.1]]] as [V3, V3, V3][])
  .map(([o, a, b]) => { const x = unit(a), side = unit(add(b, x, -(b[0] * x[0] + b[1] * x[1] + b[2] * x[2]))), g = (104.5 * Math.PI) / 180; return { o, h: [add(o, x, 0.27), add(o, [0, 1, 2].map((j) => x[j] * Math.cos(g) + side[j] * Math.sin(g)) as V3, 0.27)] as [V3, V3] }; });
const water: Model = {
  id: "water", subject: "Chemistry", topic: "Water molecules and hydrogen bonds", name: ["Water", "पानी"], words: /water|h2o|hydrogen bond|molecule|covalent|जल|पानी|अणु/i, view: [0.3, 0.2], size: 0.96,
  line: ["Weak bonds between its molecules give water its surface tension and high boiling point", "अणुओं के बीच के हल्के बंध पानी को पृष्ठ तनाव और ऊँचा क्वथनांक देते हैं"],
  parts: [
    P(["Oxygen", "ऑक्सीजन"], ["It pulls the shared electrons closer, so its side is slightly negative.", "यह साझे इलेक्ट्रॉनों को अपनी ओर खींचता है, इसलिए इसका सिरा थोड़ा ऋणात्मक है।"], RED, [0, -0.06, 0.22], join(MOLS.map((m) => ball(m.o, 0.21))), { weight: 2 }),
    P(["Hydrogen", "हाइड्रोजन"], ["Two to each oxygen, 104.5° apart. Their side is slightly positive.", "हर ऑक्सीजन के साथ दो, 104.5° के कोण पर। इनका सिरा थोड़ा धनात्मक है।"], BONE, [0.34, 0.16, 0.12], join(MOLS.flatMap((m) => m.h.map((h) => ball(h, 0.13)))), { weight: 1.5 }),
    P(["Hydrogen bonds", "हाइड्रोजन बंध"], ["Weak pulls between molecules. They make water boil at 100 °C, high for such a small molecule.", "अणुओं के बीच हल्का खिंचाव। इसी से पानी 100 °C पर उबलता है, जो इतने छोटे अणु के लिए बहुत है।"], SEA, [-0.36, -0.1, 0.24],
      join(([[0, 1], [0, 2], [0, 3], [0, 4], [2, 4], [3, 4]] as const).flatMap(([a, b]) => { const p = MOLS[a].o, d = add(MOLS[b].o, p, -1); return [0.36, 0.45, 0.54, 0.63].map((t) => ball(add(p, d, t), 0.021)); })), { weight: 0.45 }),
  ],
};

/* ---------- neural network ---------- */
const LAYERS = [4, 6, 6, 3], node = (l: number, i: number): V3 => { const n = LAYERS[l], a = (i / n) * TAU + l * 0.5; return [-0.96 + l * 0.64, Math.cos(a) * (n > 4 ? 0.62 : 0.44), Math.sin(a) * (n > 4 ? 0.62 : 0.44)]; };
const nodes = (l: number, r: number) => join(LAYERS[l] ? Array.from({ length: LAYERS[l] }, (_, i) => ball(node(l, i), r)) : []);
const network: Model = {
  id: "network", subject: "Computing", topic: "How a neural network learns", name: ["Neural network", "न्यूरल नेटवर्क"], words: /neural net|machine learning|deep learning|\bai\b|artificial int|न्यूरल|मशीन लर्निंग/i, view: [0.5, 0.24], still: true, size: 0.98,
  line: ["Many simple sums in a row, which together can recognise a face", "एक के बाद एक आसान गणनाएँ, जो मिलकर चेहरा पहचान सकती हैं"], open: ["Pull the layers apart", "परतें अलग करें"],
  parts: [
    P(["Input layer", "इनपुट परत"], ["The question goes in here as numbers, such as the brightness of each pixel.", "प्रश्न यहाँ संख्याओं के रूप में आता है, जैसे हर पिक्सेल की चमक।"], SEA, [-0.96, 0.6, 0], nodes(0, 0.1), { weight: 1.1, out: [-0.3, 0, 0] }),
    P(["Hidden layers", "छिपी परतें"], ["Each neuron adds up what it receives and passes on a new number.", "हर न्यूरॉन मिली संख्याओं को जोड़कर एक नई संख्या आगे भेजता है।"], VIOLET, [-0.02, 0.82, 0], join([nodes(1, 0.105), nodes(2, 0.105)]), { weight: 2.2 }),
    P(["Output layer", "आउटपुट परत"], ["The answer comes out as chances, such as 92% cat.", "उत्तर संभावना के रूप में निकलता है, जैसे 92% बिल्ली।"], GOLD, [0.96, 0.6, 0], nodes(3, 0.115), { weight: 1, out: [0.3, 0, 0] }),
    P(["Weights", "भार"], ["The strength of each link. Learning means nudging these after every mistake.", "हर जोड़ की ताक़त। सीखने का मतलब है हर ग़लती के बाद इन्हें थोड़ा बदलना।"], "#5f86a8", [0.32, -0.62, 0], join([0, 1, 2].flatMap((l) => Array.from({ length: LAYERS[l] * LAYERS[l + 1] }, (_, k) => tube((t: number) => { const a = node(l, k % LAYERS[l]), b = node(l + 1, Math.floor(k / LAYERS[l])); return add(a, add(b, a, -1), t); }, 0.004)))), { skin: "glow", weight: 2, flow: [0.3, 0.45] }),
  ],
};

export const MODELS: Model[] = [heart, cell, solar, dna, earth, neuron, eye, volcano, atom, light, magnet, salt, water, network];
export const modelById = (id: string) => MODELS.find((m) => m.id === id);
/** The model for a lesson or scene name, if there is one. The more of the name it explains, the better the match. */
export function modelFor(...texts: string[]): Model | undefined {
  for (const text of texts) { const hit = MODELS.map((m) => ({ m, at: text.match(m.words) })).filter((x) => x.at).sort((a, b) => b.at![0].length - a.at![0].length)[0]; if (hit) return hit.m; }
}
/** The model a lesson uses as a picture, and where each part it teaches sits in that model. */
export function lessonModel(v: { id: string; parts: { name: string }[] }) {
  const model = modelById(v.id);
  return model && { model, at: v.parts.map((p) => model.parts.findIndex((q) => q.name[0] === p.name)) };
}
export const say = (two: Two, hi: boolean) => two[hi ? 1 : 0];
