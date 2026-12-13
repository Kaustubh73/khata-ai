import { describe, expect, it } from 'vitest';
import {
  findBestCustomerMatch,
  findBestCustomerNameMatch,
  isCrossScriptMatch,
  normalizeCrossScriptName,
  phoneticCanonicalKey,
  transliterateDevanagari,
} from '../src/lib/scriptMatch';
import {
  computeCustomerSummary,
  findMatchingCustomer,
  normalizeCustomerKey,
} from '../src/lib/ledgerEngine';
import { parseUdhaarLine } from '../src/lib/parser';
import { parseNumberWordTokens } from '../src/lib/numberWords';
import { Customer, LedgerEntry } from '../src/types/ledger';

const REF_DATE = '2026-12-13';

describe('Devanagari transliteration & cross-script name normalization', () => {
  it('1. transliterates common Hindi customer names accurately with schwa deletion', () => {
    expect(transliterateDevanagari('रमेश')).toBe('ramesh');
    expect(transliterateDevanagari('सुनीता')).toBe('sunita');
    expect(transliterateDevanagari('राजेश')).toBe('rajesh');
    expect(transliterateDevanagari('प्रिया')).toBe('priya');
    expect(transliterateDevanagari('अमित')).toBe('amit');
    expect(transliterateDevanagari('विक्रम')).toBe('vikram');
    expect(transliterateDevanagari('शर्मा')).toBe('sharma');
    expect(transliterateDevanagari('गुप्ता')).toBe('gupta');
    expect(transliterateDevanagari('दीपक')).toBe('dipak');
  });

  it('2. transliterates nukta consonants, anusvara, chandrabindu, visarga, and Devanagari digits', () => {
    expect(transliterateDevanagari('फ़िरोज़')).toBe('firoz');
    expect(transliterateDevanagari('संतोष')).toBe('santosh');
    expect(transliterateDevanagari('चंपा')).toBe('champa');
    expect(transliterateDevanagari('विक्रम सिंह')).toBe('vikram singh');
    expect(transliterateDevanagari('रमेश १२३४५६७८९०')).toBe('ramesh 1234567890');
  });

  it('3. leaves plain Latin strings untouched in transliterateDevanagari', () => {
    expect(transliterateDevanagari('Ramesh Sharma')).toBe('Ramesh Sharma');
    expect(transliterateDevanagari('Abdul Bhai')).toBe('Abdul Bhai');
  });

  it('4. normalizes cross-script names and strips trailing pure honorifics safely', () => {
    expect(normalizeCrossScriptName('  रमेश   जी ')).toBe('ramesh');
    expect(normalizeCrossScriptName('Ramesh Ji')).toBe('ramesh');
    expect(normalizeCrossScriptName('Abdul Bhai')).toBe('abdul bhai');
    expect(normalizeCrossScriptName('Sunita Devi')).toBe('sunita devi');
  });

  it('5. folds Indian phonetic spelling variants into matching canonical keys', () => {
    expect(phoneticCanonicalKey('Deepak')).toBe(phoneticCanonicalKey('दीपक'));
    expect(phoneticCanonicalKey('Geeta')).toBe(phoneticCanonicalKey('गीता'));
    expect(phoneticCanonicalKey('Meena')).toBe(phoneticCanonicalKey('मीना'));
    expect(phoneticCanonicalKey('Verma')).toBe(phoneticCanonicalKey('वर्मा'));
    expect(phoneticCanonicalKey('Vikram')).toBe(phoneticCanonicalKey('Wikram'));
    expect(phoneticCanonicalKey('Sharma')).toBe(phoneticCanonicalKey('Sarma'));
  });
});

