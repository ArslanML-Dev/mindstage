import type { Lang } from "./language";

/**
 * The two-minute check: what a child can read or work out, found by going up or down four steps from the third one.
 * The steps and the pass rules are those of the ASER survey (asercentre.org). The answer is a group to sit with, not a mark.
 */
export type Skill = "reading" | "numbers";
export type Two = [en: string, hi: string];
export type Texts = { letters: string[]; words: string[]; paragraph: string[]; story: string[] };
export type Card = { kind: "pick"; items: string[] } | { kind: "text"; lines: string[] } | { kind: "sums"; items: string[]; answers: string[] };

export const TEXTS: Partial<Record<Lang, Texts[]>> = {
  en: [
    { letters: ["a", "m", "s", "t", "e", "r", "n", "g", "h", "k"], words: ["cat", "sun", "red", "hat", "big", "pot", "leg", "cup", "fan", "dog"],
      paragraph: ["Meena has a cow.", "The cow is white.", "It eats green grass.", "It gives us milk."],
      story: ["There was an old well near Ravi's house.", "In summer its water dried up.", "People walked a long way to bring water.", "Ravi called all his friends.", "They dug a big pit near the well.", "The rain filled the pit with water.", "After some days the well had water again.", "Now everyone is happy."] },
    { letters: ["b", "o", "d", "i", "p", "l", "u", "f", "c", "w"], words: ["bat", "hen", "pin", "box", "wet", "bus", "man", "lid", "mud", "top"],
      paragraph: ["It is a hot day.", "Raju plays in the sun.", "His mother calls him.", "He drinks cold water."],
      story: ["Seema found a small puppy on the road.", "Its leg was hurt.", "She took it home in her arms.", "She tied a cloth on its leg and gave it milk.", "Every day the puppy walked a little more.", "One day it went with Seema to her school.", "Now they play together every evening."] },
  ],
  hi: [
    { letters: ["क", "म", "न", "प", "स", "र", "ब", "ल", "ग", "त"], words: ["घर", "जल", "फल", "नाक", "बस", "आम", "दूध", "गाय", "रात", "मोर"],
      paragraph: ["मीना के पास एक गाय है।", "गाय का रंग सफ़ेद है।", "वह हरी घास खाती है।", "वह रोज़ दूध देती है।"],
      story: ["रवि के घर के पास एक पुराना कुआँ था।", "गर्मी में उसका पानी सूख गया।", "गाँव के लोग दूर से पानी लाते थे।", "रवि ने अपने सब दोस्तों को बुलाया।", "सबने मिलकर कुएँ के पास एक गड्ढा खोदा।", "बारिश का पानी उस गड्ढे में भर गया।", "कुछ दिन बाद कुएँ में फिर पानी आ गया।", "अब सब लोग बहुत खुश हैं।"] },
    { letters: ["ख", "च", "ज", "ट", "द", "ह", "व", "य", "भ", "श"], words: ["कल", "मन", "हाथ", "बाल", "चाय", "तारा", "नदी", "फूल", "दाल", "पानी"],
      paragraph: ["आज बहुत गर्मी है।", "राजू बाहर खेल रहा है।", "माँ ने उसे घर बुलाया।", "राजू ने ठंडा पानी पिया।"],
      story: ["सीमा को सड़क पर एक छोटा पिल्ला मिला।", "उसके पैर में चोट लगी थी।", "सीमा उसे उठाकर घर ले आई।", "उसने पैर पर पट्टी बाँधी और दूध दिया।", "पिल्ला रोज़ थोड़ा और चलने लगा।", "एक दिन वह सीमा के साथ स्कूल तक गया।", "अब दोनों हर शाम साथ खेलते हैं।"] },
  ],
};

const between = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const some = (n: number, a: number, b: number) => { const got = new Set<number>(); while (got.size < n) got.add(between(a, b)); return [...got].map(String); };
/** Two digits take away two digits, always with a ten to borrow. */
const takeAway = () => { const u = between(0, 7), v = between(u + 1, 9), b = between(1, 6), a = between(b + 1, 9); return [a * 10 + u, b * 10 + v] as const; };

