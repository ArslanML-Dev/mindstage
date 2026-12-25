import type { Overview, PlanCard, Progress } from "./api";

/** Made-up class data, so anyone can see these pages before they have run a class. Always labelled as a sample. */
const card = (concept: string, reason: PlanCard["reason"], question: string, options: string[], answer_index: number,
  why: string, story: string, analogy: string): PlanCard => ({
  code: "SAMPLE", lesson_id: 0, topic: "Photosynthesis", scene: 0, question: 0, concept, reason, box: 0,
  mcq: { question, options, answer_index, why }, story, analogy,
});

export const SAMPLE_PROGRESS: Progress = {
  name: "Sample student",
  due: [
    card("Limiting factors", "missed", "Light keeps rising but the rate of photosynthesis stays flat. Why?",
      ["The leaf has run out of water", "Carbon dioxide or temperature is now the limit", "Chlorophyll has been used up", "Oxygen blocks the light"], 1,
      "Once light is plentiful, the scarcest other input sets the pace.",
      "Give a plant more light and it works faster, until something else runs short. That scarcest input is the limiting factor.",
      "A kitchen with ten cooks and one stove is as fast as one stove."),
    card("Stomata", "lost", "What happens when stomata close on a hot afternoon?",
      ["More carbon dioxide enters", "Less water is lost, but less carbon dioxide enters", "Photosynthesis speeds up", "Roots stop working"], 1,
      "Closing saves water and shuts out carbon dioxide at the same time.",
      "Stomata are pores under the leaf. Carbon dioxide comes in and water vapour goes out through the same opening.",
      "Shutting a window keeps the cool air in and the fresh air out."),
    card("Light reactions", "due", "What do the light reactions pass on to the Calvin cycle?",
      ["Glucose and oxygen", "ATP and NADPH", "Water and carbon dioxide", "Chlorophyll"], 1,
      "They store the light's energy as ATP and NADPH.",
      "In the thylakoids, light splits water, releases oxygen and charges up ATP and NADPH.",
      "Charging batteries in one room to run a machine in the next."),
  ],
  due_total: 3,
  next_due: null,
  concepts: [
    { concept: "Limiting factors", topic: "Photosynthesis", code: "SAMPLE", status: "shaky", missed: true, lost: false },
    { concept: "Stomata", topic: "Photosynthesis", code: "SAMPLE", status: "shaky", missed: false, lost: true },
    { concept: "Osmosis", topic: "Cell transport", code: "SAMPLE", status: "building", missed: true, lost: false },
    { concept: "Light reactions", topic: "Photosynthesis", code: "SAMPLE", status: "building", missed: false, lost: false },
    { concept: "Cell membrane", topic: "Cell transport", code: "SAMPLE", status: "solid", missed: false, lost: false },
  ],
  lessons: [
    { code: "SAMPLE", title: "Biology 9A", topic: "Cell transport", taught_at: "2026-12-08T05:00:00Z", questions: 8, first_right: 4, now_right: 7 },
    { code: "SAMPLE", title: "Biology 9A", topic: "Photosynthesis", taught_at: "2026-12-15T05:00:00Z", questions: 8, first_right: 5, now_right: 6 },
  ],
};

export const SAMPLE_OVERVIEW: Overview = {
  classes: 2,
  topics: [
    { concept: "Limiting factors", topic: "Photosynthesis", answers: 28, right: 10, lost: 6, revised: 12, before: 4, after: 9,
      classes: [{ code: "SAMPLE", title: "Biology 9A", answers: 15, right: 4, lost: 5 }, { code: "SAMPL2", title: "Biology 9B", answers: 13, right: 6, lost: 1 }] },
    { concept: "Stomata", topic: "Photosynthesis", answers: 28, right: 16, lost: 4, revised: 7, before: 3, after: 6,
      classes: [{ code: "SAMPLE", title: "Biology 9A", answers: 15, right: 8, lost: 3 }, { code: "SAMPL2", title: "Biology 9B", answers: 13, right: 8, lost: 1 }] },
    { concept: "Osmosis", topic: "Cell transport", answers: 15, right: 9, lost: 1, revised: 0, before: 0, after: 0,
      classes: [{ code: "SAMPLE", title: "Biology 9A", answers: 15, right: 9, lost: 1 }] },
  ],
  students: [
    { name: "Meera", status: "help", lessons: 2, answered: 16, right: 5, cards: 16, now_right: 5, lost: 3, revised: 0, weak: ["Limiting factors", "Stomata", "Osmosis"] },
    { name: "Kabir", status: "help", lessons: 1, answered: 8, right: 3, cards: 8, now_right: 3, lost: 1, revised: 0, weak: ["Limiting factors"] },
    { name: "Zoya", status: "watch", lessons: 2, answered: 16, right: 7, cards: 16, now_right: 11, lost: 1, revised: 6, weak: ["Stomata"] },
    { name: "Harpreet", status: "watch", lessons: 1, answered: 8, right: 5, cards: 8, now_right: 5, lost: 1, revised: 0, weak: ["Limiting factors"] },
    ...["Aditi", "Arjun", "Bilal", "Charu", "Dev", "Esha", "Farhan", "Gauri", "Imran", "Ishaan", "Jaya", "Karan", "Lakshmi", "Manav",
      "Nida", "Omkar", "Pooja", "Rehan", "Riya", "Sahil", "Tara", "Uday", "Vani", "Yusuf"].map((name, i) => ({
      name, status: "ok" as const, lessons: 1, answered: 8, right: 6 + (i % 2), cards: 8, now_right: 7 + (i % 2), lost: 0, revised: i % 3 ? 2 : 0, weak: [],
    })),
  ],
  lessons: [
    { code: "SAMPLE", title: "Biology 9A", topic: "Cell transport", taught_at: "2026-12-08T05:00:00Z", students: 15, answers: 120, first_right: 72, now_right: 88, revised: 37 },
    { code: "SAMPLE", title: "Biology 9A", topic: "Photosynthesis", taught_at: "2026-12-15T05:00:00Z", students: 15, answers: 120, first_right: 64, now_right: 75, revised: 26 },
    { code: "SAMPL2", title: "Biology 9B", topic: "Photosynthesis", taught_at: "2026-12-16T05:00:00Z", students: 13, answers: 104, first_right: 67, now_right: 72, revised: 12 },
  ],
};
