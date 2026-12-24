import type { AccountScope, TransactionType } from '../types';
import { todayISO } from './format';

export interface ParsedVoiceEntry {
  rawText: string;
  amount: number | null;
  type: TransactionType;
  scope: AccountScope;
  categorySlug: string;
  txDate: string;
  description: string;
  confidence: 'high' | 'medium' | 'low';
}

const KEYWORD_RULES: Array<{
  keywords: string[];
  categorySlug: string;
  scope: AccountScope;
  type: TransactionType;
}> = [
  { keywords: ['diesel', 'டீசல்', 'fuel', 'petrol', 'எரிபொருள்'], categorySlug: 'diesel', scope: 'business', type: 'expense' },
  { keywords: ['toll', 'டோல்', 'சுங்கவரி', 'fastag'], categorySlug: 'toll', scope: 'business', type: 'expense' },
  { keywords: ['loading', 'ஏற்றுதல்', 'load'], categorySlug: 'loading', scope: 'business', type: 'expense' },
  { keywords: ['unloading', 'இறக்குதல்', 'unload'], categorySlug: 'unloading', scope: 'business', type: 'expense' },
  { keywords: ['bata', 'படா', 'driver', 'ஓட்டுநர்'], categorySlug: 'driver_bata', scope: 'business', type: 'expense' },
  { keywords: ['tyre', 'tire', 'டயர்'], categorySlug: 'tyre', scope: 'business', type: 'expense' },
  { keywords: ['battery', 'பேட்டரி'], categorySlug: 'battery', scope: 'business', type: 'expense' },
  { keywords: ['service', 'சர்வீஸ்', 'oil'], categorySlug: 'service', scope: 'business', type: 'expense' },
  { keywords: ['maintenance', 'repair', 'பராமரிப்பு', 'பழுது', 'mechanic'], categorySlug: 'maintenance', scope: 'business', type: 'expense' },
  { keywords: ['insurance', 'காப்பீடு'], categorySlug: 'insurance', scope: 'business', type: 'expense' },
  { keywords: ['parking', 'பார்க்கிங்'], categorySlug: 'parking', scope: 'business', type: 'expense' },
  { keywords: ['trip income', 'trip', 'freight', 'வாடகை', 'வரவு', 'payment received', 'collection'], categorySlug: 'trip_freight', scope: 'business', type: 'income' },
  { keywords: ['grocery', 'groceries', 'மளிகை', 'veg', 'vegetable', 'காய்கறி'], categorySlug: 'groceries', scope: 'family', type: 'expense' },
  { keywords: ['milk', 'பால்'], categorySlug: 'milk', scope: 'family', type: 'expense' },
  { keywords: ['eb', 'electricity', 'current', 'மின்சாரம்', 'கரண்ட்'], categorySlug: 'electricity', scope: 'family', type: 'expense' },
  { keywords: ['water', 'தண்ணீர்', 'குடிநீர்'], categorySlug: 'water', scope: 'family', type: 'expense' },
  { keywords: ['medical', 'hospital', 'medicine', 'மருத்துவம்', 'மருந்து'], categorySlug: 'medical', scope: 'family', type: 'expense' },
  { keywords: ['school', 'education', 'fees', 'கல்வி', 'பள்ளி'], categorySlug: 'education', scope: 'family', type: 'expense' },
  { keywords: ['recharge', 'mobile', 'ரீசார்ஜ்', 'போன்'], categorySlug: 'mobile_recharge', scope: 'family', type: 'expense' },
  { keywords: ['shopping', 'dress', 'ஷாப்பிங்'], categorySlug: 'shopping', scope: 'family', type: 'expense' },
  { keywords: ['rent', 'வீட்டு வாடகை'], categorySlug: 'rent', scope: 'family', type: 'expense' },
  { keywords: ['salary', 'சம்பளம்'], categorySlug: 'salary', scope: 'family', type: 'income' },
  { keywords: ['emi', 'loan', 'கடன்', 'தவணை'], categorySlug: 'loan_emi', scope: 'family', type: 'expense' },
];

/**
 * Parses spoken Tamil (ta-IN) or Indian English / Tanglish (en-IN) entry
 * Examples:
 * - "Innaiku diesel 3000 rupees"
 * - "Grocery 1500"
 * - "Trip income 25000"
 * - "நேற்று மளிகை 850"
 */
export function parseVoiceInput(rawText: string): ParsedVoiceEntry {
  const cleaned = rawText.trim();
  const lower = cleaned.toLowerCase();

  // Extract amount (handles commas like 25,000 or 3000.50)
  const amountMatches = cleaned.replace(/,/g, '').match(/\d+(\.\d{1,2})?/);
  const amount = amountMatches ? parseFloat(amountMatches[0]) : null;

  // Date detection (today / yesterday in English, Tanglish, Tamil)
  let txDate = todayISO();
  if (/(yesterday|nethu|நேற்று)/i.test(lower)) {
    const d = new Date(todayISO() + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    txDate = d.toISOString().slice(0, 10);
  }

  let matchedRule = KEYWORD_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );

  // Override to income if explicit income word present
  const isIncomeHint = /(income|received|வரவு|வருமானம்)/i.test(lower);
  const type: TransactionType = matchedRule
    ? matchedRule.type === 'income' || isIncomeHint
      ? 'income'
      : 'expense'
    : isIncomeHint
      ? 'income'
      : 'expense';

  const scope: AccountScope = matchedRule?.scope ?? 'family';
  const categorySlug =
    matchedRule?.categorySlug ?? (scope === 'business' ? (type === 'income' ? 'trip_freight' : 'other_business') : type === 'income' ? 'other_family_income' : 'other_family');

  let confidence: 'high' | 'medium' | 'low' = 'low';
  if (amount !== null && amount > 0 && matchedRule) {
    confidence = 'high';
  } else if (amount !== null && amount > 0) {
    confidence = 'medium';
  }

  return {
    rawText: cleaned,
    amount,
    type,
    scope,
    categorySlug,
    txDate,
    description: cleaned,
    confidence,
  };
}
