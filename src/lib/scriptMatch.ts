/**
 * Cross-script Devanagari <-> Latin transliteration and fuzzy customer matching
 * tailored for Indian kirana ledger names (Hindi / Hinglish / English).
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

const INDEPENDENT_VOWELS: Record<string, string> = {
  'अ': 'a',
  'आ': 'a',
  'इ': 'i',
  'ई': 'i',
  'उ': 'u',
  'ऊ': 'u',
  'ऋ': 'ri',
  'ॠ': 'ri',
  'ऍ': 'e',
  'ऎ': 'e',
  'ए': 'e',
  'ऐ': 'ai',
  'ऑ': 'o',
  'ऒ': 'o',
  'ओ': 'o',
  'औ': 'au',
};

const CONSONANTS: Record<string, string> = {
  'क': 'k',
  'ख': 'kh',
  'ग': 'g',
  'घ': 'gh',
  'ङ': 'ng',
  'च': 'ch',
  'छ': 'chh',
  'ज': 'j',
  'झ': 'jh',
  'ञ': 'ny',
  'ट': 't',
  'ठ': 'th',
  'ड': 'd',
  'ढ': 'dh',
  'ण': 'n',
  'त': 't',
  'थ': 'th',
  'द': 'd',
  'ध': 'dh',
  'न': 'n',
  'ऩ': 'n',
  'प': 'p',
  'फ': 'ph',
  'ब': 'b',
  'भ': 'bh',
  'म': 'm',
  'य': 'y',
  'र': 'r',
  'ऱ': 'r',
  'ल': 'l',
  'ळ': 'l',
  'ऴ': 'l',
  'व': 'v',
  'श': 'sh',
  'ष': 'sh',
  'स': 's',
  'ह': 'h',
  // Precomposed nukta consonants
  'क़': 'q',
  'ख़': 'kh',
  'ग़': 'gh',
  'ज़': 'z',
  'ड़': 'd',
  'ढ़': 'dh',
  'फ़': 'f',
  'य़': 'y',
};

const NUKTA_BASE_MAP: Record<string, string> = {
  'क': 'q',
  'ख': 'kh',
  'ग': 'gh',
  'ज': 'z',
  'ड': 'd',
  'ढ': 'dh',
  'फ': 'f',
  'य': 'y',
};

const MATRAS: Record<string, string> = {
  'ा': 'a',
  'ि': 'i',
  'ी': 'i',
  'ु': 'u',
  'ू': 'u',
  'ृ': 'ri',
  'ॄ': 'ri',
  'ॅ': 'e',
  'ॆ': 'e',
  'े': 'e',
  'ै': 'ai',
  'ॉ': 'o',
  'ॊ': 'o',
  'ो': 'o',
  'ौ': 'au',
};

const HALANT = '\u094D'; // ्
const NUKTA = '\u093C'; // ़
const ANUSVARA = '\u0902'; // ं
const CHANDRABINDU = '\u0901'; // ँ
const VISARGA = '\u0903'; // ः

const LABIAL_CONSONANTS = new Set(['प', 'फ', 'ब', 'भ', 'म', 'फ़']);

const PURE_SUFFIX_HONORIFICS = new Set([
  'ji', 'jee', 'sahab', 'saheb', 'sir', 'madam', 'maam', 'babu',
]);

const CASUAL_ADDRESS_HONORIFICS = new Set([
  ...PURE_SUFFIX_HONORIFICS,
  'bhaiya', 'bhayya', 'bhai', 'didi', 'behen', 'uncle', 'aunty', 'auntie',
  'chacha', 'chachi', 'dada', 'dadi', 'mama', 'mami',
]);

function isDevanagariWordChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x0900 && code <= 0x097f && !(code >= 0x0966 && code <= 0x096f) && ch !== '।';
}

function isConsonantChar(ch: string): boolean {
  return ch in CONSONANTS;
}

/**
 * Transliterates a single Devanagari word into natural Indian-English Latin spelling,
 * applying nukta handling, context-aware anusvara, word-final schwa deletion,
 * and medial schwa syncope.
 */
