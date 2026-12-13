import { Direction, ParseResult } from '../types/ledger';
import { formatIsoDate, shiftIsoDate, todayIso } from './dateUtils';
import { findNumberWordSpans, normalizeDevanagariDigits } from './numberWords';
import { findBestCustomerNameMatch, normalizeCrossScriptName } from './scriptMatch';

export interface ParseOptions {
  referenceDate?: string; // YYYY-MM-DD, defaults to today
  knownCustomers?: string[];
}

interface Token {
  raw: string;
  clean: string; // punctuation-stripped, preserving Devanagari & Latin
  lower: string;
  index: number;
}

interface NumericCandidate {
  value: number;
  startToken: number;
  endToken: number; // exclusive
  hasCurrency: boolean;
  followedByUnit: boolean;
  precededOrFollowedByPriceCue: boolean;
  sourceText: string;
}

const QUANTITY_UNITS = new Set([
  'kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'gm', 'g', 'gram', 'grams', 'gms',
  'l', 'ltr', 'ltrs', 'liter', 'liters', 'litre', 'litres', 'ml',
  'pkt', 'pkts', 'packet', 'packets', 'pack', 'packs',
  'pc', 'pcs', 'piece', 'pieces', 'nag', 'bottle', 'bottles', 'botal',
  'bag', 'bags', 'bori', 'bora', 'katta', 'box', 'boxes', 'dibba', 'dabba',
  'dozen', 'darjan', 'plate', 'plates', 'cup', 'cups', 'pouch', 'pouches', 'tin', 'can', 'cans',
  'किलो', 'ग्राम', 'लीटर', 'लिटर', 'पैकेट', 'बोतल', 'दर्जन', 'पीस', 'बोरी', 'डिब्बा', 'थैली',
]);

const CURRENCY_WORDS = new Set([
  'rs', 'rs.', 'inr', '₹', 'rupay', 'rupaye', 'rupaya', 'rupee', 'rupees', 'rps', 'buck', 'bucks',
  'रुपये', 'रुपए', 'रुपया', 'रु', 'रु.', 'रूपये', 'रूपए',
]);

const PRICE_CUES_AFTER = new Set(['mein', 'me', 'mei', 'ka', 'ke', 'ki', 'में', 'का', 'के', 'की', '/-']);
const PRICE_CUES_BEFORE = new Set(['rs', 'rs.', 'inr', '₹', 'for', 'of', 'rupaye', 'rupay', 'rupees', 'रु', 'रुपये']);

const CREDIT_STRONG_KEYWORDS = new Set([
  'udhaar', 'udhar', 'udhaari', 'udhari', 'baaki', 'baki', 'khata', 'khate', 'credit', 'due', 'owed', 'owe',
  'उधार', 'उधर', 'उधारी', 'बाकी', 'बकाया', 'खाता', 'खाते', 'बकाए',
]);

const PAYMENT_STRONG_KEYWORDS = new Set([
  'wapas', 'vapas', 'waapas', 'jama', 'chukaye', 'chukaya', 'chuka', 'paid', 'pay', 'payment',
  'received', 'receive', 'returned', 'return', 'settled', 'settle', 'vasool', 'vasooli', 'wasool',
  'recovered', 'cleared', 'clear', 'bheje', 'bheja', 'upi', 'gpay', 'phonepe', 'paytm', 'cash', 'deposit',
  'वापस', 'जमा', 'चुकाए', 'चुकाया', 'चुका', 'भुगतान', 'वसूल', 'वसूली', 'प्राप्त', 'पेमेंट', 'भेजे', 'भेजा', 'लौटाए', 'लौटाया',
]);

const CREDIT_VERBS = new Set([
  'liya', 'liye', 'li', 'le', 'gaya', 'gayi', 'gaye', 'likh', 'likho', 'likhna', 'chadhaya', 'chadha', 'took', 'bought',
  'लिया', 'लिए', 'ली', 'ले', 'गया', 'गई', 'लिख', 'लिखो', 'चढ़ा', 'चढ़ा',
]);

const PAYMENT_VERBS = new Set([
  'mile', 'mila', 'mili', 'aaye', 'aaya', 'aayi', 'de', 'diya', 'diye', 'di', 'kiya', 'kiye', 'kar', 'diye',
  'मिले', 'मिला', 'मिली', 'आए', 'आया', 'आई', 'दिए', 'दिया', 'दी',
]);

const NAME_POSTPOSITIONS = new Set([
  'ne', 'ko', 'se', 'ka', 'ke', 'ki', 'ke-liye',
  'ने', 'को', 'से', 'का', 'के', 'की',
]);

const NAME_HONORIFICS = new Set([
  'ji', 'jee', 'bhai', 'bhaiya', 'bhayya', 'didi', 'behen', 'aunty', 'auntie', 'uncle', 'chacha',
  'chachi', 'dada', 'dadi', 'mama', 'mami', 'sahab', 'saheb', 'sir', 'madam', 'maam', 'devi', 'babu',
  'जी', 'भाई', 'भैया', 'दीदी', 'अंकल', 'आंटी', 'चाचा', 'साहब', 'देवी', 'बाबू',
]);

