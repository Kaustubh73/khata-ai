import { Customer, Direction, LedgerEntry } from '../types/ledger';
import { shiftIsoDate, todayIso } from './dateUtils';

export interface ExampleInput {
  text: string;
  tag: string;
  hint: string;
}

export const TRY_EXAMPLES: ExampleInput[] = [
  {
    text: 'Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar',
    tag: 'Item + Qty + Credit',
    hint: 'Separates "3 kilo" quantity from ₹180 price',
  },
  {
    text: 'Sunita Devi ne 500 wapas diye',
    tag: 'Hinglish Payment',
    hint: 'Ergative "ne ... wapas diye" → Payment Received',
  },
  {
    text: 'Kal Abdul Bhai ne saade teen sau rupaye udhaar liye',
    tag: 'Number Words + Date',
    hint: '"kal" = yesterday, "saade teen sau" = ₹350',
  },
  {
    text: 'कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए',
    tag: 'Devanagari Hindi',
    hint: 'Devanagari script + "डेढ़ सौ" = ₹150',
  },
  {
    text: 'सुनीता देवी ने ५०० रुपये वापस दिए परसों',
    tag: 'Hindi Digits + Parso',
    hint: 'Devanagari digits ५०० → ₹500, 2 days ago',
  },
  {
    text: 'Mohan Verma se ₹1,250 mile UPI',
    tag: 'Currency + UPI',
    hint: 'Indian comma format + "se ... mile" → Payment',
  },
  {
    text: 'Geeta Didi 2L sarson tel aur 5kg atta 640 baaki',
    tag: 'Multi-item Credit',
    hint: 'Extracts both grocery items cleanly',
  },
  {
    text: 'aaj ka hisaab',
    tag: 'Voice/Text Query',
    hint: 'Instant summary of today’s udhaar & collections',
  },
];

interface SeedCustomerSpec {
  id: string;
  name: string;
  phone: string;
  note: string;
  txns: Array<{
    daysAgo: number;
    amount: number;
    direction: Direction;
    item?: string;
    rawText: string;
  }>;
}