function transliterateDevanagariWord(word: string): string {
  const chars = Array.from(word);
  let out = '';
  let prevWasVowel = false;
  let prevWasHalant = false;
  let prevWasNasal = false;

  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];

    // Special Hindi conjunct ज्ञ -> gy
    if (ch === 'ज' && chars[i + 1] === HALANT && chars[i + 2] === 'ञ') {
      out += 'gy';
      i += 3;
      const nextCh = chars[i];
      if (nextCh && nextCh in MATRAS) {
        out += MATRAS[nextCh];
        i += 1;
        prevWasVowel = true;
      } else if (nextCh === HALANT) {
        i += 1;
        prevWasVowel = false;
        prevWasHalant = true;
        prevWasNasal = false;
        continue;
      } else {
        out += 'a';
        prevWasVowel = true;
      }
      prevWasHalant = false;
      prevWasNasal = false;
      continue;
    }

    if (ch in INDEPENDENT_VOWELS) {
      out += INDEPENDENT_VOWELS[ch];
      prevWasVowel = true;
      prevWasHalant = false;
      prevWasNasal = false;
      i += 1;
      continue;
    }

    if (isConsonantChar(ch)) {
      let roman = CONSONANTS[ch];
      let nextIdx = i + 1;

      // Handle combining nukta (e.g. क + ़ -> q, फ + ़ -> f)
      if (chars[nextIdx] === NUKTA) {
        roman = NUKTA_BASE_MAP[ch] ?? roman;
        nextIdx += 1;
      }

      out += roman;

      const after = chars[nextIdx];

      if (after === HALANT) {
        prevWasVowel = false;
        prevWasHalant = true;
        prevWasNasal = false;
        i = nextIdx + 1;
        continue;
      }

      if (after && after in MATRAS) {
        out += MATRAS[after];
        prevWasVowel = true;
        prevWasHalant = false;
        prevWasNasal = false;
        i = nextIdx + 1;
        continue;
      }

      // Inherent schwa decision:
      const isLastSegment = nextIdx >= chars.length;

      if (isLastSegment) {
        // Delete word-final schwa unless this consonant closes a halant cluster (e.g., आदित्य -> aditya, मिश्र -> mishra)
        // or the entire word is a single bare consonant.
        const keepFinalSchwa = prevWasHalant || i === 0;
        if (keepFinalSchwa) {
          out += 'a';
          prevWasVowel = true;
        } else {
          prevWasVowel = false;
        }
      } else {
        // Check medial schwa syncope:
        // V + C1(schwa) + C2(explicit matra) -> drop schwa when C1 is not after halant/nasal
        // and C2 is followed by an explicit vowel matra (not halant).
        const nextIsConsonant = isConsonantChar(after);
        let nextAfterConsIdx = nextIdx + 1;
        if (nextIsConsonant && chars[nextAfterConsIdx] === NUKTA) {
          nextAfterConsIdx += 1;
        }
        const nextHasExplicitMatra =
          nextIsConsonant &&
          nextAfterConsIdx < chars.length &&
          chars[nextAfterConsIdx] in MATRAS;
        const followedByNasalOrVisarga =
          after === ANUSVARA || after === CHANDRABINDU || after === VISARGA;

        const dropMedialSchwa =
          !followedByNasalOrVisarga &&
          prevWasVowel &&
          !prevWasHalant &&
          !prevWasNasal &&
          nextHasExplicitMatra;

        if (dropMedialSchwa) {
          prevWasVowel = false;
        } else {
          out += 'a';
          prevWasVowel = true;
        }
      }

      prevWasHalant = false;
      prevWasNasal = false;
      i = nextIdx;
      continue;
    }

    if (ch === ANUSVARA) {
      const next = chars[i + 1];
      if (next && LABIAL_CONSONANTS.has(next)) {
        out += 'm';
      } else if (next === 'ह' && (i + 2 >= chars.length || chars[i + 2] === HALANT)) {
        // सिंह -> singh (while सिंहा -> sinha)
        out += 'ng';
      } else {
        out += 'n';
      }
      prevWasVowel = false;
      prevWasHalant = false;
      prevWasNasal = true;
      i += 1;
      continue;
    }

    if (ch === CHANDRABINDU) {
      out += 'n';
      prevWasVowel = false;
      prevWasHalant = false;
      prevWasNasal = true;
      i += 1;
      continue;
    }

    if (ch === VISARGA) {
      out += 'h';
      prevWasVowel = false;
      prevWasHalant = false;
      prevWasNasal = false;
      i += 1;
      continue;
    }

    if (ch in MATRAS) {
      out += MATRAS[ch];
      prevWasVowel = true;
      prevWasHalant = false;
      prevWasNasal = false;
      i += 1;
      continue;
    }

    if (ch === HALANT || ch === NUKTA) {
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Transliterates Devanagari text (including digits ०-९) to Latin.
 * Non-Devanagari characters are preserved untouched.
 */
export function transliterateDevanagari(input: string): string {
  if (!input) return '';
  // Fast path if no Devanagari codepoints are present
  if (!/[\u0900-\u097F]/.test(input)) return input;

  let result = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch in DEVANAGARI_DIGITS) {
      result += DEVANAGARI_DIGITS[ch];
      i += 1;
      continue;
    }
    if (isDevanagariWordChar(ch)) {
      let j = i;
      while (j < input.length && isDevanagariWordChar(input[j])) {
        j += 1;
      }
      result += transliterateDevanagariWord(input.slice(i, j));
      i = j;
      continue;
    }
    if (ch === '।') {
      result += '.';
      i += 1;
      continue;
    }
    result += ch;
    i += 1;
  }
  return result;
}

