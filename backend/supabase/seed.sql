-- Mock data for local dev / demo. Run after migrations:
--   supabase db reset   (applies migrations then this seed file)

-- Mock restaurants + coupons for the Date Coupon feature.
insert into restaurants (id, name, city, address, cuisine, image_url, is_active) values
  ('11111111-1111-1111-1111-111111111101', 'The Garden Bistro', 'Bengaluru', '12 MG Road', 'European', null, true),
  ('11111111-1111-1111-1111-111111111102', 'Spice Route', 'Bengaluru', '45 Indiranagar', 'Indian', null, true),
  ('11111111-1111-1111-1111-111111111103', 'Cafe Mocha', 'Mumbai', '9 Bandra West', 'Cafe', null, true),
  ('11111111-1111-1111-1111-111111111104', 'Sushi Circle', 'Mumbai', '3 Lower Parel', 'Japanese', null, true),
  ('11111111-1111-1111-1111-111111111105', 'Coastal Curry House', 'Delhi', '77 Hauz Khas', 'Seafood', null, true);

insert into coupons (restaurant_id, code, discount_offer, terms, expiry_date, is_active) values
  ('11111111-1111-1111-1111-111111111101', 'PM-GARDEN-20', '20% off food bill', 'Valid for dine-in only. Not combinable with other offers.', current_date + interval '90 days', true),
  ('11111111-1111-1111-1111-111111111102', 'PM-SPICE-15', '15% off + free dessert', 'Valid Mon-Thu. Excludes alcohol.', current_date + interval '90 days', true),
  ('11111111-1111-1111-1111-111111111103', 'PM-MOCHA-BOGO', 'Buy 1 get 1 coffee', 'One redemption per couple.', current_date + interval '60 days', true),
  ('11111111-1111-1111-1111-111111111104', 'PM-SUSHI-10', '10% off entire bill', 'Valid for dine-in only.', current_date + interval '60 days', true),
  ('11111111-1111-1111-1111-111111111105', 'PM-COASTAL-25', '25% off for two', 'Valid all days. Reservation recommended.', current_date + interval '90 days', true);

-- Note: admin_users and profiles rows must reference real auth.users rows
-- created via Supabase Auth, so no fake UUIDs are seeded for those tables
-- here. See docs/SETUP.md for how to promote a user to admin locally.
