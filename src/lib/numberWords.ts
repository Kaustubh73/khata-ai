/**
 * Deterministic Hindi, Hinglish, and English number-word parser.
 * Handles:
 *  - Devanagari digits (०-९) -> ASCII digits
 *  - Indian fractional idioms: dedh (1.5), dhai (2.5), sawa (+0.25), saade (+0.5), paune (-0.25), aadha (0.5)
 *  - Full Hindi 0-99 cardinals in both Romanized Hinglish and Devanagari
 *  - Multipliers: sau (100), hazaar (1000), lakh (100000)
 *  - English cardinals and multipliers
 */

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

const CARDINAL_WORDS: Record<string, number> = {
  // Zero
  zero: 0, shunya: 0, 'शून्य': 0,
  // 1 - 10
  ek: 1, one: 1, 'एक': 1,
  do: 2, two: 2, 'दो': 2,
  teen: 3, tin: 3, three: 3, 'तीन': 3,
  chaar: 4, char: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 'पांच': 5, 'पाँच': 5,
  chhe: 6, che: 6, chhah: 6, chhay: 6, six: 6, 'छह': 6, 'छे': 6, 'छः': 6,
  saat: 7, sat: 7, seven: 7, 'सात': 7,
  aath: 8, ath: 8, eight: 8, 'आठ': 8,
  nau: 9, nao: 9, nine: 9, 'नौ': 9,
  das: 10, dus: 10, ten: 10, 'दस': 10,
  // 11 - 20
  gyarah: 11, gyara: 11, eleven: 11, 'ग्यारह': 11,
  barah: 12, bara: 12, twelve: 12, 'बारह': 12,
  terah: 13, tera: 13, thirteen: 13, 'तेरह': 13,
  chaudah: 14, chauda: 14, fourteen: 14, 'चौदह': 14,
  pandrah: 15, pandra: 15, fifteen: 15, 'पंद्रह': 15, 'पन्द्रह': 15,
  solah: 16, sola: 16, sixteen: 16, 'सोलह': 16,
  satrah: 17, satra: 17, seventeen: 17, 'सत्रह': 17,
  atharah: 18, athara: 18, eighteen: 18, 'अठारह': 18,
  unnis: 19, unees: 19, nineteen: 19, 'उन्नीस': 19,
  bees: 20, bis: 20, twenty: 20, 'बीस': 20,
  // 21 - 30
  ikkees: 21, ikkis: 21, 'इक्कीस': 21,
  baais: 22, bais: 22, 'बाईस': 22,
  teis: 23, 'तेईस': 23,
  chaubees: 24, chaubis: 24, 'चौबीस': 24,
  pachees: 25, pachis: 25, pachchees: 25, 'पच्चीस': 25,
  chhabbees: 26, chhabis: 26, 'छब्बीस': 26,
  sattais: 27, 'सत्ताईस': 27,
  atthais: 28, athais: 28, 'अट्ठाईस': 28,
  untees: 29, untis: 29, 'उनतीस': 29,
  tees: 30, tis: 30, thirty: 30, 'तीस': 30,
  // 31 - 40
  ikattees: 31, iktis: 31, 'इकतीस': 31,
  battees: 32, battis: 32, 'बत्तीस': 32,
  taintees: 33, taintis: 33, 'तैंतीस': 33,
  chauntees: 34, chauntis: 34, 'चौंतीस': 34,
  paintees: 35, paintis: 35, 'पैंतीस': 35,
  chhattees: 36, chhatis: 36, 'छत्तीस': 36,
  saintees: 37, saintis: 37, 'सैंतीस': 37,
  adtees: 38, artish: 38, 'अड़तीस': 38,
  untaalees: 39, untalis: 39, 'उनतालीस': 39,
  chaalees: 40, chalees: 40, chalis: 40, forty: 40, 'चालीस': 40,
  // 41 - 50
  iktaalees: 41, iktalis: 41, 'इकतालीस': 41,
  bayaalees: 42, bayalis: 42, 'बयालीस': 42,
  taintaalees: 43, taintalis: 43, 'तैंतालीस': 43,
  chauwaalees: 44, chawalis: 44, 'चौवालीस': 44,
  paintaalees: 45, paintalis: 45, 'पैंतालीस': 45,
  chhiyaalees: 46, chhiyalis: 46, 'छियालीस': 46,
  saintaalees: 47, saintalis: 47, 'सैंतालीस': 47,
  adtaalees: 48, artalis: 48, 'अड़तालीस': 48,
  unchaas: 49, unchas: 49, 'उनचास': 49,
  pachaas: 50, pachas: 50, fifty: 50, 'पचास': 50,
  // 51 - 60
  ikyaawan: 51, ikyavan: 51, 'इक्यावन': 51,
  baawan: 52, bawan: 52, 'बावन': 52,
  tirpan: 53, 'तिरपन': 53,
  chauwan: 54, chawan: 54, 'चौवन': 54,
  pachpan: 55, 'पचपन': 55,
  chhappan: 56, chhapan: 56, 'छप्पन': 56,
  sattawan: 57, satavan: 57, 'सत्तावन': 57,
  atthawan: 58, athavan: 58, 'अट्ठावन': 58,
  unsath: 59, 'उनसठ': 59,
  saath: 60, sath: 60, sixty: 60, 'साठ': 60,
  // 61 - 70
  iksath: 61, 'इकसठ': 61,
  baasath: 62, basath: 62, 'बासठ': 62,
  tirsath: 63, 'तिरसठ': 63,
  chaunsath: 64, chausath: 64, 'चौंसठ': 64,
  painsath: 65, 'पैंसठ': 65,
  chhiyasath: 66, 'छियासठ': 66,
  sarsath: 67, 'सड़सठ': 67,
  arsath: 68, 'अड़सठ': 68,
  unhattar: 69, 'उनहत्तर': 69,
  sattar: 70, seventy: 70, 'सत्तर': 70,
  // 71 - 80
  ikhattar: 71, 'इकहत्तर': 71,
  bahattar: 72, 'बहत्तर': 72,
  tihattar: 73, 'तिहत्तर': 73,
  chauhattar: 74, 'चौहत्तर': 74,
  pachhattar: 75, pachattar: 75, 'पचहत्तर': 75,
  chhihattar: 76, 'छिहत्तर': 76,
  satahattar: 77, sathattar: 77, 'सतहत्तर': 77,
  athhattar: 78, 'अठहत्तर': 78,
  unyaasi: 79, unasi: 79, 'उनासी': 79,
  assi: 80, assee: 80, eighty: 80, 'अस्सी': 80,
  // 81 - 99
  ikyaasi: 81, ikyasi: 81, 'इक्यासी': 81,
  bayaasi: 82, bayasi: 82, 'बयासी': 82,
  tiraasi: 83, tirasi: 83, 'तिरासी': 83,
  chauraasi: 84, chaurasi: 84, 'चौरासी': 84,
  pachaasi: 85, pachasi: 85, 'पचासी': 85,
  chhiyaasi: 86, 'छियासी': 86,
  sataasi: 87, satasi: 87, 'सत्तासी': 87,
  atthaasi: 88, athasi: 88, 'अट्ठासी': 88,
  nawaasi: 89, navasi: 89, 'नवासी': 89,
  nabbe: 90, ninety: 90, 'नब्बे': 90,
  ikyaanve: 91, 'इक्यानवे': 91,
  baanve: 92, 'बानवे': 92,
  tiraanve: 93, 'तिरानवे': 93,
  chauraanve: 94, 'चौरानवे': 94,
  pachaanve: 95, pachaanbe: 95, 'पचानवे': 95,
  chhiyaanve: 96, 'छियानवे': 96,
  sattaanve: 97, 'सत्तानवे': 97,
  atthaanve: 98, 'अट्ठानवे': 98,
  ninyaanve: 99, 'निन्यानवे': 99,
};

