import { describe, expect, it } from 'vitest';
import { parseUdhaarBatch, parseUdhaarLine } from '../src/lib/parser';
import { normalizeDevanagariDigits, parseNumberWordTokens } from '../src/lib/numberWords';

const REF_DATE = '2026-12-13';

describe('Number words & Devanagari digit normalization', () => {
  it('1. converts Devanagari digits to ASCII digits', () => {
    expect(normalizeDevanagariDigits('₹१,२५०.५०')).toBe('₹1,250.50');
  });

  it('2. parses basic Hindi cardinals (do sau, paanch sau)', () => {
    expect(parseNumberWordTokens(['do', 'sau'])).toBe(200);
    expect(parseNumberWordTokens(['paanch', 'sau'])).toBe(500);
  });

  it('3. parses dedh sau and dhai sau', () => {
    expect(parseNumberWordTokens(['dedh', 'sau'])).toBe(150);
    expect(parseNumberWordTokens(['dhai', 'sau'])).toBe(250);
  });

  it('4. parses saade compounds (saade teen sau, saade chaar sau, saade do hazaar)', () => {
    expect(parseNumberWordTokens(['saade', 'teen', 'sau'])).toBe(350);
    expect(parseNumberWordTokens(['saade', 'chaar', 'sau'])).toBe(450);
    expect(parseNumberWordTokens(['saade', 'do', 'hazaar'])).toBe(2500);
  });

  it('5. parses sawa and paune idioms (sawa sau, paune do sau, paune hazaar)', () => {
    expect(parseNumberWordTokens(['sawa', 'sau'])).toBe(125);
    expect(parseNumberWordTokens(['paune', 'do', 'sau'])).toBe(175);
    expect(parseNumberWordTokens(['paune', 'hazaar'])).toBe(750);
  });

  it('6. parses Devanagari number words (डेढ़ सौ, ढाई हजार, साढ़े तीन सौ)', () => {
    expect(parseNumberWordTokens(['डेढ़', 'सौ'])).toBe(150);
    expect(parseNumberWordTokens(['ढाई', 'हजार'])).toBe(2500);
    expect(parseNumberWordTokens(['साढ़े', 'तीन', 'सौ'])).toBe(350);
  });

  it('7. parses compound hundreds + tens (ek hazaar do sau pachas)', () => {
    expect(parseNumberWordTokens(['ek', 'hazaar', 'do', 'sau', 'pachas'])).toBe(1250);
  });

  it('8. parses English number words (two hundred fifty)', () => {
    expect(parseNumberWordTokens(['two', 'hundred', 'fifty'])).toBe(250);
  });
});

