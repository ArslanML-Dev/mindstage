import type { Lang } from "./language";

/**
 * The two-minute check: what a child can read or work out, found by going up or down four steps from the third one.
 * The steps and the pass rules are those of the ASER survey (asercentre.org). The answer is a group to sit with, not a mark.
 */
export type Skill = "reading" | "numbers";
export type Two = [en: string, hi: string];
export type Texts = { letters: string[]; words: string[]; paragraph: string[]; story: string[] };
export type Card = { kind: "pick"; items: string[] } | { kind: "text"; lines: string[] } | { kind: "sums"; items: string[]; answers: string[] };

/** Kept in the app, so the check works without internet and every text can be read and corrected here. */
export const TEXTS: Record<Lang, Texts[]> = {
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
  bn: [{ letters: ["ক", "ত", "প", "ব", "ম", "র", "ল", "স", "ন", "জ"], words: ["হাত", "কল", "জল", "ফল", "ঘর", "বন", "পথ", "বল", "মই", "মা"],
    paragraph: ["মীনার একটি গরু আছে।", "গরুটি সাদা।", "সে সবুজ ঘাস খায়।", "সে রোজ দুধ দেয়।"],
    story: ["সীমা পথে একটি ছোট কুকুরছানা পেল।", "তার পায়ে চোট লেগেছিল।", "সীমা তাকে কোলে করে বাড়ি আনল।", "সে পায়ে কাপড় বেঁধে তাকে দুধ দিল।", "কুকুরছানাটি রোজ একটু একটু হাঁটতে লাগল।", "একদিন সে সীমার সাথে স্কুলে গেল।", "এখন তারা রোজ বিকেলে একসাথে খেলে।"] }],
  mr: [{ letters: ["क", "म", "न", "प", "स", "र", "ब", "ल", "ग", "त"], words: ["घर", "नळ", "फळ", "नाक", "बस", "आई", "दूध", "गाय", "रात", "मोर"],
    paragraph: ["मीनाकडे एक गाय आहे.", "गाय पांढरी आहे.", "ती हिरवे गवत खाते.", "ती रोज दूध देते."],
    story: ["सीमाला रस्त्यावर एक छोटे पिल्लू सापडले.", "त्याच्या पायाला जखम झाली होती.", "सीमा त्याला उचलून घरी घेऊन आली.", "तिने पायाला पट्टी बांधली आणि दूध दिले.", "पिल्लू रोज थोडे थोडे चालू लागले.", "एक दिवस ते सीमाबरोबर शाळेत गेले.", "आता ते दोघे रोज संध्याकाळी एकत्र खेळतात."] }],
  te: [{ letters: ["క", "గ", "చ", "జ", "త", "ద", "న", "ప", "మ", "ర"], words: ["తల", "వల", "ఈగ", "ఆవు", "చేప", "మేక", "పాలు", "నీరు", "కాలు", "బడి"],
    paragraph: ["మీనాకు ఒక ఆవు ఉంది.", "ఆవు తెల్లగా ఉంది.", "అది పచ్చ గడ్డి తింటుంది.", "అది రోజూ పాలు ఇస్తుంది."],
    story: ["సీమకు దారిలో ఒక చిన్న కుక్కపిల్ల కనిపించింది.", "దాని కాలికి దెబ్బ తగిలింది.", "సీమ దాన్ని ఎత్తుకుని ఇంటికి తెచ్చింది.", "కాలికి గుడ్డ కట్టి పాలు ఇచ్చింది.", "కుక్కపిల్ల రోజూ కొంచెం కొంచెం నడిచింది.", "ఒక రోజు అది సీమతో బడికి వెళ్ళింది.", "ఇప్పుడు వాళ్ళు రోజూ సాయంత్రం కలిసి ఆడుకుంటారు."] }],
  ta: [{ letters: ["அ", "க", "ச", "ட", "த", "ப", "ந", "ம", "ய", "வ"], words: ["பல்", "கண்", "கை", "கால்", "மரம்", "படம்", "வீடு", "பூனை", "பால்", "மலர்"],
    paragraph: ["மீனாவிடம் ஒரு பசு உள்ளது.", "பசு வெள்ளை நிறம்.", "அது பச்சைப் புல் தின்னும்.", "அது தினமும் பால் தரும்."],
    story: ["சீமா வழியில் ஒரு சிறிய நாய்க்குட்டியைப் பார்த்தாள்.", "அதன் காலில் அடிபட்டிருந்தது.", "சீமா அதை வீட்டுக்குத் தூக்கி வந்தாள்.", "காலில் துணி கட்டி, பால் கொடுத்தாள்.", "நாய்க்குட்டி தினமும் கொஞ்சம் கொஞ்சமாக நடந்தது.", "ஒரு நாள் அது சீமாவுடன் பள்ளிக்குச் சென்றது.", "இப்போது இருவரும் தினமும் மாலையில் சேர்ந்து விளையாடுகிறார்கள்."] }],
  gu: [{ letters: ["ક", "મ", "ન", "પ", "સ", "ર", "બ", "લ", "ગ", "ત"], words: ["ઘર", "નળ", "ફળ", "નાક", "બસ", "મોર", "દૂધ", "ગાય", "રાત", "હાથ"],
    paragraph: ["મીના પાસે એક ગાય છે.", "ગાય સફેદ છે.", "તે લીલું ઘાસ ખાય છે.", "તે રોજ દૂધ આપે છે."],
    story: ["સીમાને રસ્તા પર એક નાનું ગલૂડિયું મળ્યું.", "તેના પગમાં વાગ્યું હતું.", "સીમા તેને ઊંચકીને ઘરે લાવી.", "તેણે પગે પાટો બાંધ્યો અને દૂધ આપ્યું.", "ગલૂડિયું રોજ થોડું થોડું ચાલવા લાગ્યું.", "એક દિવસ તે સીમા સાથે શાળાએ ગયું.", "હવે બંને રોજ સાંજે સાથે રમે છે."] }],
  ur: [{ letters: ["ب", "ج", "د", "ر", "س", "ط", "ع", "ف", "ک", "م"], words: ["گھر", "آم", "بس", "ناک", "ہاتھ", "رات", "دن", "پھل", "مور", "چائے"],
    paragraph: ["مینا کے پاس ایک گائے ہے۔", "گائے سفید ہے۔", "وہ ہری گھاس کھاتی ہے۔", "وہ روز دودھ دیتی ہے۔"],
    story: ["سیما کو راستے میں ایک چھوٹا پلا ملا۔", "اس کے پاؤں میں چوٹ لگی تھی۔", "سیما اسے اٹھا کر گھر لے آئی۔", "اس نے پاؤں پر پٹی باندھی اور دودھ دیا۔", "پلا روز تھوڑا تھوڑا چلنے لگا۔", "ایک دن وہ سیما کے ساتھ اسکول گیا۔", "اب دونوں ہر شام ساتھ کھیلتے ہیں۔"] }],
  kn: [{ letters: ["ಕ", "ಗ", "ಚ", "ಜ", "ತ", "ದ", "ನ", "ಪ", "ಮ", "ರ"], words: ["ಮರ", "ಮನೆ", "ಹಸು", "ಹಾಲು", "ಕಾಲು", "ಕೈ", "ತಲೆ", "ಎಲೆ", "ಮಳೆ", "ನೀರು"],
    paragraph: ["ಮೀನಾ ಬಳಿ ಒಂದು ಹಸು ಇದೆ.", "ಹಸುವಿನ ಬಣ್ಣ ಬಿಳಿ.", "ಅದು ಹಸಿರು ಹುಲ್ಲು ತಿನ್ನುತ್ತದೆ.", "ಅದು ದಿನವೂ ಹಾಲು ಕೊಡುತ್ತದೆ."],
    story: ["ಸೀಮಾಗೆ ದಾರಿಯಲ್ಲಿ ಒಂದು ಪುಟ್ಟ ನಾಯಿಮರಿ ಸಿಕ್ಕಿತು.", "ಅದರ ಕಾಲಿಗೆ ಪೆಟ್ಟಾಗಿತ್ತು.", "ಸೀಮಾ ಅದನ್ನು ಎತ್ತಿಕೊಂಡು ಮನೆಗೆ ತಂದಳು.", "ಕಾಲಿಗೆ ಬಟ್ಟೆ ಕಟ್ಟಿ ಹಾಲು ಕೊಟ್ಟಳು.", "ನಾಯಿಮರಿ ದಿನವೂ ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನಡೆಯಿತು.", "ಒಂದು ದಿನ ಅದು ಸೀಮಾ ಜೊತೆ ಶಾಲೆಗೆ ಹೋಯಿತು.", "ಈಗ ಅವರು ದಿನವೂ ಸಂಜೆ ಒಟ್ಟಿಗೆ ಆಡುತ್ತಾರೆ."] }],
  or: [{ letters: ["କ", "ଗ", "ଚ", "ଜ", "ଟ", "ତ", "ଦ", "ନ", "ପ", "ମ"], words: ["ଘର", "ଫଳ", "ଜଳ", "ବନ", "ପଥ", "ରଥ", "ନଳ", "କଳ", "ହାତ", "ଗଛ"],
    paragraph: ["ମୀନାର ଗୋଟିଏ ଗାଈ ଅଛି।", "ଗାଈଟି ଧଳା।", "ସେ ସବୁଜ ଘାସ ଖାଏ।", "ସେ ରୋଜ କ୍ଷୀର ଦିଏ।"],
    story: ["ସୀମା ବାଟରେ ଗୋଟିଏ ଛୋଟ କୁକୁର ଛୁଆ ପାଇଲା।", "ତା ଗୋଡ଼ରେ ଆଘାତ ଲାଗିଥିଲା।", "ସୀମା ତାକୁ କାଖେଇ ଘରକୁ ଆଣିଲା।", "ସେ ଗୋଡ଼ରେ କନା ବାନ୍ଧି କ୍ଷୀର ଦେଲା।", "କୁକୁର ଛୁଆଟି ରୋଜ ଟିକେ ଟିକେ ଚାଲିଲା।", "ଦିନେ ସେ ସୀମା ସହିତ ସ୍କୁଲକୁ ଗଲା।", "ଏବେ ସେମାନେ ରୋଜ ସନ୍ଧ୍ୟାରେ ମିଶି ଖେଳନ୍ତି।"] }],
  ml: [{ letters: ["ക", "ഗ", "ച", "ജ", "ത", "ദ", "ന", "പ", "മ", "ര"], words: ["മരം", "തല", "കൈ", "കാൽ", "പാൽ", "വീട്", "പൂവ്", "മഴ", "ഇല", "മല"],
    paragraph: ["മീനയ്ക്ക് ഒരു പശു ഉണ്ട്.", "പശുവിന്റെ നിറം വെള്ളയാണ്.", "അത് പച്ചപ്പുല്ല് തിന്നും.", "അത് ദിവസവും പാൽ തരും."],
    story: ["സീമയ്ക്ക് വഴിയിൽ ഒരു ചെറിയ നായ്ക്കുട്ടിയെ കിട്ടി.", "അതിന്റെ കാലിൽ മുറിവുണ്ടായിരുന്നു.", "സീമ അതിനെ എടുത്ത് വീട്ടിൽ കൊണ്ടുവന്നു.", "കാലിൽ തുണി കെട്ടി പാൽ കൊടുത്തു.", "നായ്ക്കുട്ടി ദിവസവും കുറച്ചു കുറച്ചു നടന്നു.", "ഒരു ദിവസം അത് സീമയുടെ കൂടെ സ്കൂളിൽ പോയി.", "ഇപ്പോൾ അവർ എന്നും വൈകുന്നേരം ഒരുമിച്ച് കളിക്കും."] }],
  pa: [{ letters: ["ਕ", "ਮ", "ਨ", "ਪ", "ਸ", "ਰ", "ਬ", "ਲ", "ਗ", "ਤ"], words: ["ਘਰ", "ਜਲ", "ਫਲ", "ਨਲ", "ਹਲ", "ਗਾਂ", "ਰਾਤ", "ਮੋਰ", "ਕੰਨ", "ਚਾਹ"],
    paragraph: ["ਮੀਨਾ ਕੋਲ ਇੱਕ ਗਾਂ ਹੈ।", "ਗਾਂ ਚਿੱਟੀ ਹੈ।", "ਉਹ ਹਰਾ ਘਾਹ ਖਾਂਦੀ ਹੈ।", "ਉਹ ਰੋਜ਼ ਦੁੱਧ ਦਿੰਦੀ ਹੈ।"],
    story: ["ਸੀਮਾ ਨੂੰ ਰਾਹ ਵਿੱਚ ਇੱਕ ਛੋਟਾ ਕਤੂਰਾ ਮਿਲਿਆ।", "ਉਸ ਦੇ ਪੈਰ ਉੱਤੇ ਸੱਟ ਲੱਗੀ ਸੀ।", "ਸੀਮਾ ਉਸ ਨੂੰ ਚੁੱਕ ਕੇ ਘਰ ਲੈ ਆਈ।", "ਉਸ ਨੇ ਪੈਰ ਉੱਤੇ ਪੱਟੀ ਬੰਨ੍ਹੀ ਅਤੇ ਦੁੱਧ ਦਿੱਤਾ।", "ਕਤੂਰਾ ਰੋਜ਼ ਥੋੜ੍ਹਾ ਥੋੜ੍ਹਾ ਤੁਰਨ ਲੱਗਾ।", "ਇੱਕ ਦਿਨ ਉਹ ਸੀਮਾ ਨਾਲ ਸਕੂਲ ਗਿਆ।", "ਹੁਣ ਦੋਵੇਂ ਹਰ ਸ਼ਾਮ ਇਕੱਠੇ ਖੇਡਦੇ ਹਨ।"] }],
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
const KEY = "mindstage-rounds";
export const total = (r: Round) => r.counts.reduce((a, b) => a + b, 0);
export function keptRounds(): Round[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((r) => r?.id && GROUPS[r.skill as Skill] && Array.isArray(r.counts) && r.counts.length === 5) : []; } catch { return []; }
}
const put = (all: Round[]) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked: the round lasts for this visit */ } return all; };
export const keepRound = (r: Round) => put([r, ...keptRounds().filter((x) => x.id !== r.id)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40));
export const dropRound = (id: string) => put(keptRounds().filter((r) => r.id !== id));
/** The round before this one with the same class, to see who has moved up. */
export const roundBefore = (r: Round, all: Round[]) => all.find((x) => x.id !== r.id && x.at < r.at && x.skill === r.skill && x.cls === r.cls && (r.skill === "numbers" || x.lang === r.lang) && total(x) > 0);