const MULTIPLIERS: Record<string, number> = {
  sau: 100,
  sao: 100,
  so: 100,
  hundred: 100,
  'सौ': 100,
  hazaar: 1000,
  hazar: 1000,
  hajaar: 1000,
  hajar: 1000,
  hzaar: 1000,
  hzar: 1000,
  thousand: 1000,
  'हज़ार': 1000,
  'हजार': 1000,
  lakh: 100000,
  lac: 100000,
  'लाख': 100000,
};

const FRACTIONAL_STANDALONE: Record<string, number> = {
  aadha: 0.5,
  adha: 0.5,
  half: 0.5,
  'आधा': 0.5,
  dedh: 1.5,
  derh: 1.5,
  dhedh: 1.5,
  deedh: 1.5,
  'डेढ़': 1.5,
  'डेढ़': 1.5,
  'डेढ': 1.5,
  dhai: 2.5,
  dhaai: 2.5,
  dhayi: 2.5,
  dhaayi: 2.5,
  adhaai: 2.5,
  'ढाई': 2.5,
  'अढ़ाई': 2.5,
  'अढाई': 2.5,
};

type FractionalPrefix = 'sawa' | 'saade' | 'paune';

const FRACTIONAL_PREFIXES: Record<string, FractionalPrefix> = {
  sawa: 'sawa',
  sawaa: 'sawa',
  sava: 'sawa',
  savaa: 'sawa',
  'सवा': 'sawa',
  saade: 'saade',
  saadey: 'saade',
  sadhe: 'saade',
  saadhe: 'saade',
  sade: 'saade',
  sadey: 'saade',
  'साढ़े': 'saade',
  'साढ़े': 'saade',
  'साढे': 'saade',
  'साडे': 'saade',
  paune: 'paune',
  pauney: 'paune',
  paun: 'paune',
  pone: 'paune',
  poney: 'paune',
  pawne: 'paune',
  'पौने': 'paune',
  'पौन': 'paune',
};

const CONNECTOR_WORDS = new Set(['and', 'aur', 'और']);