/** What the child sees at a step. Numbers are new each time, so nobody can repeat what the last child said. */
export function cardFor(skill: Skill, step: number, texts: Texts): Card {
  if (skill === "reading") return step < 2 ? { kind: "pick", items: step ? texts.words : texts.letters } : { kind: "text", lines: step === 2 ? texts.paragraph : texts.story };
  if (step === 0) return { kind: "pick", items: some(9, 1, 9) };
  if (step === 1) return { kind: "pick", items: some(10, 11, 99) };
  if (step === 2) { const sums = [takeAway(), takeAway()]; return { kind: "sums", items: sums.map(([a, b]) => `${a} − ${b}`), answers: sums.map(([a, b]) => String(a - b)) }; }
  const d = between(3, 9), q = between(Math.ceil(100 / d), Math.floor(980 / d)), r = between(1, d - 1);
  return { kind: "sums", items: [`${q * d + r} ÷ ${d}`], answers: [`${q}, ${r}`] };
}

/** Up after a yes, down after a no, and finished when the direction turns. `group` is 0 (not yet the first step) to 4 (all of them). */
export type At = { step: number; way: -1 | 0 | 1 };
export const START: At = { step: 2, way: 0 };
export function answer({ step, way }: At, yes: boolean): At | { group: number } {
  if (yes) return way === -1 || step === 3 ? { group: step + 1 } : { step: step + 1, way: 1 };
  return way === 1 || step === 0 ? { group: step } : { step: step - 1, way: -1 };
}

const PICK: Two = ["Ask for any 5. Yes, if 4 of them are right.", "कोई भी 5 पूछें। 4 सही हों तो हाँ।"];
const READ: Two = ["Yes, if it sounds like sentences, with 3 mistakes or fewer.", "वाक्य की तरह पढ़े और 3 या कम ग़लतियाँ हों तो हाँ।"];
export const RULES: Record<Skill, Two[]> = {
  reading: [PICK, PICK, READ, READ],
  numbers: [PICK, PICK, ["On paper. Yes, if both are right. A small slip gets one more try.", "काग़ज़ पर हल करवाएँ। दोनों सही हों तो हाँ। छोटी चूक पर एक मौका और दें।"], ["On paper. Yes, if the answer and what is left over are both right.", "काग़ज़ पर हल करवाएँ। भागफल और शेष दोनों सही हों तो हाँ।"]],
};

