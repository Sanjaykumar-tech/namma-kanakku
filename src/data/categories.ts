import type { Category, Language } from '../types';

export const SYSTEM_CATEGORIES: Category[] = [
  // Business Income
  { slug: 'trip_freight', nameEn: 'Trip Freight', nameTa: 'வாடகை வருமானம்', scope: 'business', type: 'income' },
  { slug: 'other_business_income', nameEn: 'Other Business Income', nameTa: 'மற்ற தொழில் வருமானம்', scope: 'business', type: 'income' },

  // Business Expenses
  { slug: 'diesel', nameEn: 'Diesel', nameTa: 'டீசல்', scope: 'business', type: 'expense' },
  { slug: 'toll', nameEn: 'Toll', nameTa: 'டோல் / சுங்கவரி', scope: 'business', type: 'expense' },
  { slug: 'loading', nameEn: 'Loading', nameTa: 'ஏற்றுதல்', scope: 'business', type: 'expense' },
  { slug: 'unloading', nameEn: 'Unloading', nameTa: 'இறக்குதல்', scope: 'business', type: 'expense' },
  { slug: 'driver_bata', nameEn: 'Driver Bata', nameTa: 'ஓட்டுநர் படா', scope: 'business', type: 'expense' },
  { slug: 'maintenance', nameEn: 'Maintenance', nameTa: 'பராமரிப்பு', scope: 'business', type: 'expense' },
  { slug: 'tyre', nameEn: 'Tyre', nameTa: 'டயர்', scope: 'business', type: 'expense' },
  { slug: 'battery', nameEn: 'Battery', nameTa: 'பேட்டரி', scope: 'business', type: 'expense' },
  { slug: 'service', nameEn: 'Service', nameTa: 'சர்வீஸ்', scope: 'business', type: 'expense' },
  { slug: 'insurance', nameEn: 'Insurance', nameTa: 'காப்பீடு', scope: 'business', type: 'expense' },
  { slug: 'road_tax', nameEn: 'Road Tax', nameTa: 'சாலை வரி', scope: 'business', type: 'expense' },
  { slug: 'permit', nameEn: 'Permit', nameTa: 'பெர்மிட்', scope: 'business', type: 'expense' },
  { slug: 'parking', nameEn: 'Parking', nameTa: 'பார்க்கிங்', scope: 'business', type: 'expense' },
  { slug: 'other_business', nameEn: 'Other', nameTa: 'மற்றவை', scope: 'business', type: 'expense' },

  // Family Income
  { slug: 'salary', nameEn: 'Salary', nameTa: 'சம்பளம்', scope: 'family', type: 'income' },
  { slug: 'pension', nameEn: 'Pension', nameTa: 'ஓய்வூதியம்', scope: 'family', type: 'income' },
  { slug: 'rent_income', nameEn: 'Rent Income', nameTa: 'வாடகை வரவு', scope: 'family', type: 'income' },
  { slug: 'other_family_income', nameEn: 'Other Family Income', nameTa: 'மற்ற குடும்ப வருமானம்', scope: 'family', type: 'income' },

  // Family Expenses
  { slug: 'groceries', nameEn: 'Groceries', nameTa: 'மளிகை பொருட்கள்', scope: 'family', type: 'expense' },
  { slug: 'milk', nameEn: 'Milk', nameTa: 'பால்', scope: 'family', type: 'expense' },
  { slug: 'electricity', nameEn: 'Electricity', nameTa: 'மின்சாரம்', scope: 'family', type: 'expense' },
  { slug: 'water', nameEn: 'Water', nameTa: 'குடிநீர்', scope: 'family', type: 'expense' },
  { slug: 'rent', nameEn: 'Rent', nameTa: 'வீட்டு வாடகை', scope: 'family', type: 'expense' },
  { slug: 'medical', nameEn: 'Medical', nameTa: 'மருத்துவம்', scope: 'family', type: 'expense' },
  { slug: 'education', nameEn: 'Education', nameTa: 'கல்வி', scope: 'family', type: 'expense' },
  { slug: 'travel', nameEn: 'Travel', nameTa: 'பயணம்', scope: 'family', type: 'expense' },
  { slug: 'shopping', nameEn: 'Shopping', nameTa: 'ஷாப்பிங்', scope: 'family', type: 'expense' },
  { slug: 'mobile_recharge', nameEn: 'Mobile Recharge', nameTa: 'மொபைல் ரீசார்ஜ்', scope: 'family', type: 'expense' },
  { slug: 'household', nameEn: 'Household', nameTa: 'வீட்டுச் செலவு', scope: 'family', type: 'expense' },
  { slug: 'loan_emi', nameEn: 'Loan EMI', nameTa: 'கடன் தவணை (EMI)', scope: 'both', type: 'expense' },
  { slug: 'other_family', nameEn: 'Other', nameTa: 'மற்றவை', scope: 'family', type: 'expense' },
];

export function getCategoryLabel(slug: string, lang: Language): string {
  if (slug === 'transfer') return lang === 'ta' ? 'கணக்கு மாற்றம்' : 'Account Transfer';
  const found = SYSTEM_CATEGORIES.find((c) => c.slug === slug);
  if (!found) return slug;
  return lang === 'ta' ? found.nameTa : found.nameEn;
}