const KIRANA_ITEMS = new Set([
  'chawal', 'rice', 'atta', 'aata', 'flour', 'dal', 'daal', 'lentils', 'tel', 'oil', 'sarson', 'mustard', 'refined',
  'cheeni', 'chini', 'shakkar', 'sugar', 'namak', 'salt', 'doodh', 'dudh', 'milk', 'dahi', 'curd', 'paneer',
  'chai', 'tea', 'patti', 'coffee', 'biscuit', 'biscuits', 'maggi', 'noodles', 'sabun', 'soap', 'shampoo',
  'surf', 'detergent', 'masala', 'haldi', 'mirch', 'dhaniya', 'jeera', 'aloo', 'alu', 'pyaz', 'pyaaz', 'tamatar',
  'ande', 'anda', 'eggs', 'egg', 'bread', 'butter', 'makkhan', 'ghee', 'besan', 'sooji', 'suji', 'rava', 'poha',
  'maida', 'saman', 'saaman', 'rashan', 'ration', 'kirana', 'grocery', 'groceries', 'dawa', 'dawai', 'medicine',
  'cold', 'drink', 'cola', 'pepsi', 'coke', 'chips', 'namkeen', 'kurkure', 'chocolate', 'toffee', 'paan',
  'toothpaste', 'colgate', 'brush', 'agarbatti', 'matchbox', 'maachis', 'candle', 'mombatti', 'oil', 'refined',
  'chana', 'rajma', 'moong', 'toor', 'arhar', 'urad', 'masoor', 'sabzi', 'phal', 'kela', 'seb', 'aam',
  'चावल', 'आटा', 'दाल', 'तेल', 'चीनी', 'शक्कर', 'नमक', 'दूध', 'दही', 'पनीर', 'चाय', 'बिस्कुट', 'साबुन',
  'शैम्पू', 'मसाला', 'हल्दी', 'मिर्च', 'आलू', 'प्याज', 'टमाटर', 'अंडे', 'ब्रेड', 'घी', 'बेसन', 'सूजी',
  'पोहा', 'मैदा', 'सामान', 'राशन', 'किराना', 'दवा', 'सब्जी', 'नमकीन',
]);