/** What each group is called, and three things to do with it that need nothing but the room. */
export const GROUPS: Record<Skill, { name: Two; can: Two; next: Two[] }[]> = {
  reading: [
    { name: ["Sounds", "ध्वनियाँ"], can: ["Doesn't know the letters yet", "अभी अक्षर नहीं पहचानते"], next: [
      ["Say a word and clap once for each part of it. Then find who has a name that starts with the same sound.", "एक शब्द बोलें और उसके हर हिस्से पर ताली बजवाएँ। फिर पूछें, किसका नाम उसी ध्वनि से शुरू होता है।"],
      ["Teach three letters a day. Draw each one big on the floor, walk along it and say its sound.", "रोज़ तीन अक्षर सिखाएँ। ज़मीन पर बड़ा लिखें, बच्चे उस पर चलें और उसकी ध्वनि बोलें।"],
      ["Tell a short story with your hands and face. Let the children tell it back.", "हाव-भाव से एक छोटी कहानी सुनाएँ। फिर बच्चे उसे अपने शब्दों में सुनाएँ।"]] },
    { name: ["Letters", "अक्षर"], can: ["Knows letters, not words", "अक्षर पहचानते हैं, शब्द नहीं पढ़ पाते"], next: [
      ["Write letters on slips of paper. Children join two or three to make a word, and read it.", "पर्चियों पर अक्षर लिखें। बच्चे दो-तीन जोड़कर शब्द बनाएँ और पढ़ें।"],
      ["Change one letter of a word on the board, and ask what it says now.", "बोर्ड पर लिखे शब्द का एक अक्षर बदलें और पूछें, अब यह क्या बना।"],
      ["Write the names of things in the room, and let children put each name where it belongs.", "कमरे की चीज़ों के नाम लिखें। बच्चे हर नाम सही चीज़ के पास रखें।"]] },
    { name: ["Words", "शब्द"], can: ["Reads words, not sentences", "शब्द पढ़ते हैं, वाक्य नहीं"], next: [
      ["Read a short paragraph aloud with your finger under the words. Then read it together, then one by one.", "शब्दों पर उँगली रखकर एक छोटा अनुच्छेद पढ़ें। फिर सब साथ पढ़ें, फिर एक-एक करके।"],
      ["Ask each child for one sentence about today. Write it down, and let the child read it.", "हर बच्चे से आज के बारे में एक वाक्य पूछें। उसे लिखें और बच्चे से पढ़वाएँ।"],
      ["Cut a sentence into words, mix them, and let a pair put it back in order.", "एक वाक्य के शब्द अलग-अलग काटें, मिला दें और दो बच्चे उसे फिर जोड़ें।"]] },
    { name: ["Sentences", "वाक्य"], can: ["Reads a paragraph, not a story", "अनुच्छेद पढ़ते हैं, कहानी नहीं"], next: [
      ["In pairs, read a story one sentence each. The listener says what happened.", "जोड़ी में एक-एक वाक्य करके कहानी पढ़ें। सुनने वाला बताए कि क्या हुआ।"],
      ["Stop before the end of a story, and let each child write the last line.", "कहानी अंत से पहले रोक दें। हर बच्चा आख़िरी पंक्ति ख़ुद लिखे।"],
      ["Underline three hard words in a page. Guess what they mean from the rest of the sentence.", "एक पन्ने पर तीन कठिन शब्द चुनें। बाकी वाक्य से उनका मतलब बूझें।"]] },
    { name: ["Stories", "कहानी"], can: ["Reads a class 2 story", "कक्षा 2 की कहानी पढ़ लेते हैं"], next: [
      ["Let them read a page of the textbook and make three questions for the others.", "पाठ्यपुस्तक का एक पन्ना पढ़कर बाकी बच्चों के लिए तीन प्रश्न बनाएँ।"],
      ["Write half a page about something they saw, then read it to the class.", "देखी हुई किसी बात पर आधा पन्ना लिखें और कक्षा को पढ़कर सुनाएँ।"],
      ["For ten minutes a day, each one helps a child in another group to read.", "रोज़ दस मिनट, हर बच्चा दूसरे समूह के एक बच्चे को पढ़ने में मदद करे।"]] },
  ],
  numbers: [
    { name: ["Counting", "गिनती"], can: ["Doesn't know 1 to 9 yet", "अभी 1 से 9 नहीं पहचानते"], next: [
      ["Count stones, steps and claps aloud. Then put the right number of stones next to each number.", "कंकड़, कदम और तालियाँ बोलकर गिनें। फिर हर अंक के पास उतने ही कंकड़ रखें।"],
      ["Show some fingers for one second, and ask how many there were.", "एक पल के लिए कुछ उँगलियाँ दिखाएँ और पूछें, कितनी थीं।"],
      ["Draw numbers 1 to 9 on the floor. Call one out, and children jump to it.", "ज़मीन पर 1 से 9 लिखें। एक अंक बोलें, बच्चे कूदकर उस पर पहुँचें।"]] },
    { name: ["1 to 9", "1 से 9"], can: ["Knows 1 to 9, not bigger numbers", "1 से 9 पहचानते हैं, बड़ी संख्याएँ नहीं"], next: [
      ["Tie ten sticks into a bundle. Show 34 as three bundles and four sticks, and write it.", "दस तीलियों का एक बंडल बनाएँ। 34 को तीन बंडल और चार तीलियों से दिखाएँ और लिखें।"],
      ["Say a number, and let children build it with bundles. Then turn it round: 34 and 43.", "एक संख्या बोलें, बच्चे उसे बंडलों से बनाएँ। फिर उलटकर देखें: 34 और 43।"],
      ["Count on in tens from any number: 7, 17, 27.", "किसी भी संख्या से दस-दस आगे गिनें: 7, 17, 27।"]] },
    { name: ["Up to 99", "99 तक"], can: ["Reads numbers up to 99, can't subtract with borrowing", "99 तक पहचानते हैं, हासिल वाला घटाव नहीं"], next: [
      ["Take 17 from 42 with bundles: open one bundle to get ten more sticks.", "बंडलों से 42 में से 17 घटाएँ: एक बंडल खोलकर दस तीलियाँ और पाएँ।"],
      ["Play shop with paper money. The buyer pays 50, and the seller works out the change.", "काग़ज़ के पैसों से दुकान खेलें। ग्राहक 50 दे, दुकानदार बाकी पैसे निकाले।"],
      ["Do the same sum with sticks first and on the slate after, side by side.", "वही सवाल पहले तीलियों से, फिर स्लेट पर, साथ-साथ करें।"]] },
    { name: ["Subtraction", "घटाव"], can: ["Subtracts, can't divide yet", "घटाव आता है, भाग नहीं"], next: [
      ["Share 25 stones among 4 children, one at a time. Say how many each has, and what is left.", "25 कंकड़ 4 बच्चों में एक-एक करके बाँटें। बताएँ, हर एक को कितने मिले और कितने बचे।"],
      ["Clap and say the tables of 2, 5 and 10. Then use them to check a division.", "2, 5 और 10 का पहाड़ा ताली के साथ बोलें। फिर उससे भाग की जाँच करें।"],
      ["Tell a story for 84 ÷ 4, and let them make one for 96 ÷ 8.", "84 ÷ 4 पर एक कहानी सुनाएँ, फिर 96 ÷ 8 पर बच्चे ख़ुद बनाएँ।"]] },
    { name: ["Division", "भाग"], can: ["Divides three digits by one", "तीन अंकों में एक अंक का भाग कर लेते हैं"], next: [
      ["Measure the room in steps and in metres. Work out how many mats would cover it.", "कमरे को कदमों और मीटर में नापें। निकालें, कितनी चटाइयाँ उसे ढकेंगी।"],
      ["Bring the price of three things from the market, and work out what 1 of each costs.", "बाज़ार से तीन चीज़ों के दाम लाएँ और हर एक की एक इकाई का दाम निकालें।"],
      ["For ten minutes a day, each one helps a child in another group with sticks and stones.", "रोज़ दस मिनट, हर बच्चा दूसरे समूह के एक बच्चे की तीलियों और कंकड़ों से मदद करे।"]] },
  ],
};
export const COLOURS = ["var(--g-rani)", "var(--g-haldi)", "var(--g-jamun)", "var(--g-mor)", "var(--g-patta)"];