describe('Hinglish udhaar & payment parsing', () => {
  it('9. parses "Ramesh ne 200 udhaar liya"', () => {
    const res = parseUdhaarLine('Ramesh ne 200 udhaar liya', { referenceDate: REF_DATE });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Ramesh');
    expect(res.entry?.amount).toBe(200);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.date).toBe(REF_DATE);
  });

  it('10. parses "Sunita ne 500 wapas diye"', () => {
    const res = parseUdhaarLine('Sunita ne 500 wapas diye', { referenceDate: REF_DATE });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Sunita');
    expect(res.entry?.amount).toBe(500);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('11. parses "Ramesh ko 3 kilo chawal 180 mein diye udhaar" separating qty from price', () => {
    const res = parseUdhaarLine('Ramesh ko 3 kilo chawal 180 mein diye udhaar', {
      referenceDate: REF_DATE,
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('Ramesh');
    expect(res.entry?.amount).toBe(180);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item?.toLowerCase()).toContain('3 kilo chawal');
  });

  it('12. disambiguates ergative "ne ... diye" (payment) vs dative "ko ... diye" (credit)', () => {
    const pay = parseUdhaarLine('Ramesh ne 400 diye', { referenceDate: REF_DATE });
    const cred = parseUdhaarLine('Ramesh ko 400 diye', { referenceDate: REF_DATE });
    expect(pay.entry?.direction).toBe('payment_received');
    expect(cred.entry?.direction).toBe('credit_given');
  });

  it('13. parses "Mohan se 300 mile" as payment received', () => {
    const res = parseUdhaarLine('Mohan se 300 mile', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Mohan');
    expect(res.entry?.amount).toBe(300);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('14. parses "Abdul Bhai ne paanch sau jama kiye"', () => {
    const res = parseUdhaarLine('Abdul Bhai ne paanch sau jama kiye', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Abdul Bhai');
    expect(res.entry?.amount).toBe(500);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('15. parses "Vikram ne do hazaar chukaye"', () => {
    const res = parseUdhaarLine('Vikram ne do hazaar chukaye', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Vikram');
    expect(res.entry?.amount).toBe(2000);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('16. parses "Geeta Didi 2L sarson tel aur 5kg atta 640 baaki"', () => {
    const res = parseUdhaarLine('Geeta Didi 2L sarson tel aur 5kg atta 640 baaki', {
      referenceDate: REF_DATE,
    });
    expect(res.entry?.customerName).toBe('Geeta Didi');
    expect(res.entry?.amount).toBe(640);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item?.toLowerCase()).toContain('sarson tel');
    expect(res.entry?.item?.toLowerCase()).toContain('atta');
  });

  it('17. parses "Priya ko 500 gm cheeni 45 udhar"', () => {
    const res = parseUdhaarLine('Priya ko 500 gm cheeni 45 udhar', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Priya');
    expect(res.entry?.amount).toBe(45);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item?.toLowerCase()).toContain('500 gm cheeni');
  });

  it('18. parses "Raju ne saade teen sau rupaye udhaar liye"', () => {
    const res = parseUdhaarLine('Raju ne saade teen sau rupaye udhaar liye', {
      referenceDate: REF_DATE,
    });
    expect(res.entry?.customerName).toBe('Raju');
    expect(res.entry?.amount).toBe(350);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('19. parses "Anita ne dedh sau wapas kiye"', () => {
    const res = parseUdhaarLine('Anita ne dedh sau wapas kiye', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Anita');
    expect(res.entry?.amount).toBe(150);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('20. parses "Paune do sau rupaye udhar Raju"', () => {
    const res = parseUdhaarLine('Paune do sau rupaye udhar Raju', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Raju');
    expect(res.entry?.amount).toBe(175);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('21. parses "Sawa sau rupay jama Meena"', () => {
    const res = parseUdhaarLine('Sawa sau rupay jama Meena', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Meena');
    expect(res.entry?.amount).toBe(125);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('22. parses "Deepak ne dhai sau ka doodh aur bread liya"', () => {
    const res = parseUdhaarLine('Deepak ne dhai sau ka doodh aur bread liya', {
      referenceDate: REF_DATE,
    });
    expect(res.entry?.customerName).toBe('Deepak');
    expect(res.entry?.amount).toBe(250);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item?.toLowerCase()).toContain('doodh');
  });

  it('23. ignores imperative Hindi verb "do" in "Ramesh 300 udhaar likh do"', () => {
    const res = parseUdhaarLine('Ramesh 300 udhaar likh do', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Ramesh');
    expect(res.entry?.amount).toBe(300);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('24. parses "Santosh ne 400 UPI bheje"', () => {
    const res = parseUdhaarLine('Santosh ne 400 UPI bheje', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Santosh');
    expect(res.entry?.amount).toBe(400);
    expect(res.entry?.direction).toBe('payment_received');
  });
});

describe('Currency formats & shorthand amounts', () => {
  it('25. parses ₹ symbol stuck to number ("₹1,250 udhaar Ramesh")', () => {
    const res = parseUdhaarLine('₹1,250 udhaar Ramesh', { referenceDate: REF_DATE });
    expect(res.entry?.amount).toBe(1250);
    expect(res.entry?.customerName).toBe('Ramesh');
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('26. parses Rs. prefix with Indian lakh/thousand comma ("Mohan Rs.2,500 jama")', () => {
    const res = parseUdhaarLine('Mohan Rs.2,500 jama', { referenceDate: REF_DATE });
    expect(res.entry?.amount).toBe(2500);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('27. parses /- suffix ("Sunita 750/- wapas")', () => {
    const res = parseUdhaarLine('Sunita 750/- wapas', { referenceDate: REF_DATE });
    expect(res.entry?.amount).toBe(750);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('28. parses k shorthand ("Abdul Bhai 2.5k jama")', () => {
    const res = parseUdhaarLine('Abdul Bhai 2.5k jama', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Abdul Bhai');
    expect(res.entry?.amount).toBe(2500);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('29. parses decimal rupee amounts ("Priya 145.50 atta udhaar")', () => {
    const res = parseUdhaarLine('Priya 145.50 atta udhaar', { referenceDate: REF_DATE });
    expect(res.entry?.amount).toBe(145.5);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('30. ignores 10-digit mobile numbers when picking amount', () => {
    const res = parseUdhaarLine('Ramesh 9876543210 ne 450 udhaar liya', {
      referenceDate: REF_DATE,
    });
    expect(res.entry?.amount).toBe(450);
    expect(res.entry?.customerName).toBe('Ramesh');
  });
});

describe('Devanagari Hindi parsing', () => {
  it('31. parses "रमेश ने 200 उधार लिए"', () => {
    const res = parseUdhaarLine('रमेश ने 200 उधार लिए', { referenceDate: REF_DATE });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('रमेश');
    expect(res.entry?.amount).toBe(200);
    expect(res.entry?.direction).toBe('credit_given');
  });

  it('32. parses Devanagari digits "सुनीता ने ५०० रुपये वापस दिए"', () => {
    const res = parseUdhaarLine('सुनीता ने ५०० रुपये वापस दिए', { referenceDate: REF_DATE });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('सुनीता');
    expect(res.entry?.amount).toBe(500);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('33. parses "कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"', () => {
    const res = parseUdhaarLine('कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए', {
      referenceDate: REF_DATE,
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('प्रिया गुप्ता');
    expect(res.entry?.amount).toBe(150);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.date).toBe('2026-12-12');
  });

  it('34. parses "रमेश को ३ किलो चावल १८० में दिए उधार"', () => {
    const res = parseUdhaarLine('रमेश को ३ किलो चावल १८० में दिए उधार', {
      referenceDate: REF_DATE,
    });
    expect(res.kind).toBe('entry');
    expect(res.entry?.customerName).toBe('रमेश');
    expect(res.entry?.amount).toBe(180);
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.item).toContain('चावल');
  });

  it('35. parses "परसों मोहन से १२५० मिले"', () => {
    const res = parseUdhaarLine('परसों मोहन से १२५० मिले', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('मोहन');
    expect(res.entry?.amount).toBe(1250);
    expect(res.entry?.direction).toBe('payment_received');
    expect(res.entry?.date).toBe('2026-12-11');
  });
});

describe('Date extraction', () => {
  it('36. resolves "kal" to yesterday', () => {
    const res = parseUdhaarLine('Kal Ramesh ne 250 udhaar liya', { referenceDate: REF_DATE });
    expect(res.entry?.date).toBe('2026-12-12');
    expect(res.entry?.customerName).toBe('Ramesh');
  });

  it('37. resolves "parso" to 2 days ago', () => {
    const res = parseUdhaarLine('Sunita ne 300 wapas diye parso', { referenceDate: REF_DATE });
    expect(res.entry?.date).toBe('2026-12-11');
  });

  it('38. resolves "tarso" to 3 days ago', () => {
    const res = parseUdhaarLine('Tarso Mohan ne 180 udhaar liya', { referenceDate: REF_DATE });
    expect(res.entry?.date).toBe('2026-12-10');
  });

  it('39. resolves "4 din pehle" to 4 days ago', () => {
    const res = parseUdhaarLine('4 din pehle Vikram ne 900 chukaye', { referenceDate: REF_DATE });
    expect(res.entry?.date).toBe('2026-12-09');
    expect(res.entry?.amount).toBe(900);
  });

  it('40. resolves "pichle hafte" / "last week" to 7 days ago', () => {
    const res = parseUdhaarLine('pichle hafte Geeta ne 420 udhaar liya', {
      referenceDate: REF_DATE,
    });
    expect(res.entry?.date).toBe('2026-12-06');
  });

  it('41. resolves DD/MM and DD-MM-YYYY formats', () => {
    const r1 = parseUdhaarLine('Ramesh 500 jama 05/12', { referenceDate: REF_DATE });
    const r2 = parseUdhaarLine('Sunita 220 udhaar 28-11-2026', { referenceDate: REF_DATE });
    expect(r1.entry?.date).toBe('2026-12-05');
    expect(r2.entry?.date).toBe('2026-11-28');
  });

  it('42. resolves "10 Dec" and "8 tarikh"', () => {
    const r1 = parseUdhaarLine('10 Dec Priya paid 350', { referenceDate: REF_DATE });
    const r2 = parseUdhaarLine('8 tarikh Raju ne 200 udhaar liya', { referenceDate: REF_DATE });
    expect(r1.entry?.date).toBe('2026-12-10');
    expect(r2.entry?.date).toBe('2026-12-08');
  });
});

describe('English entries, known customer matching, queries & edge cases', () => {
  it('43. parses English payment "Paid 600 by Deepak"', () => {
    const res = parseUdhaarLine('Paid 600 by Deepak', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Deepak');
    expect(res.entry?.amount).toBe(600);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('44. parses English payment "Received Rs 850 from Kavita Joshi"', () => {
    const res = parseUdhaarLine('Received Rs 850 from Kavita Joshi', { referenceDate: REF_DATE });
    expect(res.entry?.customerName).toBe('Kavita Joshi');
    expect(res.entry?.amount).toBe(850);
    expect(res.entry?.direction).toBe('payment_received');
  });

  it('45. matches known multi-word customer name cleanly', () => {
    const res = parseUdhaarLine('ramesh sharma 320 tel udhaar', {
      referenceDate: REF_DATE,
      knownCustomers: ['Ramesh Sharma', 'Sunita Devi'],
    });
    expect(res.entry?.customerName).toBe('Ramesh Sharma');
    expect(res.entry?.amount).toBe(320);
  });

  it('46. recognizes "aaj ka hisaab" and "आज का हिसाब" as today_summary query', () => {
    const r1 = parseUdhaarLine('aaj ka hisaab');
    const r2 = parseUdhaarLine('आज का हिसाब');
    expect(r1.kind).toBe('query');
    expect(r1.queryType).toBe('today_summary');
    expect(r2.kind).toBe('query');
    expect(r2.queryType).toBe('today_summary');
  });

  it('47. recognizes customer balance queries ("Ramesh ka hisaab", "Sunita kitna baaki")', () => {
    const r1 = parseUdhaarLine('Ramesh ka hisaab');
    const r2 = parseUdhaarLine('Sunita kitna baaki');
    expect(r1.kind).toBe('query');
    expect(r1.queryType).toBe('customer_balance');
    expect(r1.queryCustomer).toBe('Ramesh');
    expect(r2.queryType).toBe('customer_balance');
    expect(r2.queryCustomer).toBe('Sunita');
  });

  it('48. recognizes "kul udhaar" and "top debtors" queries', () => {
    expect(parseUdhaarLine('kul udhaar').queryType).toBe('total_outstanding');
    expect(parseUdhaarLine('top debtors').queryType).toBe('top_debtors');
  });

  it('49. returns unparsed when amount is missing or only quantity exists', () => {
    expect(parseUdhaarLine('Ramesh ne chawal liya').kind).toBe('unparsed');
    expect(parseUdhaarLine('Ramesh 3 kilo chawal').kind).toBe('unparsed');
    expect(parseUdhaarLine('   ').kind).toBe('unparsed');
  });

  it('50. returns unparsed when customer name is missing', () => {
    const res = parseUdhaarLine('200 udhaar liya');
    expect(res.kind).toBe('unparsed');
    expect(res.reason).toContain('customer');
  });

  it('51. emits a warning on bare "Ramesh 200" with inferred direction', () => {
    const res = parseUdhaarLine('Ramesh 200', { referenceDate: REF_DATE });
    expect(res.kind).toBe('entry');
    expect(res.entry?.direction).toBe('credit_given');
    expect(res.entry?.warnings?.length).toBeGreaterThan(0);
    expect(res.entry!.confidence).toBeLessThan(0.75);
  });

  it('52. parses multi-line batch entries', () => {
    const batch = parseUdhaarBatch(
      'Ramesh ne 200 udhaar liya\nSunita ne 500 wapas diye\naaj ka hisaab',
      { referenceDate: REF_DATE }
    );
    expect(batch).toHaveLength(3);
    expect(batch[0].entry?.amount).toBe(200);
    expect(batch[1].entry?.direction).toBe('payment_received');
    expect(batch[2].kind).toBe('query');
  });
});