/**
 * Normalizes a customer name across Devanagari and Latin scripts:
 * transliterates Devanagari if present, lowercases, strips punctuation noise,
 * carefully strips trailing pure honorifics (ji/jee/sahab/sir/madam), and collapses whitespace.
 */
export function normalizeCrossScriptName(name: string): string {
  const latin = transliterateDevanagari(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!latin) return '';

  const words = latin.split(' ');
  while (words.length > 1 && PURE_SUFFIX_HONORIFICS.has(words[words.length - 1])) {
    words.pop();
  }
  return words.join(' ');
}

/**
 * Produces a phonetic canonical form for a single Latin word so Indian spelling variants
 * (ee/i, oo/u, aa/a, v/w, sh/s, ph/f, q/k, er/ar before consonant, double consonants) align.
 */
export function phoneticCanonicalWord(word: string): string {
  let w = transliterateDevanagari(word)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  if (!w) return '';

  // Common Indian honorific/kinship spelling alignment
  if (w === 'auntie' || w === 'aunty' || w === 'aanti' || w === 'anti') return 'anti';
  if (w === 'bhayya' || w === 'bhaiya' || w === 'bhaiyya') return 'bhaiya';

  // Collapse repeated adjacent consonants first so "rmeshh" -> "rmesh" before digraph folding
  w = w.replace(/([bcdfghjklmnpqrstvwxyz])\1+/g, '$1');

  // Consonant phonetic normalizations
  w = w.replace(/ph/g, 'f');
  w = w.replace(/sh/g, 's');
  w = w.replace(/w/g, 'v');
  w = w.replace(/q/g, 'k');
  // c (not followed by h) -> k
  w = w.replace(/c(?!h)/g, 'k');
  // sinh / singh alignment
  w = w.replace(/singh$/g, 'sing').replace(/sinh$/g, 'sing');

  // Vowel phonetic normalizations
  w = w.replace(/ee|ii|ie/g, 'i');
  w = w.replace(/oo|uu/g, 'u');
  w = w.replace(/aa/g, 'a');
  // er before consonant -> ar (e.g., verma <-> varma)
  w = w.replace(/er(?=[bcdfghjklmnpqrstvwxyz])/g, 'ar');
  // Word-final y after consonant -> i (e.g., vicky -> viki, sunny -> suni)
  w = w.replace(/([bcdfghjklmnpqrstvwxyz])y$/g, '$1i');

  // Collapse repeated adjacent letters (double consonants / vowels)
  w = w.replace(/([a-z])\1+/g, '$1');

  return w;
}