/** One round with a class: how many children are in each group. No names, and nothing leaves the device. */
export type Round = { id: string; at: string; skill: Skill; lang: Lang; cls: number; counts: number[] };
const KEY = "mindstage-rounds", READING = "mindstage-reading";
export const total = (r: Round) => r.counts.reduce((a, b) => a + b, 0);
export function keptRounds(): Round[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((r) => r?.id && GROUPS[r.skill as Skill] && Array.isArray(r.counts) && r.counts.length === 5) : []; } catch { return []; }
}
const put = (all: Round[]) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked: the round lasts for this visit */ } return all; };
export const keepRound = (r: Round) => put([r, ...keptRounds().filter((x) => x.id !== r.id)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40));
export const dropRound = (id: string) => put(keptRounds().filter((r) => r.id !== id));
/** The round before this one with the same class, to see who has moved up. */
export const roundBefore = (r: Round, all: Round[]) => all.find((x) => x.id !== r.id && x.at < r.at && x.skill === r.skill && x.cls === r.cls && (r.skill === "numbers" || x.lang === r.lang) && total(x) > 0);

/** Texts in the other languages are written once by the AI and then stay on the device. */
export function keptTexts(lang: Lang): Texts[] {
  try { const v = JSON.parse(localStorage.getItem(`${READING}-${lang}`) ?? "[]"); return Array.isArray(v) ? v.filter((t) => Array.isArray(t?.story)) : []; } catch { return []; }
}
export const keepTexts = (lang: Lang, texts: Texts[]) => { try { localStorage.setItem(`${READING}-${lang}`, JSON.stringify(texts)); } catch { /* storage blocked */ } };