const DEMO_SPECS: SeedCustomerSpec[] = [
  {
    id: 'cust_ramesh',
    name: 'Ramesh Sharma',
    phone: '9876543210',
    note: 'Sector 4, regular monthly grocery',
    txns: [
      { daysAgo: 42, amount: 1450, direction: 'credit_given', item: '10kg atta, 5kg chawal, 2L tel', rawText: 'Ramesh Sharma 10kg atta 5kg chawal 2L tel 1450 udhaar' },
      { daysAgo: 35, amount: 600, direction: 'payment_received', rawText: 'Ramesh Sharma ne 600 wapas diye' },
      { daysAgo: 28, amount: 520, direction: 'credit_given', item: '2kg toor dal, 1kg ghee', rawText: 'Ramesh Sharma ko 2kg toor dal 1kg ghee 520 udhaar' },
      { daysAgo: 18, amount: 380, direction: 'credit_given', item: 'chai patti, cheeni, biscuit', rawText: 'Ramesh Sharma ne 380 ka rashan liya udhaar' },
      { daysAgo: 9, amount: 400, direction: 'payment_received', rawText: 'Ramesh Sharma se 400 mile cash' },
      { daysAgo: 2, amount: 290, direction: 'credit_given', item: '3 kilo chawal, 1kg namak', rawText: 'Parso Ramesh Sharma ko 3 kilo chawal 290 mein diye udhaar' },
      { daysAgo: 0, amount: 180, direction: 'credit_given', item: '2 packet doodh, bread, ande', rawText: 'Ramesh Sharma ko 2 packet doodh bread ande 180 udhaar' },
    ],
  },
  {
    id: 'cust_sunita',
    name: 'Sunita Devi',
    phone: '9811223344',
    note: 'Near Hanuman Mandir',
    txns: [
      { daysAgo: 38, amount: 920, direction: 'credit_given', item: '5kg atta, 2L refined tel', rawText: 'Sunita Devi 5kg atta 2L refined tel 920 baaki' },
      { daysAgo: 25, amount: 920, direction: 'payment_received', rawText: 'Sunita Devi ne 920 wapas diye' },
      { daysAgo: 15, amount: 680, direction: 'credit_given', item: 'rashan saman', rawText: 'Sunita Devi ko 680 ka rashan diya udhaar' },
      { daysAgo: 6, amount: 320, direction: 'credit_given', item: '1kg paneer, dahi, masale', rawText: 'Sunita Devi 320 paneer dahi masale udhaar' },
      { daysAgo: 1, amount: 500, direction: 'payment_received', rawText: 'Kal Sunita Devi ne 500 wapas diye UPI' },
    ],
  },
  {
    id: 'cust_abdul',
    name: 'Abdul Bhai',
    phone: '9820445566',
    note: 'Tailor shop opposite lane',
    txns: [
      { daysAgo: 44, amount: 1850, direction: 'credit_given', item: '15kg basmati chawal, 3L tel', rawText: 'Abdul Bhai ko 15kg basmati chawal 3L tel 1850 udhaar' },
      { daysAgo: 33, amount: 750, direction: 'credit_given', item: 'cheeni 5kg, chai patti', rawText: 'Abdul Bhai 750 cheeni chai patti baaki' },
      { daysAgo: 20, amount: 500, direction: 'payment_received', rawText: 'Abdul Bhai ne paanch sau jama kiye' },
      { daysAgo: 11, amount: 440, direction: 'credit_given', item: 'masala, haldi, mirch, besan', rawText: 'Abdul Bhai 440 masala haldi besan udhaar' },
      { daysAgo: 3, amount: 350, direction: 'credit_given', item: 'doodh, bread, namkeen', rawText: '3 din pehle Abdul Bhai ne saade teen sau udhaar liya' },
    ],
  },
  {
    id: 'cust_mohan',
    name: 'Mohan Verma',
    phone: '9930112288',
    note: 'Auto driver — settles weekly',
    txns: [
      { daysAgo: 36, amount: 1100, direction: 'credit_given', item: 'monthly kirana', rawText: 'Mohan Verma 1100 monthly kirana udhaar' },
      { daysAgo: 29, amount: 1100, direction: 'payment_received', rawText: 'Mohan Verma se 1100 mile' },
      { daysAgo: 22, amount: 860, direction: 'credit_given', item: 'atta, chawal, moong dal', rawText: 'Mohan Verma ko 860 atta chawal dal udhaar' },
      { daysAgo: 14, amount: 640, direction: 'credit_given', item: 'tel, sabun, surf', rawText: 'Mohan Verma 640 tel sabun surf baaki' },
      { daysAgo: 5, amount: 500, direction: 'payment_received', rawText: 'Mohan Verma ne 500 jama kiye' },
      { daysAgo: 0, amount: 250, direction: 'payment_received', rawText: 'Mohan Verma se 250 mile UPI' },
    ],
  },
  {
    id: 'cust_priya',
    name: 'Priya Gupta',
    phone: '9845001122',
    note: 'Teacher, Lane 2',
    txns: [
      { daysAgo: 26, amount: 540, direction: 'credit_given', item: 'coffee, oats, honey, milk', rawText: 'Priya Gupta 540 coffee oats honey udhaar' },
      { daysAgo: 19, amount: 540, direction: 'payment_received', rawText: 'Priya Gupta paid Rs 540 UPI' },
      { daysAgo: 10, amount: 410, direction: 'credit_given', item: '2kg atta, 1L oil, biscuits', rawText: 'Priya Gupta 410 atta oil biscuits udhaar' },
      { daysAgo: 4, amount: 150, direction: 'credit_given', item: 'dahi, paneer', rawText: 'Priya Gupta ne dedh sau udhaar liya' },
      { daysAgo: 0, amount: 210, direction: 'credit_given', item: 'bread, butter, 1 dozen ande', rawText: 'Priya Gupta ko bread butter ande 210 mein diye udhaar' },
    ],
  },
  {
    id: 'cust_vikram',
    name: 'Vikram Singh',
    phone: '9711889900',
    note: 'Construction contractor — large bulk orders',
    txns: [
      { daysAgo: 41, amount: 2600, direction: 'credit_given', item: '25kg atta bori, 10kg chawal, 5L tel', rawText: 'Vikram Singh 25kg atta bori 10kg chawal 2600 udhaar' },
      { daysAgo: 34, amount: 980, direction: 'credit_given', item: '5kg dal, namak, masale', rawText: 'Vikram Singh ko 980 dal masale diye udhaar' },
      { daysAgo: 21, amount: 1200, direction: 'payment_received', rawText: 'Vikram Singh ne 1200 jama kiye' },
      { daysAgo: 12, amount: 740, direction: 'credit_given', item: 'chai patti, 5kg cheeni, biscuit', rawText: 'Vikram Singh 740 chai cheeni biscuit udhaar' },
      { daysAgo: 2, amount: 500, direction: 'payment_received', rawText: 'Parso Vikram Singh se 500 mile' },
    ],
  },
  {
    id: 'cust_geeta',
    name: 'Geeta Didi',
    phone: '9899334455',
    note: 'Tiffin service — daily essentials',
    txns: [
      { daysAgo: 30, amount: 1250, direction: 'credit_given', item: '10kg atta, 2L sarson tel, besan', rawText: 'Geeta Didi 10kg atta 2L sarson tel 1250 udhaar' },
      { daysAgo: 23, amount: 1000, direction: 'payment_received', rawText: 'Geeta Didi ne ek hazaar wapas diye' },
      { daysAgo: 16, amount: 890, direction: 'credit_given', item: 'aloo, pyaz, masale, ghee', rawText: 'Geeta Didi 890 aloo pyaz masale ghee udhaar' },
      { daysAgo: 8, amount: 640, direction: 'credit_given', item: '2L sarson tel, 5kg atta', rawText: 'Geeta Didi 2L sarson tel 5kg atta 640 baaki' },
      { daysAgo: 3, amount: 700, direction: 'payment_received', rawText: 'Geeta Didi ne 700 chukaye' },
      { daysAgo: 1, amount: 310, direction: 'credit_given', item: '5 packet doodh, paneer', rawText: 'Kal Geeta Didi ko 5 packet doodh paneer 310 udhaar' },
    ],
  },
  {
    id: 'cust_deepak',
    name: 'Deepak Yadav',
    phone: '9654321890',
    note: 'PG student, Room 12',
    txns: [
      { daysAgo: 27, amount: 340, direction: 'credit_given', item: 'maggi, bread, eggs, milk', rawText: 'Deepak Yadav 340 maggi bread eggs udhaar' },
      { daysAgo: 19, amount: 220, direction: 'credit_given', item: 'biscuit, namkeen, cold drink', rawText: 'Deepak Yadav 220 biscuit namkeen udhaar' },
      { daysAgo: 13, amount: 400, direction: 'payment_received', rawText: 'Deepak Yadav paid 400 GPay' },
      { daysAgo: 5, amount: 285, direction: 'credit_given', item: 'poha, peanut, milk, shampoo', rawText: 'Deepak Yadav 285 poha milk shampoo udhaar' },
      { daysAgo: 0, amount: 120, direction: 'payment_received', rawText: 'Deepak Yadav ne 120 UPI bheje' },
    ],
  },
  {
    id: 'cust_kavita',
    name: 'Kavita Joshi',
    phone: '9833221100',
    note: 'Apartment B-204',
    txns: [
      { daysAgo: 32, amount: 780, direction: 'credit_given', item: 'shampoo, surf, colgate, sabun', rawText: 'Kavita Joshi 780 shampoo surf colgate udhaar' },
      { daysAgo: 24, amount: 780, direction: 'payment_received', rawText: 'Kavita Joshi ne 780 wapas diye' },
      { daysAgo: 12, amount: 495, direction: 'credit_given', item: 'basmati chawal, rajma, ghee', rawText: 'Kavita Joshi 495 basmati chawal rajma udhaar' },
      { daysAgo: 4, amount: 495, direction: 'payment_received', rawText: 'Kavita Joshi ne 495 wapas diye' },
    ],
  },
  {
    id: 'cust_raju',
    name: 'Raju Electrician',
    phone: '9911447788',
    note: 'Main Bazaar shop',
    txns: [
      { daysAgo: 40, amount: 650, direction: 'credit_given', item: 'ration saman', rawText: 'Raju Electrician 650 ration saman udhaar' },
      { daysAgo: 29, amount: 420, direction: 'credit_given', item: 'chai patti, cheeni, doodh', rawText: 'Raju Electrician 420 chai cheeni udhaar' },
      { daysAgo: 17, amount: 300, direction: 'payment_received', rawText: 'Raju Electrician se 300 mile' },
      { daysAgo: 7, amount: 175, direction: 'credit_given', item: 'cold drink, chips, biscuit', rawText: 'Raju Electrician paune do sau udhaar' },
    ],
  },
  {
    id: 'cust_meena',
    name: 'Meena Auntie',
    phone: '9871234560',
    note: 'House 19, Corner Street',
    txns: [
      { daysAgo: 24, amount: 960, direction: 'credit_given', item: '5kg atta, 2kg cheeni, 1L ghee', rawText: 'Meena Auntie 960 atta cheeni ghee udhaar' },
      { daysAgo: 14, amount: 600, direction: 'payment_received', rawText: 'Meena Auntie ne 600 jama kiye' },
      { daysAgo: 6, amount: 430, direction: 'credit_given', item: 'toor dal, chana dal, haldi', rawText: 'Meena Auntie 430 dal haldi udhaar' },
      { daysAgo: 1, amount: 300, direction: 'payment_received', rawText: 'Kal Meena Auntie ne 300 wapas diye' },
    ],
  },
  {
    id: 'cust_santosh',
    name: 'Santosh Kumar',
    phone: '9822998877',
    note: 'Dairy booth partner',
    txns: [
      { daysAgo: 19, amount: 1150, direction: 'credit_given', item: '10kg cheeni, 2kg besan, refined oil', rawText: 'Santosh Kumar 1150 cheeni besan oil udhaar' },
      { daysAgo: 11, amount: 750, direction: 'payment_received', rawText: 'Santosh Kumar ne 750 chukaye' },
      { daysAgo: 5, amount: 525, direction: 'credit_given', item: 'sooji, maida, dry fruits', rawText: 'Santosh Kumar 525 sooji maida udhaar' },
      { daysAgo: 0, amount: 400, direction: 'payment_received', rawText: 'Santosh Kumar ne 400 cash diye' },
    ],
  },
];

export function buildDemoData(referenceDate: string = todayIso()): {
  customers: Customer[];
  entries: LedgerEntry[];
} {
  const customers: Customer[] = [];
  const entries: LedgerEntry[] = [];
  let seq = 1;

  for (const spec of DEMO_SPECS) {
    const createdDate = shiftIsoDate(referenceDate, -45);
    customers.push({
      id: spec.id,
      name: spec.name,
      phone: spec.phone,
      note: spec.note,
      createdAt: `${createdDate}T09:00:00.000Z`,
    });

    for (const txn of spec.txns) {
      const date = shiftIsoDate(referenceDate, -txn.daysAgo);
      const hour = String(9 + (seq % 10)).padStart(2, '0');
      const min = String((seq * 7) % 60).padStart(2, '0');
      entries.push({
        id: `demo_entry_${seq}`,
        customerId: spec.id,
        customerName: spec.name,
        amount: txn.amount,
        direction: txn.direction,
        item: txn.item,
        date,
        rawText: txn.rawText,
        source: 'demo',
        confidence: 0.96,
        createdAt: `${date}T${hour}:${min}:00.000Z`,
      });
      seq += 1;
    }
  }

  return { customers, entries };
}