const STOPWORDS_NOT_NAME = new Set([
  ...QUANTITY_UNITS,
  ...CURRENCY_WORDS,
  ...CREDIT_STRONG_KEYWORDS,
  ...PAYMENT_STRONG_KEYWORDS,
  ...CREDIT_VERBS,
  ...PAYMENT_VERBS,
  ...NAME_POSTPOSITIONS,
  ...KIRANA_ITEMS,
  'aaj', 'kal', 'parso', 'parson', 'tarso', 'tarson', 'today', 'yesterday', 'din', 'pehle', 'pahle',
  'days', 'ago', 'pichle', 'hafte', 'last', 'week', 'tarikh', 'date',
  'आज', 'कल', 'परसों', 'परसो', 'तरसों', 'दिन', 'पहले', 'पिछले', 'हफ्ते', 'तारीख',
  'mein', 'me', 'mei', 'par', 'pe', 'aur', 'and', 'with', 'for', 'from', 'to', 'by', 'of', 'the', 'a', 'an',
  'hai', 'hain', 'tha', 'the', 'thi', 'ho', 'huya', 'hua', 'hue', 'karde', 'karo', 'kardo', 'do', 'dena', 'lena',
  'में', 'पर', 'और', 'है', 'हैं', 'था', 'थे', 'थी', 'कर', 'करो', 'देना', 'लेना', 'किया', 'किए', 'किये',
  'hisaab', 'hisab', 'balance', 'summary', 'total', 'kul', 'sabka', 'kitna', 'kitne', 'top', 'debtors',
  'हिसाब', 'कुल', 'सबका', 'कितना', 'कितने', 'note', 'entry', 'bill', 'bhi', 'abhi', 'sirf', 'only',
]);

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function cleanToken(raw: string): string {
  // Strip outer punctuation except Devanagari vowel signs/nukta/chandrabindu, dots inside numbers, ₹, and hyphens
  return raw.replace(/^[,;:!?()[\]{}"'“”‘’।|]+|[,;:!?()[\]{}"'“”‘’।|]+$/g, '');
}

function tokenize(text: string): Token[] {
  const normalized = normalizeDevanagariDigits(text)
    // Separate ₹ when stuck to numbers like ₹200 -> ₹ 200
    .replace(/₹\s*/g, '₹ ')
    // Separate Rs./Rs when stuck to numbers like Rs.200 or Rs200 -> Rs 200
    .replace(/\b(rs\.?|inr)\s*(?=\d)/gi, '$1 ')
    // Separate trailing currency suffix stuck to numbers like 250rs or 250Rs. -> 250 rs
    .replace(/\b(\d+(?:\.\d+)?)(rs\.?|inr)\b/gi, '$1 $2')
    // Separate /- suffix like 500/- -> 500 /-
    .replace(/(\d)\s*\/-/g, '$1 /-' )
    // Separate attached units like 2kg, 500gm, 2L, 500ml -> 2 kg, 500 gm
    .replace(/\b(\d+(?:\.\d+)?)(kg|kilo|kilos|gm|gms|g|gram|grams|ltr|ltrs|l|ml|pkt|pkts|pcs|pc)\b/gi, '$1 $2')
    .trim();

  if (!normalized) return [];

  const parts = normalized.split(/\s+/);
  return parts.map((raw, index) => {
    const clean = cleanToken(raw);
    return {
      raw,
      clean,
      lower: clean.toLowerCase(),
      index,
    };
  });
}

function titleCaseCustomer(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      // Preserve Devanagari / non-Latin scripts as-is
      if (/[^\u0000-\u007F]/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function extractDate(
  text: string,
  tokens: Token[],
  referenceDate: string
): { date: string; consumedTokenIndices: Set<number>; matchedSignal?: string } {
  const consumed = new Set<number>();
  const refParts = referenceDate.split('-').map(Number);
  const refYear = refParts[0];
  const refMonth = refParts[1];
  const refDay = refParts[2];

  // 1. Explicit ISO YYYY-MM-DD
  for (const tok of tokens) {
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(tok.clean);
    if (isoMatch) {
      const y = Number(isoMatch[1]);
      const m = Number(isoMatch[2]);
      const d = Number(isoMatch[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        consumed.add(tok.index);
        return {
          date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          consumedTokenIndices: consumed,
          matchedSignal: `date:${tok.clean}`,
        };
      }
    }

    // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM
    const dmyMatch = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/.exec(tok.clean);
    if (dmyMatch) {
      const d = Number(dmyMatch[1]);
      const m = Number(dmyMatch[2]);
      let y = dmyMatch[3] ? Number(dmyMatch[3]) : refYear;
      if (y < 100) y += 2000;
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        consumed.add(tok.index);
        return {
          date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          consumedTokenIndices: consumed,
          matchedSignal: `date:${tok.clean}`,
        };
      }
    }
  }

  // 3. "N din pehle" / "N days ago" / "N दिन पहले"
  for (let i = 0; i < tokens.length - 2; i++) {
    const nVal = Number(tokens[i].clean);
    const t1 = tokens[i + 1].lower;
    const t2 = tokens[i + 2].lower;
    if (
      Number.isInteger(nVal) &&
      nVal >= 1 &&
      nVal <= 365 &&
      (t1 === 'din' || t1 === 'day' || t1 === 'days' || t1 === 'दिन') &&
      (t2 === 'pehle' || t2 === 'pahle' || t2 === 'ago' || t2 === 'पहले')
    ) {
      consumed.add(i);
      consumed.add(i + 1);
      consumed.add(i + 2);
      return {
        date: shiftIsoDate(referenceDate, -nVal),
        consumedTokenIndices: consumed,
        matchedSignal: `date:-${nVal}d`,
      };
    }
  }

  // 4. "pichle hafte" / "last week" / "पिछले हफ्ते"
  for (let i = 0; i < tokens.length - 1; i++) {
    const t0 = tokens[i].lower;
    const t1 = tokens[i + 1].lower;
    if (
      ((t0 === 'pichle' || t0 === 'pichhle' || t0 === 'पिछले') &&
        (t1 === 'hafte' || t1 === 'hafta' || t1 === 'हफ्ते')) ||
      (t0 === 'last' && t1 === 'week')
    ) {
      consumed.add(i);
      consumed.add(i + 1);
      return {
        date: shiftIsoDate(referenceDate, -7),
        consumedTokenIndices: consumed,
        matchedSignal: 'date:-7d',
      };
    }
  }

  // 5. "12 Dec" / "5 Nov"
  for (let i = 0; i < tokens.length - 1; i++) {
    const dayNum = Number(tokens[i].clean);
    const mon = MONTH_MAP[tokens[i + 1].lower];
    if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31 && mon) {
      consumed.add(i);
      consumed.add(i + 1);
      const dt = new Date(refYear, mon - 1, dayNum);
      return {
        date: formatIsoDate(dt),
        consumedTokenIndices: consumed,
        matchedSignal: `date:${dayNum}-${mon}`,
      };
    }
  }

  // 6. "10 tarikh" / "10 तारीख"
  for (let i = 0; i < tokens.length - 1; i++) {
    const dayNum = Number(tokens[i].clean);
    const next = tokens[i + 1].lower;
    if (
      Number.isInteger(dayNum) &&
      dayNum >= 1 &&
      dayNum <= 31 &&
      (next === 'tarikh' || next === 'tareekh' || next === 'तारीख')
    ) {
      consumed.add(i);
      consumed.add(i + 1);
      const targetMonth = dayNum <= refDay ? refMonth : refMonth - 1;
      const dt = new Date(refYear, targetMonth - 1, dayNum);
      return {
        date: formatIsoDate(dt),
        consumedTokenIndices: consumed,
        matchedSignal: `date:tarikh-${dayNum}`,
      };
    }
  }

  // 7. Single relative words: aaj, kal, parso, tarso
  for (const tok of tokens) {
    if (tok.lower === 'aaj' || tok.lower === 'today' || tok.lower === 'आज') {
      consumed.add(tok.index);
      return { date: referenceDate, consumedTokenIndices: consumed, matchedSignal: 'date:today' };
    }
    if (tok.lower === 'kal' || tok.lower === 'yesterday' || tok.lower === 'कल') {
      consumed.add(tok.index);
      return {
        date: shiftIsoDate(referenceDate, -1),
        consumedTokenIndices: consumed,
        matchedSignal: 'date:yesterday',
      };
    }
    if (tok.lower === 'parso' || tok.lower === 'parson' || tok.lower === 'परसों' || tok.lower === 'परसो') {
      consumed.add(tok.index);
      return {
        date: shiftIsoDate(referenceDate, -2),
        consumedTokenIndices: consumed,
        matchedSignal: 'date:-2d',
      };
    }
    if (tok.lower === 'tarso' || tok.lower === 'tarson' || tok.lower === 'तरसों') {
      consumed.add(tok.index);
      return {
        date: shiftIsoDate(referenceDate, -3),
        consumedTokenIndices: consumed,
        matchedSignal: 'date:-3d',
      };
    }
  }

  void text;
  return { date: referenceDate, consumedTokenIndices: consumed };
}

function detectQuery(
  rawText: string,
  tokens: Token[],
  knownCustomers: string[] = []
): ParseResult | null {
  const lower = normalizeDevanagariDigits(rawText).toLowerCase().trim();

  // Today summary
  if (
    /\b(aaj\s+ka\s+hisaa?b|aaj\s+ki\s+kamai|today('?s)?\s+(summary|hisaa?b|ledger|report)|aaj\s+kitna)\b/i.test(lower) ||
    /आज\s+का\s+हिसाब|आज\s+की\s+कमाई/.test(rawText)
  ) {
    return {
      kind: 'query',
      queryType: 'today_summary',
      rawText,
      parserUsed: 'rule',
    };
  }

  // Top debtors
  if (
    /\b(top\s+debtors?|sabse\s+(jyada|zyada|jada)\s+(udhaa?r|baa?ki)|highest\s+(dues?|balance))\b/i.test(lower) ||
    /सबसे\s+ज्यादा\s+(उधार|बाकी)/.test(rawText)
  ) {
    return {
      kind: 'query',
      queryType: 'top_debtors',
      rawText,
      parserUsed: 'rule',
    };
  }

  // Total outstanding
  if (
    /\b(kul\s+(udhaa?r|baa?ki|hisaa?b)|total\s+(outstanding|udhaa?r|baa?ki|due|dues)|sabka\s+(hisaa?b|udhaa?r|baa?ki))\b/i.test(
      lower
    ) ||
    /कुल\s+(उधार|बाकी|हिसाब)|सबका\s+(हिसाब|उधार|बाकी)/.test(rawText)
  ) {
    return {
      kind: 'query',
      queryType: 'total_outstanding',
      rawText,
      parserUsed: 'rule',
    };
  }

  // Customer balance query: "Ramesh ka hisaab", "Sunita kitna baaki", "Ramesh balance", "रमेश का हिसाब"
  const hasAnyDigit = /\d/.test(lower);
  if (!hasAnyDigit) {
    const queryWords = new Set(['hisaab', 'hisab', 'balance', 'kitna', 'kitne', 'status', 'हिसाब', 'कितना', 'बैलेंस']);
    const hasQueryCue = tokens.some((t) => queryWords.has(t.lower));
    if (hasQueryCue) {
      // Extract name tokens before ka/ke/ki/balance/kitna
      const nameParts: string[] = [];
      for (const t of tokens) {
        if (
          queryWords.has(t.lower) ||
          NAME_POSTPOSITIONS.has(t.lower) ||
          CREDIT_STRONG_KEYWORDS.has(t.lower) ||
          t.lower === 'hai' ||
          t.lower === 'hain' ||
          t.lower === 'है' ||
          t.lower === 'check' ||
          t.lower === 'show' ||
          t.lower === 'batao' ||
          t.lower === 'बताओ'
        ) {
          if (nameParts.length > 0) break;
          continue;
        }
        nameParts.push(t.clean);
      }
      if (nameParts.length > 0) {
        const rawCustomer = titleCaseCustomer(nameParts.join(' '));
        const resolvedCustomer =
          knownCustomers.length > 0
            ? findBestCustomerNameMatch(rawCustomer, knownCustomers) ?? rawCustomer
            : rawCustomer;
        return {
          kind: 'query',
          queryType: 'customer_balance',
          queryCustomer: resolvedCustomer,
          rawText,
          parserUsed: 'rule',
        };
      }
    }
  }

  return null;
}

function parseNumericToken(clean: string): number | null {
  // Handle Indian/Western commas like 1,25,000 or 2,500.50 and k suffix like 1.5k or 2k
  const kMatch = /^(\d+(?:\.\d+)?)k$/i.exec(clean);
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : null;
  }

  if (/^\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?$|^\d+(?:\.\d{1,2})?$/.test(clean)) {
    const val = Number(clean.replace(/,/g, ''));
    return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : null;
  }
  return null;
}

function extractAmountCandidates(
  tokens: Token[],
  consumedDateTokens: Set<number>
): NumericCandidate[] {
  const candidates: NumericCandidate[] = [];

  // A. Digit-based numbers (including "200 sau" rare mix, "2.5k", "1,500", "₹500")
  for (let i = 0; i < tokens.length; i++) {
    if (consumedDateTokens.has(i)) continue;
    const tok = tokens[i];
    const numVal = parseNumericToken(tok.clean);
    if (numVal === null) continue;

    // Skip 10-digit phone numbers
    if (/^\d{10,12}$/.test(tok.clean)) continue;

    const prev = tokens[i - 1]?.lower ?? '';
    const next = tokens[i + 1]?.lower ?? '';

    const hasCurrency =
      CURRENCY_WORDS.has(prev) || CURRENCY_WORDS.has(next) || next === '/-';
    const followedByUnit = QUANTITY_UNITS.has(next);
    const precededOrFollowedByPriceCue =
      PRICE_CUES_BEFORE.has(prev) || PRICE_CUES_AFTER.has(next);

    candidates.push({
      value: numVal,
      startToken: i,
      endToken: i + 1,
      hasCurrency,
      followedByUnit,
      precededOrFollowedByPriceCue,
      sourceText: tok.clean,
    });
  }

  // B. Number-word spans ("do sau", "dedh sau", "saade teen sau", "पांच सौ", "paune do hazaar")
  const rawTokenList = tokens.map((t) => (consumedDateTokens.has(t.index) ? '__DATE__' : t.clean));
  const wordSpans = findNumberWordSpans(rawTokenList);
  for (const span of wordSpans) {
    // Avoid overlapping with an already captured digit candidate
    const prev = tokens[span.startToken - 1]?.lower ?? '';
    const next = tokens[span.endToken]?.lower ?? '';

    const hasCurrency =
      CURRENCY_WORDS.has(prev) || CURRENCY_WORDS.has(next) || next === '/-';
    const followedByUnit = QUANTITY_UNITS.has(next);
    const precededOrFollowedByPriceCue =
      PRICE_CUES_BEFORE.has(prev) || PRICE_CUES_AFTER.has(next);

    // Filter out single-word Hindi "do" when used as imperative verb ("likh do", "kar do", "de do")
    if (
      span.endToken - span.startToken === 1 &&
      tokens[span.startToken].lower === 'do' &&
      (prev === 'likh' || prev === 'kar' || prev === 'de' || prev === 'jama' || prev === 'bhej')
    ) {
      continue;
    }

    candidates.push({
      value: span.value,
      startToken: span.startToken,
      endToken: span.endToken,
      hasCurrency,
      followedByUnit,
      precededOrFollowedByPriceCue,
      sourceText: span.matchedText,
    });
  }

  return candidates;
}

function selectAmountCandidate(candidates: NumericCandidate[]): NumericCandidate | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) {
    // Even if followed by unit, e.g. "Ramesh 2 kilo" has no price -> cannot invent price
    return candidates[0].followedByUnit ? null : candidates[0];
  }

  // Score each candidate: non-unit monetary numbers win over quantity numbers
  const scored = candidates
    .filter((c) => !c.followedByUnit)
    .map((c) => {
      let score = 0;
      if (c.hasCurrency) score += 50;
      if (c.precededOrFollowedByPriceCue) score += 25;
      // Monetary amounts in kirana entries are typically >= 5 and often appear later than item qty
      if (c.value >= 10) score += 10;
      score += c.startToken * 0.5;
      return { c, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.c ?? null;
}

function classifyDirection(
  tokens: Token[],
  hasItemMention: boolean
): { direction: Direction; confidenceBoost: number; signals: string[]; inferredOnly: boolean } {
  let creditScore = 0;
  let paymentScore = 0;
  const signals: string[] = [];

  const lowerTokens = tokens.map((t) => t.lower);

  for (let i = 0; i < lowerTokens.length; i++) {
    const t = lowerTokens[i];
    if (CREDIT_STRONG_KEYWORDS.has(t)) {
      creditScore += 5;
      signals.push(`credit:${t}`);
    }
    if (PAYMENT_STRONG_KEYWORDS.has(t)) {
      paymentScore += 5;
      signals.push(`payment:${t}`);
    }
    if (CREDIT_VERBS.has(t)) {
      // "le gaya" / "liya"
      creditScore += 3;
      signals.push(`verb:${t}`);
    }
    if (t === 'mile' || t === 'mila' || t === 'mili' || t === 'aaye' || t === 'aaya' || t === 'मिले' || t === 'मिला' || t === 'आए' || t === 'आया') {
      paymentScore += 4;
      signals.push(`verb:${t}`);
    }
  }

  // Ergative / Dative postposition + verb disambiguation for "diya/diye/दिया/दिए"
  const hasNe = lowerTokens.includes('ne') || lowerTokens.includes('ने');
  const hasKo = lowerTokens.includes('ko') || lowerTokens.includes('को');
  const hasSe = lowerTokens.includes('se') || lowerTokens.includes('से') || lowerTokens.includes('from');
  const hasTo = lowerTokens.includes('to');
  const hasDiye =
    lowerTokens.includes('diye') ||
    lowerTokens.includes('diya') ||
    lowerTokens.includes('di') ||
    lowerTokens.includes('दिए') ||
    lowerTokens.includes('दिया') ||
    lowerTokens.includes('दी');
  const hasLiya =
    lowerTokens.includes('liya') ||
    lowerTokens.includes('liye') ||
    lowerTokens.includes('li') ||
    lowerTokens.includes('लिया') ||
    lowerTokens.includes('लिए') ||
    lowerTokens.includes('ली');

  if (hasKo && hasDiye) {
    // "Ramesh ko 180 mein diye" -> shopkeeper gave to customer -> credit_given
    creditScore += 4;
    signals.push('grammar:ko+diye');
  } else if (hasNe && hasDiye && !hasLiya) {
    // "Sunita ne 500 diye" -> customer gave money -> payment_received
    paymentScore += 4;
    signals.push('grammar:ne+diye');
  } else if (hasNe && hasLiya) {
    creditScore += 4;
    signals.push('grammar:ne+liya');
  }

  if (hasSe && !hasLiya) {
    // "Mohan se 300 mile" or "from Mohan 300"
    paymentScore += 2.5;
    signals.push('grammar:se/from');
  }

  if (hasTo && !hasSe && paymentScore === 0) {
    creditScore += 2;
    signals.push('grammar:to');
  }

  // Item heuristic: if goods were mentioned without strong payment keywords, it's credit_given
  if (hasItemMention && paymentScore === 0) {
    creditScore += 2.5;
    signals.push('item-present');
  }

  if (creditScore === 0 && paymentScore === 0) {
    return {
      direction: 'credit_given',
      confidenceBoost: -0.25,
      signals: ['default:credit_given'],
      inferredOnly: true,
    };
  }

  if (paymentScore > creditScore) {
    return {
      direction: 'payment_received',
      confidenceBoost: paymentScore >= 5 ? 0.15 : 0.08,
      signals,
      inferredOnly: false,
    };
  }

  return {
    direction: 'credit_given',
    confidenceBoost: creditScore >= 5 ? 0.15 : 0.08,
    signals,
    inferredOnly: false,
  };
}

function matchKnownCustomer(
  tokens: Token[],
  knownCustomers: string[]
): { name: string; consumedIndices: Set<number>; crossScript?: boolean } | null {
  if (knownCustomers.length === 0) return null;

  // Prefer longest known customer name first
  const sorted = [...knownCustomers].sort((a, b) => b.length - a.length);
  const tokenLowers = tokens.map((t) => t.lower);

  // Pass 1: exact same-script token match
  for (const known of sorted) {
    const knownParts = known.toLowerCase().trim().split(/\s+/);
    if (knownParts.length === 0) continue;

    for (let i = 0; i <= tokenLowers.length - knownParts.length; i++) {
      let match = true;
      for (let k = 0; k < knownParts.length; k++) {
        if (tokenLowers[i + k] !== knownParts[k]) {
          match = false;
          break;
        }
      }
      if (match) {
        const consumed = new Set<number>();
        for (let k = 0; k < knownParts.length; k++) consumed.add(i + k);
        return { name: known, consumedIndices: consumed };
      }
    }
  }

  // Pass 2: cross-script normalized token sequence match (e.g. "रमेश शर्मा" -> "Ramesh Sharma")
  const tokenCrossNorms = tokens.map((t) => normalizeCrossScriptName(t.clean));
  for (const known of sorted) {
    const knownParts = normalizeCrossScriptName(known).split(/\s+/).filter(Boolean);
    if (knownParts.length === 0) continue;

    for (let i = 0; i <= tokenCrossNorms.length - knownParts.length; i++) {
      let match = true;
      for (let k = 0; k < knownParts.length; k++) {
        if (!tokenCrossNorms[i + k] || tokenCrossNorms[i + k] !== knownParts[k]) {
          match = false;
          break;
        }
      }
      if (match) {
        const consumed = new Set<number>();
        for (let k = 0; k < knownParts.length; k++) consumed.add(i + k);
        return { name: known, consumedIndices: consumed, crossScript: true };
      }
    }
  }

  return null;
}

function isLikelyNameToken(tok: Token, blockedIndices: Set<number>): boolean {
  if (blockedIndices.has(tok.index)) return false;
  if (!tok.clean) return false;
  if (/^\d/.test(tok.clean)) return false;
  if (tok.clean === '₹' || tok.clean === '/-') return false;
  if (STOPWORDS_NOT_NAME.has(tok.lower)) return false;
  // Must contain at least one letter (Latin or Devanagari/Indic)
  return /[a-zA-Z\u0900-\u097F]/.test(tok.clean);
}

function resolveAgainstKnown(
  extractedName: string,
  knownCustomers: string[],
  defaultSignal: string
): { name: string; signal: string } {
  if (knownCustomers.length > 0) {
    const matched = findBestCustomerNameMatch(extractedName, knownCustomers);
    if (matched) {
      return {
        name: matched,
        signal: matched.toLowerCase() === extractedName.toLowerCase()
          ? 'customer:known'
          : 'customer:cross-script',
      };
    }
  }
  return { name: extractedName, signal: defaultSignal };
}

function extractCustomerName(
  tokens: Token[],
  blockedIndices: Set<number>,
  knownCustomers: string[]
): { name: string | null; consumedIndices: Set<number>; signal?: string } {
  // 1. Check known customers exact/cross-script phrase match first
  const knownMatch = matchKnownCustomer(tokens, knownCustomers);
  if (knownMatch) {
    let valid = true;
    for (const idx of knownMatch.consumedIndices) {
      if (blockedIndices.has(idx)) valid = false;
    }
    if (valid) {
      return {
        name: knownMatch.name,
        consumedIndices: knownMatch.consumedIndices,
        signal: knownMatch.crossScript ? 'customer:cross-script' : 'customer:known',
      };
    }
  }

  // 2. Postposition anchor: "<Name> ne/ko/se/ka/ke/ki"
  for (let i = 1; i < tokens.length; i++) {
    if (NAME_POSTPOSITIONS.has(tokens[i].lower)) {
      const collected: Token[] = [];
      let j = i - 1;
      while (j >= 0 && collected.length < 3) {
        const cand = tokens[j];
        if (NAME_HONORIFICS.has(cand.lower) || isLikelyNameToken(cand, blockedIndices)) {
          collected.unshift(cand);
          j -= 1;
        } else {
          break;
        }
      }
      // Require at least one non-honorific name token
      if (collected.some((c) => !NAME_HONORIFICS.has(c.lower))) {
        const consumed = new Set(collected.map((c) => c.index));
        consumed.add(i); // consume the postposition too
        const rawName = titleCaseCustomer(collected.map((c) => c.clean).join(' '));
        const resolved = resolveAgainstKnown(
          rawName,
          knownCustomers,
          `customer:before-${tokens[i].lower}`
        );
        return {
          name: resolved.name,
          consumedIndices: consumed,
          signal: resolved.signal,
        };
      }
    }
  }

  // 3. English preposition anchor: "from <Name>", "by <Name>", "to <Name>"
  for (let i = 0; i < tokens.length - 1; i++) {
    const prep = tokens[i].lower;
    if (prep === 'from' || prep === 'by' || prep === 'to') {
      const collected: Token[] = [];
      let j = i + 1;
      while (j < tokens.length && collected.length < 3) {
        const cand = tokens[j];
        if (NAME_HONORIFICS.has(cand.lower) || isLikelyNameToken(cand, blockedIndices)) {
          collected.push(cand);
          j += 1;
        } else {
          break;
        }
      }
      if (collected.some((c) => !NAME_HONORIFICS.has(c.lower))) {
        const consumed = new Set(collected.map((c) => c.index));
        consumed.add(i);
        const rawName = titleCaseCustomer(collected.map((c) => c.clean).join(' '));
        const resolved = resolveAgainstKnown(rawName, knownCustomers, `customer:after-${prep}`);
        return {
          name: resolved.name,
          consumedIndices: consumed,
          signal: resolved.signal,
        };
      }
    }
  }

  // 4. Fallback: first contiguous span of likely name tokens (up to 2 words + optional honorific)
  const collected: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (collected.length === 0) {
      if (isLikelyNameToken(tok, blockedIndices) && !NAME_HONORIFICS.has(tok.lower)) {
        collected.push(tok);
      }
    } else {
      if (
        collected.length < 3 &&
        (NAME_HONORIFICS.has(tok.lower) || isLikelyNameToken(tok, blockedIndices))
      ) {
        collected.push(tok);
      } else {
        break;
      }
    }
  }

  if (collected.length > 0) {
    const rawName = titleCaseCustomer(collected.map((c) => c.clean).join(' '));
    const resolved = resolveAgainstKnown(rawName, knownCustomers, 'customer:fallback');
    return {
      name: resolved.name,
      consumedIndices: new Set(collected.map((c) => c.index)),
      signal: resolved.signal,
    };
  }

  return { name: null, consumedIndices: new Set() };
}

function extractItemDescription(
  tokens: Token[],
  blockedIndices: Set<number>,
  quantitySpans: NumericCandidate[]
): string | undefined {
  const itemTokens: Token[] = [];
  const qtyTokenIndices = new Set<number>();

  // Include quantity + unit + following item word(s)
  for (const q of quantitySpans) {
    if (!q.followedByUnit) continue;
    for (let idx = q.startToken; idx < q.endToken; idx++) qtyTokenIndices.add(idx);
    if (q.endToken < tokens.length && QUANTITY_UNITS.has(tokens[q.endToken].lower)) {
      qtyTokenIndices.add(q.endToken);
    }
  }

  for (const tok of tokens) {
    if (blockedIndices.has(tok.index)) continue;
    if (qtyTokenIndices.has(tok.index)) {
      itemTokens.push(tok);
      continue;
    }
    if (KIRANA_ITEMS.has(tok.lower)) {
      itemTokens.push(tok);
      continue;
    }
    // Keep "aur" / "and" / "+" only between item tokens
    if (
      (tok.lower === 'aur' || tok.lower === 'and' || tok.lower === 'और' || tok.clean === '+') &&
      itemTokens.length > 0
    ) {
      itemTokens.push(tok);
      continue;
    }
    // Keep descriptive words immediately after a quantity+unit (e.g. "2 packet ParleG" or "3 kilo basmati chawal")
    if (
      itemTokens.length > 0 &&
      tok.index === itemTokens[itemTokens.length - 1].index + 1 &&
      !STOPWORDS_NOT_NAME.has(tok.lower) &&
      !NAME_HONORIFICS.has(tok.lower) &&
      !/^\d/.test(tok.clean) &&
      tok.clean !== '₹'
    ) {
      itemTokens.push(tok);
    }
  }

  // Trim trailing connectors like "aur" / "and"
  while (
    itemTokens.length > 0 &&
    (itemTokens[itemTokens.length - 1].lower === 'aur' ||
      itemTokens[itemTokens.length - 1].lower === 'and' ||
      itemTokens[itemTokens.length - 1].lower === 'और' ||
      itemTokens[itemTokens.length - 1].clean === '+')
  ) {
    itemTokens.pop();
  }

  if (itemTokens.length === 0) return undefined;
  return itemTokens.map((t) => t.clean).join(' ');
}

/**
 * Main deterministic Hinglish + Devanagari + English parser for a single ledger line.
 */
export function parseUdhaarLine(rawInput: string, options: ParseOptions = {}): ParseResult {
  const rawText = rawInput.trim();
  const referenceDate = options.referenceDate || todayIso();
  const knownCustomers = options.knownCustomers || [];

  if (!rawText) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'rule',
      reason: 'Empty input',
    };
  }

  const tokens = tokenize(rawText);
  if (tokens.length === 0) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'rule',
      reason: 'No recognizable tokens',
    };
  }

  // 1. Check query intents first ("aaj ka hisaab", "Ramesh ka baaki", etc.)
  const queryMatch = detectQuery(rawText, tokens, knownCustomers);
  if (queryMatch) return queryMatch;

  // 2. Extract date
  const dateInfo = extractDate(rawText, tokens, referenceDate);

  // 3. Extract monetary amount vs item quantities
  const numericCandidates = extractAmountCandidates(tokens, dateInfo.consumedTokenIndices);
  const amountCandidate = selectAmountCandidate(numericCandidates);

  if (!amountCandidate || amountCandidate.value <= 0) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'rule',
      reason: 'Could not detect a valid rupee amount',
    };
  }

  // Build blocked token indices (date + amount + adjacent currency markers)
  const blockedForName = new Set<number>(dateInfo.consumedTokenIndices);
  for (let i = amountCandidate.startToken; i < amountCandidate.endToken; i++) {
    blockedForName.add(i);
  }
  if (
    amountCandidate.startToken > 0 &&
    CURRENCY_WORDS.has(tokens[amountCandidate.startToken - 1].lower)
  ) {
    blockedForName.add(amountCandidate.startToken - 1);
  }
  if (
    amountCandidate.endToken < tokens.length &&
    (CURRENCY_WORDS.has(tokens[amountCandidate.endToken].lower) ||
      tokens[amountCandidate.endToken].clean === '/-')
  ) {
    blockedForName.add(amountCandidate.endToken);
  }

  // Also block quantity + unit spans from being misread as customer names
  const quantitySpans = numericCandidates.filter(
    (c) => c !== amountCandidate && c.followedByUnit
  );
  for (const q of quantitySpans) {
    for (let i = q.startToken; i <= q.endToken && i < tokens.length; i++) {
      blockedForName.add(i);
    }
    // Also block immediately following item word after unit if known item
    if (
      q.endToken + 1 < tokens.length &&
      KIRANA_ITEMS.has(tokens[q.endToken + 1].lower)
    ) {
      blockedForName.add(q.endToken + 1);
    }
  }

  // 4. Extract customer name
  const customerInfo = extractCustomerName(tokens, blockedForName, knownCustomers);
  if (!customerInfo.name) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'rule',
      reason: 'Could not detect customer name',
    };
  }

  // 5. Extract item description
  const blockedForItem = new Set<number>(dateInfo.consumedTokenIndices);
  for (let i = amountCandidate.startToken; i < amountCandidate.endToken; i++) {
    blockedForItem.add(i);
  }
  for (const idx of customerInfo.consumedIndices) {
    blockedForItem.add(idx);
  }
  const item = extractItemDescription(tokens, blockedForItem, quantitySpans);

  // 6. Classify direction
  const directionInfo = classifyDirection(tokens, Boolean(item));

  const matchedSignals: string[] = [];
  if (dateInfo.matchedSignal) matchedSignals.push(dateInfo.matchedSignal);
  matchedSignals.push(`amount:${amountCandidate.sourceText}->${amountCandidate.value}`);
  if (customerInfo.signal) matchedSignals.push(customerInfo.signal);
  matchedSignals.push(...directionInfo.signals);
  if (item) matchedSignals.push(`item:${item}`);

  let confidence = 0.78 + directionInfo.confidenceBoost;
  if (amountCandidate.hasCurrency) confidence += 0.05;
  if (customerInfo.signal && customerInfo.signal !== 'customer:fallback') confidence += 0.05;
  confidence = Math.max(0.35, Math.min(0.99, Math.round(confidence * 100) / 100));

  const warnings: string[] = [];
  if (directionInfo.inferredOnly) {
    warnings.push('No explicit credit/payment keyword found; defaulted to Udhaar (credit given).');
  }

  return {
    kind: 'entry',
    rawText,
    parserUsed: 'rule',
    entry: {
      customerName: customerInfo.name,
      amount: amountCandidate.value,
      direction: directionInfo.direction,
      item,
      date: dateInfo.date,
      confidence,
      matchedSignals,
      warnings: warnings.length > 0 ? warnings : undefined,
    },
  };
}

/**
 * Parses multiple newline-separated entries in one shot.
 */
export function parseUdhaarBatch(rawBlock: string, options: ParseOptions = {}): ParseResult[] {
  return rawBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => parseUdhaarLine(line, options));
}
