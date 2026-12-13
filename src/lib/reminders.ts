import { ReminderLanguage, ReminderTone } from '../types/ledger';
import { formatInr } from './dateUtils';

export interface ReminderParams {
  customerName: string;
  amount: number;
  shopName: string;
  overdueDays?: number;
  upiId?: string;
  language: ReminderLanguage;
  tone: ReminderTone;
}

export interface LanguageOption {
  id: ReminderLanguage;
  label: string;
  nativeLabel: string;
}

export const REMINDER_LANGUAGES: LanguageOption[] = [
  { id: 'hinglish', label: 'Hinglish', nativeLabel: 'Hinglish' },
  { id: 'hindi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'english', label: 'English', nativeLabel: 'English' },
  { id: 'marathi', label: 'Marathi', nativeLabel: 'मराठी' },
  { id: 'kannada', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { id: 'telugu', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { id: 'tamil', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { id: 'bengali', label: 'Bengali', nativeLabel: 'বাংলা' },
];

export function buildReminderMessage(params: ReminderParams): string {
  const { customerName, amount, shopName, overdueDays = 0, upiId, language, tone } = params;
  const amt = formatInr(amount);
  const daysNote = overdueDays > 7 ? ` (${overdueDays} din se baaki)` : '';
  const daysNoteEn = overdueDays > 7 ? ` (pending for ${overdueDays} days)` : '';
  const daysNoteHi = overdueDays > 7 ? ` (${overdueDays} दिन से बाकी)` : '';
  const upiLine = upiId?.trim() ? `\nUPI: ${upiId.trim()}` : '';

  const templates: Record<ReminderLanguage, Record<ReminderTone, string>> = {
    hinglish: {
      gentle: `Namaste ${customerName} ji 🙏\n${shopName} se chhota sa reminder: aapka ${amt} ka khata baaki hai${daysNote}. Jab suvidha ho, kripya jama kar dijiyega.${upiLine}\nDhanyavaad!`,
      firm: `Namaste ${customerName} ji,\n${shopName} mein aapka ${amt} udhaar baaki hai${daysNote}. Kripya is hafte tak payment clear kar dein taaki aage ka hisaab sahi rahe.${upiLine}\nDhanyavaad — ${shopName}`,
      final: `Namaste ${customerName} ji,\nAapka ${shopName} ka ${amt} ka udhaar kaafi samay se baaki hai${daysNote}. Kripya 2 din ke andar payment jama kar dein, warna naya udhaar rokna padega.${upiLine}\n— ${shopName}`,
    },
    hindi: {
      gentle: `नमस्ते ${customerName} जी 🙏\n${shopName} की ओर से विनम्र निवेदन है कि आपका ${amt} का खाता बाकी है${daysNoteHi}। कृपया सुविधा अनुसार भुगतान कर दें।${upiLine}\nधन्यवाद!`,
      firm: `नमस्ते ${customerName} जी,\n${shopName} में आपका ${amt} उधार बाकी है${daysNoteHi}। कृपया इस सप्ताह तक राशि जमा कर दें ताकि हिसाब सुचारु रूप से चलता रहे।${upiLine}\nधन्यवाद — ${shopName}`,
      final: `नमस्ते ${customerName} जी,\n${shopName} का आपका ${amt} का बकाया काफी समय से लंबित है${daysNoteHi}। कृपया अगले 2 दिनों में भुगतान कर दें, अन्यथा आगे उधार देना संभव नहीं होगा।${upiLine}\n— ${shopName}`,
    },
    english: {
      gentle: `Hello ${customerName} ji,\nFriendly reminder from ${shopName}: your current khata balance is ${amt}${daysNoteEn}. Kindly settle at your convenience.${upiLine}\nThank you for shopping with us!`,
      firm: `Hello ${customerName} ji,\nYour balance of ${amt} at ${shopName} is pending${daysNoteEn}. Please clear the dues by this week so we can keep your account updated.${upiLine}\nThank you — ${shopName}`,
      final: `Hello ${customerName} ji,\nFinal reminder from ${shopName}: your overdue balance of ${amt}${daysNoteEn} needs to be settled within 2 days. Further credit will remain paused until cleared.${upiLine}\n— ${shopName}`,
    },
    marathi: {
      gentle: `नमस्कार ${customerName} जी 🙏\n${shopName} मधून नम्र आठवण: तुमचे ${amt} उधार बाकी आहेत. सोयीप्रमाणे कृपया रक्कम जमा करावी.${upiLine}\nधन्यवाद!`,
      firm: `नमस्कार ${customerName} जी,\n${shopName} मधील तुमचे ${amt} बाकी आहेत. कृपया या आठवड्यात पेमेंट पूर्ण करावे ही विनंती.${upiLine}\nधन्यवाद — ${shopName}`,
      final: `नमस्कार ${customerName} जी,\n${shopName} चे तुमचे ${amt} बरेच दिवस बाकी आहेत. कृपया २ दिवसांत रक्कम जमा करावी, अन्यथा पुढील उधार थांबवावे लागेल.${upiLine}\n— ${shopName}`,
    },
    kannada: {
      gentle: `ನಮಸ್ಕಾರ ${customerName} ಅವರೆ 🙏\n${shopName} ಇಂದ ಸೌಜನ್ಯದ ನೆನಪು: ನಿಮ್ಮ ${amt} ಬಾಕಿ ಉಳಿದಿದೆ. ನಿಮಗೆ ಅನುಕೂಲವಾದಾಗ ದಯವಿಟ್ಟು ಪಾವತಿಸಿ.${upiLine}\nಧನ್ಯವಾದಗಳು!`,
      firm: `ನಮಸ್ಕಾರ ${customerName} ಅವರೆ,\n${shopName} ನಲ್ಲಿ ನಿಮ್ಮ ${amt} ಬಾಕಿ ಇದೆ. ದಯವಿಟ್ಟು ಈ ವಾರದೊಳಗೆ ಹಣ ಪಾವತಿಸಲು ವಿನಂತಿ.${upiLine}\nಧನ್ಯವಾದಗಳು — ${shopName}`,
      final: `ನಮಸ್ಕಾರ ${customerName} ಅವರೆ,\n${shopName} ನಲ್ಲಿ ನಿಮ್ಮ ${amt} ಬಾಕಿ ತುಂಬಾ ದಿನಗಳಿಂದ ಉಳಿದಿದೆ. ದಯವಿಟ್ಟು 2 ದಿನಗಳಲ್ಲಿ ಪಾವತಿಸಿ, ಇಲ್ಲದಿದ್ದರೆ ಮುಂದಿನ ಉದರಿ ನಿಲ್ಲಿಸಬೇಕಾಗುತ್ತದೆ.${upiLine}\n— ${shopName}`,
    },
    telugu: {
      gentle: `నమస్కారం ${customerName} గారు 🙏\n${shopName} నుండి చిన్న గుర్తుచేత: మీ ఖాతాలో ${amt} బాకీ ఉంది. మీకు వీలైనప్పుడు దయచేసి చెల్లించండి.${upiLine}\nధన్యవాదాలు!`,
      firm: `నమస్కారం ${customerName} గారు,\n${shopName} లో మీ ${amt} బాకీ పెండింగ్‌లో ఉంది. దయచేసి ఈ వారంలోపు చెల్లించగలరు.${upiLine}\nధన్యవాదాలు — ${shopName}`,
      final: `నమస్కారం ${customerName} గారు,\n${shopName} లో మీ ${amt} బాకీ చాలా రోజులుగా పెండింగ్‌లో ఉంది. దయచేసి 2 రోజుల్లో చెల్లించండి, లేకపోతే తదుపరి అప్పు ఇవ్వడం కుదరదు.${upiLine}\n— ${shopName}`,
    },
    tamil: {
      gentle: `வணக்கம் ${customerName} அவர்களே 🙏\n${shopName} சார்பாக அன்பான நினைவூட்டல்: உங்கள் கணக்கில் ${amt} பாக்கி உள்ளது. வசதியான நேரத்தில் செலுத்துமாறு கேட்டுக்கொள்கிறோம்.${upiLine}\nநன்றி!`,
      firm: `வணக்கம் ${customerName} அவர்களே,\n${shopName} கடையில் உங்கள் ${amt} பாக்கி நிலுவையில் உள்ளது. தயவுசெய்து இந்த வாரத்திற்குள் செலுத்தவும்.${upiLine}\nநன்றி — ${shopName}`,
      final: `வணக்கம் ${customerName} அவர்களே,\n${shopName} கடையின் ${amt} பாக்கி நீண்ட நாட்களாக நிலுவையில் உள்ளது. தயவுசெய்து 2 நாட்களுக்குள் செலுத்தவும்; இல்லையெனில் புதிய கடன் நிறுத்தப்படும்.${upiLine}\n— ${shopName}`,
    },
    bengali: {
      gentle: `নমস্কার ${customerName} জি 🙏\n${shopName} থেকে বিনীত স্মরণ: আপনার ${amt} বাকি আছে। সুবিধামতো পরিশোধ করে দিলে কৃতজ্ঞ থাকব।${upiLine}\nধন্যবাদ!`,
      firm: `নমস্কার ${customerName} জি,\n${shopName}-এ আপনার ${amt} বাকি রয়েছে। অনুগ্রহ করে এই সপ্তাহের মধ্যে টাকাটি পরিশোধ করুন।${upiLine}\nধন্যবাদ — ${shopName}`,
      final: `নমস্কার ${customerName} জি,\n${shopName}-এ আপনার ${amt} অনেক দিন ধরে বাকি আছে। অনুগ্রহ করে ২ দিনের মধ্যে পরিশোধ করুন, নতুবা নতুন বাকি দেওয়া বন্ধ থাকবে।${upiLine}\n— ${shopName}`,
    },
  };

  return templates[language][tone];
}

/**
 * Formats an Indian phone number for wa.me deep links.
 * Accepts "9876543210", "+91 98765-43210", "09876543210", etc.
 */
export function normalizeWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