describe('Cross-script matching & false-positive prevention', () => {
  it('6. matches required Devanagari <-> Latin pairs', () => {
    expect(isCrossScriptMatch('Ramesh', 'रमेश')).toBe(true);
    expect(isCrossScriptMatch('Sunita', 'सुनीता')).toBe(true);
    expect(isCrossScriptMatch('Deepak', 'दीपक')).toBe(true);
    expect(isCrossScriptMatch('Priya', 'प्रिया')).toBe(true);
    expect(isCrossScriptMatch('Vikram', 'विक्रम')).toBe(true);
    expect(isCrossScriptMatch('Sharma', 'शर्मा')).toBe(true);
    expect(isCrossScriptMatch('Gupta', 'गुप्ता')).toBe(true);
    expect(isCrossScriptMatch('Verma', 'वर्मा')).toBe(true);
  });

  it('7. matches multi-word full names across scripts', () => {
    expect(isCrossScriptMatch('Ramesh Sharma', 'रमेश शर्मा')).toBe(true);
    expect(isCrossScriptMatch('Mohan Verma', 'मोहन वर्मा')).toBe(true);
    expect(isCrossScriptMatch('Priya Gupta', 'प्रिया गुप्ता')).toBe(true);
    expect(isCrossScriptMatch('Vikram Singh', 'विक्रम सिंह')).toBe(true);
    expect(isCrossScriptMatch('Deepak Yadav', 'दीपक यादव')).toBe(true);
    expect(isCrossScriptMatch('Geeta Didi', 'गीता दीदी')).toBe(true);
  });

  it('8. matches typos with doubled/missing vowels like Rmeshh Bhaiya -> Ramesh Sharma', () => {
    expect(isCrossScriptMatch('Rmeshh', 'Ramesh')).toBe(true);
    expect(isCrossScriptMatch('Rmeshh Bhaiya', 'Ramesh Sharma')).toBe(true);
    expect(isCrossScriptMatch('Suneeta', 'Sunita')).toBe(true);
  });

  it('9. NEVER falsely conflates Ramesh vs Rajesh (Latin or Devanagari)', () => {
    expect(isCrossScriptMatch('Ramesh', 'Rajesh')).toBe(false);
    expect(isCrossScriptMatch('रमेश', 'राजेश')).toBe(false);
    expect(isCrossScriptMatch('रमेश', 'Rajesh')).toBe(false);
    expect(isCrossScriptMatch('Ramesh', 'राजेश')).toBe(false);
  });

  it('10. NEVER falsely conflates Amit vs Anil or other distinct Indian names', () => {
    expect(isCrossScriptMatch('Amit', 'Anil')).toBe(false);
    expect(isCrossScriptMatch('अमित', 'अनिल')).toBe(false);
    expect(isCrossScriptMatch('Amit', 'Ajit')).toBe(false);
    expect(isCrossScriptMatch('Ramesh', 'Mahesh')).toBe(false);
    expect(isCrossScriptMatch('Ramesh', 'Suresh')).toBe(false);
    expect(isCrossScriptMatch('Raju', 'Raja')).toBe(false);
    expect(isCrossScriptMatch('Sunita', 'Anita')).toBe(false);
  });

  it('11. does not match two full names with conflicting surnames', () => {
    expect(isCrossScriptMatch('Ramesh Sharma', 'Ramesh Verma')).toBe(false);
    expect(isCrossScriptMatch('रमेश वर्मा', 'Ramesh Sharma')).toBe(false);
  });

  it('12. findBestCustomerMatch matches unique first names but refuses ambiguous ones', () => {
    const uniqueList = [
      { id: 'c1', name: 'Ramesh Sharma' },
      { id: 'c2', name: 'Sunita Devi' },
      { id: 'c3', name: 'Deepak Yadav' },
    ];
    expect(findBestCustomerMatch('रमेश', uniqueList)?.id).toBe('c1');
    expect(findBestCustomerMatch('दीपक', uniqueList)?.id).toBe('c3');
    expect(findBestCustomerMatch('राजेश', uniqueList)).toBeUndefined();

    const ambiguousList = [
      { id: 'c1', name: 'Ramesh Sharma' },
      { id: 'c2', name: 'Ramesh Verma' },
    ];
    expect(findBestCustomerMatch('रमेश', ambiguousList)).toBeUndefined();
    expect(findBestCustomerMatch('रमेश वर्मा', ambiguousList)?.id).toBe('c2');
  });

  it('13. findBestCustomerNameMatch resolves across both script directions', () => {
    expect(findBestCustomerNameMatch('रमेश', ['Ramesh', 'Sunita'])).toBe('Ramesh');
    expect(findBestCustomerNameMatch('Ramesh', ['रमेश', 'सुनीता'])).toBe('रमेश');
    expect(findBestCustomerNameMatch('Rajesh', ['Ramesh', 'Sunita'])).toBeUndefined();
  });
});

