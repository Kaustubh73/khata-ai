import { ADAPTION_MODEL } from './adaptionConfig';

export interface BenchmarkMetric {
  id: 'parse_accuracy' | 'tricky_regional_accuracy' | 'median_latency' | 'fallback_schema_pass_rate';
  label: string;
  offlineValue: number | null;
  adaptionValue: number | null;
  unit: '%' | 'ms';
  description: string;
}

export interface BenchmarkCategory {
  category: string;
  n: number;
  rulesCorrect: number;
  hybridCorrect: number;
}

export interface BenchmarkWin {
  text: string;
  rules: string;
  adaption: string;
}

export interface AdaptionBenchmarkSummary {
  measured: boolean;
  statusLabel: string;
  model: string;
  datasetName: string;
  datasetId: string;
  datasetFile: string;
  sampleCount: number | null;
  lastRunAt: string | null;
  rulesV1AccuracyPct: number;
  rulesV2AccuracyPct: number;
  smartHybridAccuracyPct: number;
  adaptionEscalationPct: number;
  offlineHandledPct: number;
  smartGate: string;
  notes: string;
  metrics: BenchmarkMetric[];
  categories: BenchmarkCategory[];
  wins: BenchmarkWin[];
}

/**
 * Real measured benchmark (13 Dec 2026, 15:33 IST): 56 hand-labelled kirana udhaar notes
 * (khata_udhaar_eval.csv, uploaded to Adaption as dataset 3b533559-16b6-4223-8828-453144fb8caf).
 * Correct = customer (any script) + amount + direction all match gold.
 * Hybrid = offline rules + smart gate -> Adaption ${ADAPTION_MODEL} via the Modal proxy.
 */
export const ADAPTION_BENCHMARK: AdaptionBenchmarkSummary = {
  measured: true,
  statusLabel: 'Measured live · 56 cases · 13 Dec 2026',
  model: ADAPTION_MODEL,
  datasetName: 'khata_udhaar_eval (Hinglish · Devanagari · regional · typos · multi-item)',
  datasetId: '3b533559-16b6-4223-8828-453144fb8caf',
  datasetFile: 'khata_udhaar_eval.csv',
  sampleCount: 56,
  lastRunAt: '2026-12-13T10:03:06.452Z',
  rulesV1AccuracyPct: 75.0,
  rulesV2AccuracyPct: 80.4,
  smartHybridAccuracyPct: 96.4,
  adaptionEscalationPct: 28.6,
  offlineHandledPct: 71.4,
  smartGate: 'Escalate if confidence < 0.75, OR customer not in ledger, OR 2+ numbers in the note',
  notes:
    'Rules-only 75.0% (v1 parser; 80.4% with the v2 parser) -> 96.4% Smart Hybrid (54/56). Only 28.6% of notes go to the cloud; 71.4% stay offline in ~0.05 ms. Median Adaption round-trip ~1.0 s. Two misses: a Tamil "kadan vangittaru" note read as a payment, and "settle ho gaya" kept offline as credit. Case 11 (sava do sau = 225) was relabelled after the first run.',
  metrics: [
    {
      id: 'parse_accuracy',
      label: 'Overall Accuracy (56 cases)',
      offlineValue: 75.0,
      adaptionValue: 96.4,
      unit: '%',
      description: 'Exact match on customer, rupee amount and credit/payment direction. Offline = v1 rules; Adaption column = smart hybrid.',
    },
    {
      id: 'tricky_regional_accuracy',
      label: 'Hard Notes Accuracy (25 cases)',
      offlineValue: 44.0,
      adaptionValue: 92.0,
      unit: '%',
      description: 'Typos, multi-item bills, regional Tamil/Marathi/Kannada/Bengali phrases and slang: rules 11/25 vs hybrid 23/25.',
    },
    {
      id: 'median_latency',
      label: 'Median Latency',
      offlineValue: 0.05,
      adaptionValue: 1011,
      unit: 'ms',
      description: 'Offline deterministic parse vs Adaption proxy round-trip (only paid on the 28.6% escalated notes).',
    },
    {
      id: 'fallback_schema_pass_rate',
      label: 'Schema Pass Rate',
      offlineValue: 100,
      adaptionValue: 98.2,
      unit: '%',
      description: 'Adaption responses passing strict ledger JSON validation (55/56; 1 rate-limited). Failures fall back to the offline draft.',
    },
  ],
  categories: [
    { category: 'Easy Hinglish', n: 8, rulesCorrect: 8, hybridCorrect: 8 },
    { category: 'Hindi number words', n: 8, rulesCorrect: 8, hybridCorrect: 8 },
    { category: 'Devanagari', n: 8, rulesCorrect: 8, hybridCorrect: 8 },
    { category: 'Typos', n: 6, rulesCorrect: 1, hybridCorrect: 6 },
    { category: 'Slang', n: 6, rulesCorrect: 5, hybridCorrect: 5 },
    { category: 'Multi-item bills', n: 5, rulesCorrect: 0, hybridCorrect: 5 },
    { category: 'Regional languages', n: 8, rulesCorrect: 5, hybridCorrect: 7 },
    { category: 'English', n: 4, rulesCorrect: 4, hybridCorrect: 4 },
    { category: 'Mixed script', n: 3, rulesCorrect: 3, hybridCorrect: 3 },
  ],
  wins: [
    { text: 'Sunita: atta 250, dal 140, cheeni 50 - sab udhaar', rules: 'Sunita · ₹50', adaption: 'Sunita · ₹440 · credit' },
    { text: 'Ramesh ne 2 kilo chawal 120 aur 1 litre tel 180 udhaar liya', rules: 'Ramesh · ₹180', adaption: 'Ramesh · ₹300 · credit' },
    { text: 'ramsh ne 200 ka atta lia udhar', rules: '"Ramsh" (new customer)', adaption: 'Ramesh · ₹200 · credit' },
    { text: 'Sunita ne 500 rupaye bharle', rules: 'credit (wrong)', adaption: 'Sunita · ₹500 · payment' },
    { text: 'geeta ne 700 rs de dye', rules: 'credit (wrong)', adaption: 'Geeta · ₹700 · payment' },
  ],
};