export interface NumberWordMatch {
  value: number;
  startToken: number;
  endToken: number; // exclusive
  matchedText: string;
}

export function isNumberWordToken(rawToken: string): boolean {
  const token = rawToken.toLowerCase();
  return (
    token in CARDINAL_WORDS ||
    token in MULTIPLIERS ||
    token in FRACTIONAL_STANDALONE ||
    token in FRACTIONAL_PREFIXES
  );
}

/**
 * Evaluates a contiguous slice of number-word tokens into a numeric value.
 * Returns null if the tokens do not form a valid numeric expression.
 */
export function parseNumberWordTokens(tokens: string[]): number | null {
  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let hasValue = false;
  let i = 0;

  while (i < tokens.length) {
    const t = tokens[i].toLowerCase();

    if (CONNECTOR_WORDS.has(t)) {
      i += 1;
      continue;
    }

    // Fractional prefix: sawa / saade / paune
    if (t in FRACTIONAL_PREFIXES) {
      const kind = FRACTIONAL_PREFIXES[t];
      const next = tokens[i + 1]?.toLowerCase();
      const nextNext = tokens[i + 2]?.toLowerCase();

      // Case 1: "sawa sau" (1.25 * 100 = 125), "paune hazaar" (0.75 * 1000 = 750)
      if (next && next in MULTIPLIERS) {
        const mult = MULTIPLIERS[next];
        const factor = kind === 'sawa' ? 1.25 : kind === 'saade' ? 1.5 : 0.75;
        total += factor * mult;
        hasValue = true;
        i += 2;
        continue;
      }

      // Case 2: "saade teen sau" (3.5 * 100 = 350), "paune do hazaar" (1.75 * 1000 = 1750)
      if (next && next in CARDINAL_WORDS) {
        const base = CARDINAL_WORDS[next];
        const adjusted =
          kind === 'sawa' ? base + 0.25 : kind === 'saade' ? base + 0.5 : base - 0.25;
        if (nextNext && nextNext in MULTIPLIERS) {
          total += adjusted * MULTIPLIERS[nextNext];
          hasValue = true;
          i += 3;
          continue;
        }
        // "saade teen" (3.5) without multiplier
        current += adjusted;
        hasValue = true;
        i += 2;
        continue;
      }

      // Standalone "sawa" = 1.25, "paune" = 0.75
      current += kind === 'sawa' ? 1.25 : kind === 'saade' ? 0.5 : 0.75;
      hasValue = true;
      i += 1;
      continue;
    }

    // Standalone fractional: dedh (1.5), dhai (2.5), aadha (0.5)
    if (t in FRACTIONAL_STANDALONE) {
      const frac = FRACTIONAL_STANDALONE[t];
      const next = tokens[i + 1]?.toLowerCase();
      if (next && next in MULTIPLIERS) {
        total += frac * MULTIPLIERS[next];
        hasValue = true;
        i += 2;
        continue;
      }
      current += frac;
      hasValue = true;
      i += 1;
      continue;
    }

    // Multiplier: sau / hazaar / lakh
    if (t in MULTIPLIERS) {
      const mult = MULTIPLIERS[t];
      const base = current === 0 ? 1 : current;
      if (mult >= 1000) {
        total += base * mult;
        current = 0;
      } else {
        // 100
        current = base * mult;
      }
      hasValue = true;
      i += 1;
      continue;
    }

    // Cardinal word
    if (t in CARDINAL_WORDS) {
      const val = CARDINAL_WORDS[t];
      // Support English compound like "twenty five" or Hindi "do sau pachas"
      current += val;
      hasValue = true;
      i += 1;
      continue;
    }

    // Unknown token stops parse
    return null;
  }

  if (!hasValue) return null;
  const result = total + current;
  return result > 0 ? Math.round(result * 100) / 100 : null;
}

/**
 * Finds all contiguous number-word spans in a tokenized string.
 */
export function findNumberWordSpans(tokens: string[]): NumberWordMatch[] {
  const matches: NumberWordMatch[] = [];
  let i = 0;

  while (i < tokens.length) {
    if (!isNumberWordToken(tokens[i])) {
      i += 1;
      continue;
    }

    let j = i;
    while (j < tokens.length) {
      const tok = tokens[j];
      if (isNumberWordToken(tok)) {
        j += 1;
      } else if (
        CONNECTOR_WORDS.has(tok.toLowerCase()) &&
        j + 1 < tokens.length &&
        isNumberWordToken(tokens[j + 1])
      ) {
        j += 1;
      } else {
        break;
      }
    }

    const slice = tokens.slice(i, j);
    // Avoid false positives for single ambiguous words like English "so" when not preceded/followed by number words
    if (slice.length === 1 && slice[0].toLowerCase() === 'so') {
      i = j;
      continue;
    }

    const value = parseNumberWordTokens(slice);
    if (value !== null) {
      matches.push({
        value,
        startToken: i,
        endToken: j,
        matchedText: slice.join(' '),
      });
    }
    i = j;
  }

  return matches;
}