describe('LedgerEngine cross-script consolidation & key compatibility', () => {
  it('14. normalizeCustomerKey produces identical keys for Latin and Devanagari names', () => {
    expect(normalizeCustomerKey('Ramesh')).toBe(normalizeCustomerKey('रमेश'));
    expect(normalizeCustomerKey('Ramesh  Sharma')).toBe(normalizeCustomerKey('रमेश शर्मा'));
    expect(normalizeCustomerKey('Sunita')).toBe(normalizeCustomerKey('सुनीता'));
    expect(normalizeCustomerKey('Priya Gupta')).toBe(normalizeCustomerKey('प्रिया गुप्ता'));
    expect(normalizeCustomerKey('Ramesh')).not.toBe(normalizeCustomerKey('Rajesh'));
  });

  it('15. findMatchingCustomer consolidates Devanagari entry onto existing Latin customer ledger', () => {
    const customers: Customer[] = [
      { id: 'c_ramesh', name: 'Ramesh Sharma', createdAt: '2026-10-01T09:00:00.000Z' },
      { id: 'c_sunita', name: 'Sunita Devi', createdAt: '2026-10-01T09:00:00.000Z' },
    ];

    const matched = findMatchingCustomer('रमेश', customers);
    expect(matched?.id).toBe('c_ramesh');

    const entries: LedgerEntry[] = [
      {
        id: 'e1',
        customerId: 'c_ramesh',
        customerName: 'Ramesh Sharma',
        amount: 300,
        direction: 'credit_given',
        date: '2026-12-10',
        rawText: 'Ramesh 300 udhaar',
        source: 'rule',
        confidence: 0.95,
        createdAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 'e2',
        customerId: matched!.id,
        customerName: matched!.name,
        amount: 200,
        direction: 'credit_given',
        date: '2026-12-12',
        rawText: 'रमेश 200 दूध उधार',
        source: 'rule',
        confidence: 0.95,
        createdAt: '2026-12-12T10:00:00.000Z',
      },
    ];

    const summary = computeCustomerSummary(customers[0], entries, REF_DATE);
    expect(summary.totalCredit).toBe(500);
    expect(summary.balance).toBe(500);
    expect(summary.entryCount).toBe(2);
  });
});