/**
 * Produces a full phonetic canonical key across all tokens of a name.
 */
export function phoneticCanonicalKey(name: string): string {
  const norm = normalizeCrossScriptName(name);
  if (!norm) return '';
  return norm
    .split(' ')
    .map(phoneticCanonicalWord)
    .filter(Boolean)
    .join(' ');
}

function consonantSkeleton(word: string): string {
  return word.replace(/[aeiou]/g, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function isSingleAdjacentTransposition(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 5) return false;
  const diffs: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diffs.push(i);
      if (diffs.length > 2) return false;
    }
  }
  return (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    a[diffs[0]] === b[diffs[1]] &&
    a[diffs[1]] === b[diffs[0]]
  );
}

/**
 * Checks whether two single name tokens represent the same name across scripts /
 * Indian phonetic spelling variants / safe typos, WITHOUT conflating distinct names
 * that differ in a consonant (like Ramesh vs Rajesh or Amit vs Anil).
 */
function isSingleTokenMatch(rawA: string, rawB: string): boolean {
  const a = phoneticCanonicalWord(rawA);
  const b = phoneticCanonicalWord(rawB);
  if (!a || !b) return false;
  if (a === b) return true;

  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);

  // Adjacent transposition typo (e.g., ramseh <-> ramesh, suntia <-> sunita)
  if (isSingleAdjacentTransposition(a, b)) return true;

  const dist = levenshtein(a, b);
  const skelA = consonantSkeleton(a);
  const skelB = consonantSkeleton(b);

  // Same consonant skeleton (only vowel insertion/deletion/variation, e.g., rmesh <-> ramesh, kamla <-> kamala)
  if (skelA === skelB && skelA.length >= 2) {
    if (minLen >= 4 && dist <= 1 && Math.abs(a.length - b.length) === 1) {
      return true;
    }
    if (minLen >= 5 && dist <= 1) {
      return true;
    }
    if (maxLen >= 7 && dist <= 2) {
      return true;
    }
  }

  // Longer names (len >= 7): allow bounded edit distance <= 2 ONLY when starting letters match
  // and consonant skeletons are at most 1 edit apart (prevents conflating distinct names).
  if (minLen >= 7 && dist <= 2 && a[0] === b[0] && levenshtein(skelA, skelB) <= 1) {
    return true;
  }

  // Aspiration-only difference on len >= 4 (e.g., prashant <-> prashanth, bharat <-> barat)
  const deAspirate = (s: string) => s.replace(/([kgtdpbc])h/g, '$1');
  if (minLen >= 4 && deAspirate(a) === deAspirate(b)) {
    return true;
  }

  return false;
}

function stripTrailingCasualHonorifics(tokens: string[]): string[] {
  const out = [...tokens];
  while (out.length > 1 && CASUAL_ADDRESS_HONORIFICS.has(out[out.length - 1])) {
    out.pop();
  }
  return out;
}

/**
 * Returns true if two customer names match across Devanagari/Latin scripts,
 * phonetic spelling variations, safe typos, or first-name-to-full-name matching
 * (when one side has a surname and the other does not).
 */
