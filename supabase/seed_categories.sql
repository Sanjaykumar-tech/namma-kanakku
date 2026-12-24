-- ============================================================================
-- NAMMA KANAKKU — System Categories Seed (Safe for production)
-- Demo data is ONLY loaded when demo mode is explicitly enabled in the app.
-- ============================================================================

INSERT INTO public.categories (slug, name_en, name_ta, scope, type, is_system) VALUES
  -- Business Income
  ('trip_freight', 'Trip Freight', 'வாடகை வருமானம்', 'business', 'income', true),
  ('other_business_income', 'Other Business Income', 'மற்ற தொழில் வருமானம்', 'business', 'income', true),
  -- Business Expenses
  ('diesel', 'Diesel', 'டீசல்', 'business', 'expense', true),
  ('toll', 'Toll', 'டோல் / சுங்கவரி', 'business', 'expense', true),
  ('loading', 'Loading', 'ஏற்றுதல்', 'business', 'expense', true),
  ('unloading', 'Unloading', 'இறக்குதல்', 'business', 'expense', true),
  ('driver_bata', 'Driver Bata', 'ஓட்டுநர் படா', 'business', 'expense', true),
  ('maintenance', 'Maintenance', 'பராமரிப்பு', 'business', 'expense', true),
  ('tyre', 'Tyre', 'டயர்', 'business', 'expense', true),
  ('battery', 'Battery', 'பேட்டரி', 'business', 'expense', true),
  ('service', 'Service', 'சர்வீஸ்', 'business', 'expense', true),
  ('insurance', 'Insurance', 'காப்பீடு', 'business', 'expense', true),
  ('road_tax', 'Road Tax', 'சாலை வரி', 'business', 'expense', true),
  ('permit', 'Permit', 'பெர்மிட்', 'business', 'expense', true),
  ('parking', 'Parking', 'பார்க்கிங்', 'business', 'expense', true),
  ('other_business', 'Other', 'மற்றவை', 'business', 'expense', true),
  -- Family Income
  ('salary', 'Salary', 'சம்பளம்', 'family', 'income', true),
  ('pension', 'Pension', 'ஓய்வூதியம்', 'family', 'income', true),
  ('rent_income', 'Rent Income', 'வாடகை வரவு', 'family', 'income', true),
  ('other_family_income', 'Other Family Income', 'மற்ற குடும்ப வருமானம்', 'family', 'income', true),
  -- Family Expenses
  ('groceries', 'Groceries', 'மளிகை பொருட்கள்', 'family', 'expense', true),
  ('milk', 'Milk', 'பால்', 'family', 'expense', true),
  ('electricity', 'Electricity', 'மின்சாரம்', 'family', 'expense', true),
  ('water', 'Water', 'குடிநீர்', 'family', 'expense', true),
  ('rent', 'Rent', 'வீட்டு வாடகை', 'family', 'expense', true),
  ('medical', 'Medical', 'மருத்துவம்', 'family', 'expense', true),
  ('education', 'Education', 'கல்வி', 'family', 'expense', true),
  ('travel', 'Travel', 'பயணம்', 'family', 'expense', true),
  ('shopping', 'Shopping', 'ஷாப்பிங்', 'family', 'expense', true),
  ('mobile_recharge', 'Mobile Recharge', 'மொபைல் ரீசார்ஜ்', 'family', 'expense', true),
  ('household', 'Household', 'வீட்டுச் செலவு', 'family', 'expense', true),
  ('loan_emi', 'Loan EMI', 'கடன் தவணை (EMI)', 'both', 'expense', true),
  ('other_family', 'Other', 'மற்றவை', 'family', 'expense', true)
ON CONFLICT DO NOTHING;