describe('Parser cross-script customer resolution & tricky fractional Hinglish amounts', () => {
  it('16. resolves Devanagari input "रमेश 200 दूध उधार" to existing Latin customer "Ramesh"', () => {
    const res = parseUdhaarLine('रमेश 200 दूध उधार', {
      referenceDate: REF_DATE,
      knownCustomers: ['Ramesh', 'Sunita'],
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Ramesh');
    expect(res.entry?.amount).toBe(200);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('17. resolves Latin input "Sunita 300 doodh udhaar" to existing Devanagari customer "सुनीता"', () => {
    const res = parseUdhaarLine('Sunita 300 doodh udhaar', {
      referenceDate: REF_DATE,
      knownCustomers: ['रमेश', 'सुनीता'],
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('सुनीता');
    expect(res.entry?.amount).toBe(300);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('18. resolves Hinglish typo "Rmeshh bhaiya ko 250rs aata udhar likho" to "Ramesh Sharma"', () => {
    const res = parseUdhaarLine('Rmeshh bhaiya ko 250rs aata udhar likho', {
      referenceDate: REF_DATE,
      knownCustomers: ['Ramesh Sharma', 'Sunita Devi'],
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Ramesh Sharma');
    expect(res.entry?.amount).toBe(250);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('19. parses all required Hinglish fractional amounts accurately', () => {
    expect(parseNumberWordTokens(['dhai', 'sau'])).toBe(250);
    expect(parseNumberWordTokens(['sava', 'do', 'sau'])).toBe(225);
    expect(parseNumberWordTokens(['sava', 'sau'])).toBe(125);
    expect(parseNumberWordTokens(['dedh', 'sau'])).toBe(150);
    expect(parseNumberWordTokens(['saade', 'teen', 'sau'])).toBe(350);
    expect(parseNumberWordTokens(['saade', 'char', 'sau'])).toBe(450);
    expect(parseNumberWordTokens(['paune', 'do', 'sau'])).toBe(175);
    expect(parseNumberWordTokens(['paune', 'teen', 'sau'])).toBe(275);
    expect(parseNumberWordTokens(['dhai', 'hazar'])).toBe(2500);
    expect(parseNumberWordTokens(['dedh', 'hazar'])).toBe(1500);
  });

  it('20. parses Devanagari fractional amounts accurately (including without-nukta variants)', () => {
    expect(parseNumberWordTokens(['ढाई', 'सौ'])).toBe(250);
    expect(parseNumberWordTokens(['सवा', 'दो', 'सौ'])).toBe(225);
    expect(parseNumberWordTokens(['डेढ़', 'सौ'])).toBe(150);
    expect(parseNumberWordTokens(['डेढ', 'सौ'])).toBe(150);
    expect(parseNumberWordTokens(['साढ़े', 'तीन', 'सौ'])).toBe(350);
    expect(parseNumberWordTokens(['साढे', 'चार', 'सौ'])).toBe(450);
    expect(parseNumberWordTokens(['पौने', 'दो', 'सौ'])).toBe(175);
    expect(parseNumberWordTokens(['ढाई', 'हजार'])).toBe(2500);
    expect(parseNumberWordTokens(['डेढ़', 'हज़ार'])).toBe(1500);
  });

  it('21. parses full Devanagari sentence with fractional amount and cross-script customer match', () => {
    const res = parseUdhaarLine('सुनीता को ढाई सौ रुपये दूध उधार', {
      referenceDate: REF_DATE,
      knownCustomers: ['Ramesh Sharma', 'Sunita Devi'],
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Sunita Devi');
    expect(res.entry?.amount).toBe(250);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item).toContain('दूध');
  });

  it('22. parses full Hinglish sentences with sava do sau and paune teen sau', () => {
    const r1 = parseUdhaarLine('Ramesh ko sava do sau chini udhaar', {
      referenceDate: REF_DATE,
      knownCustomers: ['Ramesh Sharma'],
    });
    expect(r1.kind).toBe('entry');
    expect(r1.entry?.customerName).toBe('Ramesh Sharma');
    expect(r1.entry?.amount).toBe(225);
    expect(r1.entry?.direction).toBe('credit_given');

    const r2 = parseUdhaarLine('Deepak ne paune teen sau wapas diye', {
      referenceDate: REF_DATE,
      knownCustomers: ['Deepak Yadav'],
    });
    expect(r2.kind).toBe('entry');
    expect(r2.entry?.customerName).toBe('Deepak Yadav');
    expect(r2.entry?.amount).toBe(275);
    expect(r2.entry?.direction).toBe('payment_received');
  });

  it('23. resolves cross-script customer_balance query to known customer', () => {
    const q = parseUdhaarLine('रमेश का हिसाब', {
      knownCustomers: ['Ramesh Sharma', 'Sunita Devi'],
    });
    expect(q.kind).toBe('query');
    expect(q.queryType).toBe('customer_balance');
    expect(q.queryCustomer).toBe('Ramesh Sharma');
  });
});