export function isCrossScriptMatch(a: string, b: string): boolean {
  const normA = normalizeCrossScriptName(a);
  const normB = normalizeCrossScriptName(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const phonA = phoneticCanonicalKey(normA);
  const phonB = phoneticCanonicalKey(normB);
  if (phonA && phonA === phonB) return true;

  const rawTokensA = normA.split(' ').filter(Boolean);
  const rawTokensB = normB.split(' ').filter(Boolean);

  // Full token-by-token match when lengths are equal
  if (rawTokensA.length === rawTokensB.length) {
    if (rawTokensA.every((tok, idx) => isSingleTokenMatch(tok, rawTokensB[idx]))) {
      return true;
    }
  }

  // Strip casual address honorifics (e.g., "Rmeshh Bhaiya" -> ["rmeshh"], "Abdul Bhai" -> ["abdul"])
  const coreA = stripTrailingCasualHonorifics(rawTokensA);
  const coreB = stripTrailingCasualHonorifics(rawTokensB);

  if (coreA.length === coreB.length) {
    if (coreA.every((tok, idx) => isSingleTokenMatch(tok, coreB[idx]))) {
      return true;
    }
    return false;
  }

  // First-name match when exactly one side has only a first name (after casual honorific stripping)
  // and the other side has first name + surname (e.g., "रमेश" <-> "Ramesh Sharma", "Rmeshh Bhaiya" <-> "Ramesh Sharma")
  if (coreA.length === 1 && coreB.length >= 2) {
    return isSingleTokenMatch(coreA[0], coreB[0]);
  }
  if (coreB.length === 1 && coreA.length >= 2) {
    return isSingleTokenMatch(coreB[0], coreA[0]);
  }

  return false;
}

/**
 * Finds the best matching customer record for a query name across scripts.
 * Priority:
 *  1. Exact normalized match
 *  2. Exact phonetic canonical match
 *  3. Full multi-token cross-script match
 *  4. Unique first-name match (returns undefined if ambiguous across >1 customers)
 */
export function findBestCustomerMatch<T extends { name: string }>(
  queryName: string,
  customers: T[]
): T | undefined {
  const normQuery = normalizeCrossScriptName(queryName);
  if (!normQuery || customers.length === 0) return undefined;

  const phonQuery = phoneticCanonicalKey(normQuery);
  const queryCore = stripTrailingCasualHonorifics(normQuery.split(' ').filter(Boolean));

  // Pass 1: Exact normalized match
  for (const c of customers) {
    if (normalizeCrossScriptName(c.name) === normQuery) {
      return c;
    }
  }

  // Pass 2: Exact phonetic canonical match
  for (const c of customers) {
    if (phoneticCanonicalKey(c.name) === phonQuery) {
      return c;
    }
  }

  // Pass 3: Core-token full match (same core token count, e.g. "Rmeshh" vs "Ramesh" or "Ramesh Sharma" vs "रमेश शर्मा")
  const fullMatches: T[] = [];
  for (const c of customers) {
    const cNorm = normalizeCrossScriptName(c.name);
    if (!cNorm) continue;
    const cCore = stripTrailingCasualHonorifics(cNorm.split(' ').filter(Boolean));
    if (
      cCore.length === queryCore.length &&
      cCore.every((tok, idx) => isSingleTokenMatch(tok, queryCore[idx]))
    ) {
      fullMatches.push(c);
    }
  }
  if (fullMatches.length === 1) return fullMatches[0];
  if (fullMatches.length > 1) return undefined;

  // Pass 4: First-name match when one side has a surname and the match is unique
  const firstNameMatches: T[] = [];
  for (const c of customers) {
    if (isCrossScriptMatch(queryName, c.name)) {
      firstNameMatches.push(c);
    }
  }
  if (firstNameMatches.length === 1) return firstNameMatches[0];

  return undefined;
}

/**
 * Convenience wrapper around findBestCustomerMatch for plain string arrays.
 */
export function findBestCustomerNameMatch(
  queryName: string,
  knownNames: string[]
): string | undefined {
  const wrapped = knownNames.map((name) => ({ name }));
  return findBestCustomerMatch(queryName, wrapped)?.name;
}
