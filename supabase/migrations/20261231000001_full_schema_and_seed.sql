-- ====================================================================
-- SAKHI SOLO FEMALE TRAVEL PLATFORM - COMPLETE SCHEMA SYNC & SEED (2026)
-- Idempotent: Safe to run multiple times in Supabase SQL Editor OR
-- self-hosted PostgreSQL 16 + pgvector!
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. SYNC MISSING COLUMNS ON EXISTING TABLES
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS preferred_currency VARCHAR(10) DEFAULT 'USD';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS budget_tier VARCHAR(50) DEFAULT 'Balanced ($$)';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS acc_preference VARCHAR(100) DEFAULT 'Hostel / Female Pods';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS transport_pref VARCHAR(100) DEFAULT 'Public Transit & Metro';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS adventure_vibe VARCHAR(100) DEFAULT 'Calm, Quiet & Traditional';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS places_to_visit TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS natural_language_preferences TEXT;

ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS lat DECIMAL(10, 6);
ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS lng DECIMAL(10, 6);
ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS overall_safety_rating VARCHAR(20) DEFAULT '9.4/10';
ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS safety_badge VARCHAR(200);
ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS exchange_rate_to_usd DECIMAL(12, 4) DEFAULT 1.0;

ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS dest_name VARCHAR(150);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS airline VARCHAR(120);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS destination_airport VARCHAR(150);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_time TIME;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS flight_confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS booked_stay_name VARCHAR(200);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS stay_address TEXT;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS stay_confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS plan_status VARCHAR(50) DEFAULT 'suggested';
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_flight_confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_flight_number VARCHAR(100);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_airline VARCHAR(120);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_date DATE;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS departure_airport VARCHAR(150);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS return_airport VARCHAR(150);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- 2. NEW WORKSPACE TABLES (Full 22-Table Mapping)
CREATE TABLE IF NOT EXISTS public.packing_checklists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
    item_text VARCHAR(255) NOT NULL,
    category VARCHAR(50) DEFAULT 'Essential',
    is_checked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.journal_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
    day_label VARCHAR(50),
    entry_date VARCHAR(50),
    title VARCHAR(200) NOT NULL,
    location VARCHAR(150),
    mood VARCHAR(100),
    content TEXT,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.journal_photos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    caption VARCHAR(255),
    day_label VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. MISSING INDEXES
CREATE INDEX IF NOT EXISTS idx_packing_checklists_trip_id ON public.packing_checklists(trip_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_trip_id ON public.journal_entries(trip_id);
CREATE INDEX IF NOT EXISTS idx_journal_photos_trip_id ON public.journal_photos(trip_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_docs_dest_title ON public.knowledge_documents(destination_id, title);

-- 4. SECURE ROW LEVEL SECURITY (RLS) POLICIES (No overly permissive wildcards)
ALTER TABLE public.packing_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow insert user profile" ON public.users;
DROP POLICY IF EXISTS "Allow update own profile" ON public.users;
DROP POLICY IF EXISTS "Users access own profile" ON public.users;
CREATE POLICY "Users access own profile" ON public.users
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users access own packing checklists" ON public.packing_checklists;
CREATE POLICY "Users access own packing checklists" ON public.packing_checklists
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users access own journal entries" ON public.journal_entries;
CREATE POLICY "Users access own journal entries" ON public.journal_entries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users access own journal photos" ON public.journal_photos;
CREATE POLICY "Users access own journal photos" ON public.journal_photos
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Public catalog read policies (idempotent)
DROP POLICY IF EXISTS "Public read destinations" ON public.destinations;
CREATE POLICY "Public read destinations" ON public.destinations FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public read destination_areas" ON public.destination_areas;
CREATE POLICY "Public read destination_areas" ON public.destination_areas FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public read accommodations" ON public.accommodations;
CREATE POLICY "Public read accommodations" ON public.accommodations FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public read places_of_interest" ON public.places_of_interest;
CREATE POLICY "Public read places_of_interest" ON public.places_of_interest FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public read knowledge_documents" ON public.knowledge_documents;
CREATE POLICY "Public read knowledge_documents" ON public.knowledge_documents FOR SELECT USING (true);

-- 5. SAFE AUTH -> PUBLIC.USERS MIRROR TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (
    id, email, full_name, home_country, preferred_currency, is_verified, created_at
  )
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Traveller'),
    COALESCE(new.raw_user_meta_data->>'home_country', 'United States'),
    CASE
      WHEN COALESCE(new.raw_user_meta_data->>'home_country', '') = 'United Kingdom' THEN 'GBP'
      WHEN COALESCE(new.raw_user_meta_data->>'home_country', '') IN ('France','Germany','Spain','Italy','Netherlands','Portugal','Austria','Ireland') THEN 'EUR'
      WHEN COALESCE(new.raw_user_meta_data->>'home_country', '') = 'India' THEN 'INR'
      ELSE 'USD'
    END,
    (new.confirmed_at IS NOT NULL),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    home_country = EXCLUDED.home_country,
    is_verified = EXCLUDED.is_verified;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. MISSING PGVECTOR SEMANTIC SEARCH RPC (Required by RAGService.js)
CREATE OR REPLACE FUNCTION public.match_knowledge_documents(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 4
)
RETURNS TABLE (
  id uuid,
  destination_id varchar,
  title varchar,
  document_type varchar,
  source varchar,
  language varchar,
  content text,
  metadata jsonb,
  similarity float
)
LANGUAGE sql STABLE
AS $$
  SELECT
    kd.id,
    kd.destination_id,
    kd.title,
    kd.document_type,
    kd.source,
    kd.language,
    kd.content,
    kd.metadata,
    1 - (kd.embedding <=> query_embedding) AS similarity
  FROM public.knowledge_documents kd
  WHERE kd.embedding IS NOT NULL
    AND 1 - (kd.embedding <=> query_embedding) > match_threshold
  ORDER BY kd.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- 7. SEED 14 GLOBAL & EUROPEAN DESTINATIONS (Idempotent)
INSERT INTO public.destinations (
  id, city_name, country, hero_image_url, flag_emoji, currency_code, currency_name,
  exchange_rate_to_usd, language, timezone, lat, lng, overall_safety_rating, safety_badge,
  culture_summary, transport_overview
) VALUES
('lisbon-portugal', 'Lisbon', 'Portugal', 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?auto=format&fit=crop&w=800&q=80', '🇵🇹', 'EUR', 'EUR (€)', 0.94, 'Portuguese', 'WET (GMT+0)', 38.7223, -9.1393, '9.6/10', '#7 Safest Country Worldwide', 'Warm hospitality, vibrant cafe culture, hilly cobbled streets.', 'Metro Red/Blue/Green/Yellow lines, vintage trams, and bus network.'),
('prague-czech', 'Prague', 'Czech Republic', 'https://images.unsplash.com/photo-1541849546-216549ae216d?auto=format&fit=crop&w=800&q=80', '🇨🇿', 'CZK', 'CZK (Kč)', 23.10, 'Czech', 'CET (GMT+1)', 50.0755, 14.4378, '9.6/10', 'Top Tier Female Safety', 'Polite greetings entering shops, 10% tipping, stand right on escalators.', 'Integrated Metro Lines A, B, C & 24h Night Trams.'),
('barcelona-spain', 'Barcelona', 'Spain', 'https://images.unsplash.com/photo-1583422409516-2895a771deda?auto=format&fit=crop&w=800&q=80', '🇪🇸', 'EUR', 'EUR (€)', 0.94, 'Spanish / Catalan', 'CET (GMT+1)', 41.3851, 2.1734, '9.3/10', 'Safe Eixample Grid', 'Late dining culture, vibrant pedestrian avenues, courteous shop greetings.', 'TMB Metro, buses, and direct airport Aerobus links.'),
('amsterdam-netherlands', 'Amsterdam', 'Netherlands', 'https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?auto=format&fit=crop&w=800&q=80', '🇳🇱', 'EUR', 'EUR (€)', 0.94, 'Dutch', 'CET (GMT+1)', 52.3676, 4.9041, '9.6/10', 'Top Western European Capital', 'Direct communication, world-class cycling etiquette, contactless payments.', 'GVB Trams, Metro, ferries across the IJ, and dedicated cycling paths.'),
('paris-france', 'Paris', 'France', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80', '🇫🇷', 'EUR', 'EUR (€)', 0.94, 'French', 'CET (GMT+1)', 48.8566, 2.3522, '9.3/10', 'Safe Metro Corridors', 'Always say "Bonjour" when entering shops and "Merci, au revoir" upon leaving.', 'Extensive RATP Metro network, RER commuter trains, and night buses.'),
('rome-italy', 'Rome', 'Italy', 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80', '🇮🇹', 'EUR', 'EUR (€)', 0.94, 'Italian', 'CET (GMT+1)', 41.9028, 12.4964, '9.2/10', 'Vibrant Historic Pedestrian Core', 'Modest dress required for churches (shoulders and knees covered).', 'ATAC Metro Lines A & B, comprehensive bus network, and Leonardo Express.'),
('vienna-austria', 'Vienna', 'Austria', 'https://images.unsplash.com/photo-1516550893923-42d28e5677af?auto=format&fit=crop&w=800&q=80', '🇦🇹', 'EUR', 'EUR (€)', 0.94, 'German', 'CET (GMT+1)', 48.2082, 16.3738, '9.7/10', 'Most Liveable City', 'Traditional coffee house culture, quiet residential evenings.', 'Wiener Linien U-Bahn (U1-U6), trams, and City Airport Train.'),
('budapest-hungary', 'Budapest', 'Hungary', 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=800&q=80', '🇭🇺', 'HUF', 'HUF (Ft)', 395.0, 'Hungarian', 'CET (GMT+1)', 47.4979, 19.0402, '9.2/10', 'Scenic River Promenades', 'Thermal bath relaxation, scenic Danube river promenades.', 'BKK Metro (M1-M4), scenic tram line 2, and trolleybuses.'),
('copenhagen-denmark', 'Copenhagen', 'Denmark', 'https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?auto=format&fit=crop&w=800&q=80', '🇩🇰', 'DKK', 'DKK (kr)', 7.00, 'Danish', 'CET (GMT+1)', 55.6761, 12.5683, '9.8/10', 'Nordic Safety Benchmark', 'Hygge lifestyle, high digital payment adoption, exceptional cycling culture.', '24/7 Driverless Metro (M1-M4), S-trains, and Harbour buses.'),
('dublin-ireland', 'Dublin', 'Ireland', 'https://images.unsplash.com/photo-1549918864-48ac978761a4?auto=format&fit=crop&w=800&q=80', '🇮🇪', 'EUR', 'EUR (€)', 0.94, 'English / Irish', 'GMT (UTC+0)', 53.3498, -6.2603, '9.4/10', 'Compact Walkable Center', 'Warm social atmosphere, live traditional music, compact walkable center.', 'Luas Light Rail (Red & Green lines), Dublin Bus, and DART coastal train.'),
('edinburgh-united kingdom', 'Edinburgh', 'United Kingdom', 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=800&q=80', '🇬🇧', 'GBP', 'GBP (£)', 0.79, 'English', 'GMT (UTC+0)', 55.9533, -3.1883, '9.6/10', 'Historic Literary Haven', 'Historic Old Town and Georgian New Town, literary heritage, courteous queuing.', 'Edinburgh Trams connecting airport to Newhaven, and Lothian Buses.'),
('tokyo-global', 'Tokyo', 'Japan', 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80', '🇯🇵', 'JPY', 'JPY (¥)', 162.0, 'Japanese', 'JST (GMT+9)', 35.6762, 139.6503, '9.8/10', '#1 Safest Mega City Worldwide', 'No tipping, quiet trains, dedicated women-only rush-hour carriages.', 'JR Yamanote Line, Tokyo Metro, Keisei Skyliner & Haneda Monorail.'),
('florence-global', 'Florence', 'Italy', 'https://images.unsplash.com/photo-1543429776-2782fc8e1acd?auto=format&fit=crop&w=800&q=80', '🇮🇹', 'EUR', 'EUR (€)', 0.94, 'Italian', 'CET (GMT+1)', 43.7696, 11.2558, '9.5/10', 'Safe Historic Pedestrian Core', 'Modest church dress, artisanal craft culture, walkable Renaissance center.', 'T2 Tram from Peretola Airport and compact historic pedestrian zones.'),
('london-uk', 'London', 'United Kingdom', 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80', '🇬🇧', 'GBP', 'GBP (£)', 0.79, 'English', 'GMT (UTC+0)', 51.5074, -0.1278, '9.4/10', '24/7 Night Tube & CCTV', 'Stand right on escalators, tap contactless cards, text 61016 for BTP.', 'Elizabeth Line, Underground, Overground, and contactless buses.')
ON CONFLICT (id) DO NOTHING;

-- 8. SEED DESTINATION AREAS (Idempotent via NOT EXISTS)
INSERT INTO public.destination_areas (destination_id, area_name, latitude, longitude, lighting_score, walkability_score, transport_score, crowd_level, crime_level, women_safety_score)
SELECT v.destination_id, v.area_name, v.lat, v.lng, v.lighting, v.walkability, v.transport, v.crowd, v.crime, v.women
FROM (VALUES
  ('prague-czech', 'Old Town & Holešovice', 50.0875, 14.4214, 9.6, 9.8, 9.5, 'Moderate', 'Very Low', 9.7),
  ('lisbon-portugal', 'Baixa / Chiado', 38.7107, -9.1390, 9.5, 9.3, 9.6, 'Moderate', 'Very Low', 9.7),
  ('tokyo-global', 'Shibuya & Shinjuku', 35.6595, 139.7004, 9.9, 9.8, 10.0, 'High', 'Extremely Low', 9.9),
  ('paris-france', 'Le Marais (4th Arr.)', 48.8566, 2.3622, 9.4, 9.7, 9.6, 'Moderate', 'Low', 9.4),
  ('florence-global', 'Santa Croce & Oltrarno', 43.7684, 11.2622, 9.5, 9.8, 9.2, 'Moderate', 'Very Low', 9.6),
  ('london-uk', 'Holborn & Covent Garden', 51.5174, -0.1200, 9.5, 9.8, 9.9, 'High', 'Low', 9.5)
) AS v(destination_id, area_name, lat, lng, lighting, walkability, transport, crowd, crime, women)
WHERE NOT EXISTS (
  SELECT 1 FROM public.destination_areas da
  WHERE da.destination_id = v.destination_id AND da.area_name = v.area_name
);

-- 9. SEED VERIFIED ACCOMMODATIONS (Idempotent)
INSERT INTO public.accommodations (destination_id, name, type, price_per_night, price_value, rating, reviews_count, provider_name, booking_link, image_url, safety_features, has_female_dorm, has_247_reception)
SELECT v.destination_id, v.name, v.type, v.price, v.price_val, v.rating, v.reviews, v.provider, v.link, v.img, v.features::jsonb, v.fem, v.rec
FROM (VALUES
  ('prague-czech', 'Mama Shelter Prague', 'Hotel', '$85', 85, 4.9, 1240, 'Booking.com', 'https://www.booking.com/hotel/cz/mama-shelter-prague.html', 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80', '["24/7 front desk security","Keycard elevator locks","Main boulevard location"]', false, true),
  ('prague-czech', 'The RoadHouse Prague', 'Hostel', '$45', 45, 4.9, 980, 'Hostelworld', 'https://www.hostelworld.com/hosteldetails.php/The-RoadHouse-Prague', 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80', '["Dedicated female dorm floors","Privacy pods","Night security host"]', true, true),
  ('lisbon-portugal', 'Yes! Lisbon Hostel', 'Hostel', '$42', 42, 4.9, 2890, 'Hostelworld', 'https://www.hostelworld.com/hosteldetails.php/Yes-Lisbon-Hostel', 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80', '["Keycard female dorm floor","Night security host","Privacy curtains"]', true, true),
  ('lisbon-portugal', 'H10 Duque de Loulé', 'Hotel', '$140', 140, 4.8, 1650, 'Booking.com', 'https://www.booking.com/hotel/pt/h10-duque-de-loule.html', 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80', '["24/7 front desk security","Well-lit avenue","Keycard access"]', false, true),
  ('tokyo-global', 'Nadeshiko Hotel Shibuya', 'Hostel', '$45', 45, 4.9, 1420, 'Hostelworld', 'https://www.hostelworld.com/hosteldetails.php/Nadeshiko-Hotel-Shibuya', 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=400&q=80', '["100% female-only building","Traditional Onsen","Keycard entry"]', true, true),
  ('tokyo-global', 'Hotel Gracery Shinjuku', 'Hotel', '$145', 145, 4.8, 1680, 'Booking.com', 'https://www.booking.com/hotel/jp/hotel-gracery-shinjuku.html', 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80', '["Dedicated female keycard floor","24/7 lobby security","Direct rail access"]', true, true),
  ('florence-global', 'Ostello Bello Firenze', 'Hostel', '$46', 46, 4.8, 1820, 'Hostelworld', 'https://www.hostelworld.com/hosteldetails.php/Ostello-Bello-Firenze', 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80', '["Female keycard floor","24/7 reception","3 min to SMN station"]', true, true),
  ('london-uk', 'The Hoxton, Holborn', 'Hotel', '$180', 180, 4.8, 1890, 'Booking.com', 'https://www.booking.com/hotel/gb/the-hoxton-holborn.html', 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80', '["24/7 front desk security","Central boulevard","Keycard elevators"]', false, true)
) AS v(destination_id, name, type, price, price_val, rating, reviews, provider, link, img, features, fem, rec)
WHERE NOT EXISTS (
  SELECT 1 FROM public.accommodations a
  WHERE a.destination_id = v.destination_id AND a.name = v.name
);

-- 10. SEED PLACES OF INTEREST (Idempotent)
INSERT INTO public.places_of_interest (destination_id, name, category, latitude, longitude, rating, walk_time, energy_required, why_chosen_rationale)
SELECT v.destination_id, v.name, v.cat, v.lat, v.lng, v.rating, v.walk, v.energy, v.why
FROM (VALUES
  ('prague-czech', 'Café Imperial', 'Cafe & Rest', 50.0902, 14.4337, 4.8, '4 min walk', 'Low (Rest)', 'Historic Art Nouveau cafe welcoming single diners with bright lighting.'),
  ('prague-czech', 'Kampa Island & Charles Bridge Artisans', 'Culture & Walk', 50.0853, 14.4086, 4.9, '10 min walk', 'Moderate', 'Vibrant pedestrian riverside island with high visibility.'),
  ('prague-czech', 'Petřín Lookout Tower Trail', 'Parks & Views', 50.0835, 14.3951, 4.8, '22 min walk', 'High Energy', 'Panoramic city views along paved daylight park walkways.'),
  ('lisbon-portugal', 'Miradouro de Santa Luzia', 'Tranquility & Views', 38.7116, -9.1303, 4.9, '5 min walk', 'Moderate', 'Tiled bougainvillea terrace overlooking Tagus River.'),
  ('tokyo-global', 'Shinjuku Gyoen National Garden', 'Tranquility', 35.6852, 139.7101, 4.9, '5 min walk', 'Low (Rest)', 'Gated peaceful national garden with tea house and security.'),
  ('florence-global', 'Giardino Bardini Terrace', 'Tranquility & Views', 43.7634, 11.2564, 4.8, '6 min walk', 'Moderate', 'Quiet panoramic garden overlooking Florence Duomo.'),
  ('london-uk', 'Daunt Books Marylebone', 'Culture & Books', 51.5199, -0.1511, 4.9, '3 min walk', 'Low (Rest)', 'Iconic skylit Edwardian bookshop ideal for solo wanderers.')
) AS v(destination_id, name, cat, lat, lng, rating, walk, energy, why)
WHERE NOT EXISTS (
  SELECT 1 FROM public.places_of_interest p
  WHERE p.destination_id = v.destination_id AND p.name = v.name
);

-- 11. SEED 23 KNOWLEDGE DOCUMENTS (Idempotent via unique index)
INSERT INTO public.knowledge_documents (
  destination_id, title, document_type, source, language, content, metadata
) VALUES
('lisbon-portugal', 'Lisbon Solo Traveller Safety Guide', 'safety', 'Official European Tourism & Solo Safety Bureau', 'en', 'Lisbon is a major European tourist destination. Use normal urban precautions, particularly in crowded tourist areas and on busy public transport. Keep phones, wallets and passports secure. Emergency number in Portugal: 112.', '{"category":"safety","city":"Lisbon","country":"Portugal"}'::jsonb),
('lisbon-portugal', 'Lisbon Public Transport and Getting Around', 'transport', 'Lisbon Municipal Transport Authority', 'en', 'Lisbon has metro, tram, bus, train and ferry services. Historic trams can be crowded on popular routes, so keep belongings secure. The city has steep hills and cobbled surfaces.', '{"category":"transport","city":"Lisbon"}'::jsonb),
('lisbon-portugal', 'Lisbon Local Etiquette', 'culture', 'Portuguese Cultural & Heritage Institute', 'en', 'Portuguese is the local language. Be respectful in residential neighbourhoods, cafés, restaurants and historic areas.', '{"category":"culture","city":"Lisbon"}'::jsonb),
('lisbon-portugal', 'Lisbon Tourist Scam Awareness', 'scams', 'European Consumer Protection & Safety Registry', 'en', 'Be cautious with unsolicited approaches involving donations or distractions. Use official ticketing and transport channels.', '{"category":"scams","city":"Lisbon"}'::jsonb),
('prague-czech', 'Prague Solo Traveller Safety Guide', 'safety', 'Czech Ministry of Interior & Tourist Police', 'en', 'Prague is a major tourist destination. Use normal urban precautions in crowded central areas and transit. Emergency number in the Czech Republic: 112.', '{"category":"safety","city":"Prague"}'::jsonb),
('prague-czech', 'Prague Public Transport and Getting Around', 'transport', 'Prague Integrated Transport (PID)', 'en', 'Prague has metro, tram, bus and rail services. Follow official ticketing rules and use official ticketing channels.', '{"category":"transport","city":"Prague"}'::jsonb),
('prague-czech', 'Prague Local Etiquette', 'culture', 'Prague Tourism & City Guides', 'en', 'Czech is the local language. English is common in tourist areas. Respect residential streets and avoid unnecessary noise.', '{"category":"culture","city":"Prague"}'::jsonb),
('prague-czech', 'Prague Tourist Scam Awareness', 'scams', 'Prague Municipal Police Scam Prevention Unit', 'en', 'Use official exchange or payment channels and check prices before agreeing to services.', '{"category":"scams","city":"Prague"}'::jsonb),
('barcelona-spain', 'Barcelona Solo Traveller Safety Guide', 'safety', 'Mossos d’Esquadra & Barcelona Turisme', 'en', 'Keep phones, wallets and bags secure on public transport and busy avenues. Emergency number in Spain: 112.', '{"category":"safety","city":"Barcelona"}'::jsonb),
('barcelona-spain', 'Barcelona Public Transport', 'transport', 'Transports Metropolitans de Barcelona (TMB)', 'en', 'Barcelona has metro, bus, tram and rail services connecting central neighbourhoods efficiently.', '{"category":"transport","city":"Barcelona"}'::jsonb),
('amsterdam-netherlands', 'Amsterdam Solo Traveller Safety Guide', 'safety', 'Amsterdam Police & Netherlands Tourist Board', 'en', 'Pay close attention around cycle lanes and use normal precautions against petty theft. Emergency number in the Netherlands: 112.', '{"category":"safety","city":"Amsterdam"}'::jsonb),
('amsterdam-netherlands', 'Amsterdam Getting Around', 'transport', 'GVB Amsterdam Urban Transit', 'en', 'Amsterdam has trains, trams, buses, metro and extensive cycling infrastructure.', '{"category":"transport","city":"Amsterdam"}'::jsonb),
('paris-france', 'Paris Solo Traveller Safety Guide', 'safety', 'Prefecture de Police Paris & Atout France', 'en', 'Keep valuables secure around crowded attractions and transit. Choose evening routes with strong lighting and activity. Emergency number in France: 112.', '{"category":"safety","city":"Paris"}'::jsonb),
('paris-france', 'Paris Public Transport', 'transport', 'RATP Paris Transport Authority', 'en', 'Paris has metro, RER, train, bus and tram services. Check accessibility and stairs when travelling with luggage.', '{"category":"transport","city":"Paris"}'::jsonb),
('rome-italy', 'Rome Solo Traveller Safety Guide', 'safety', 'Polizia di Stato & Rome Tourism Office', 'en', 'Use normal precautions against petty theft in crowded historic zones. Emergency number in Italy: 112.', '{"category":"safety","city":"Rome"}'::jsonb),
('rome-italy', 'Rome Local Etiquette', 'culture', 'Ministero della Cultura & Rome Heritage Guide', 'en', 'Respect religious sites and posted dress requirements (shoulders and knees covered).', '{"category":"culture","city":"Rome"}'::jsonb),
('vienna-austria', 'Vienna Solo Traveller Safety Guide', 'safety', 'Vienna Tourist Board & Austrian Police', 'en', 'Vienna has well-used central areas and extensive public transport. Emergency number in Austria: 112.', '{"category":"safety","city":"Vienna"}'::jsonb),
('vienna-austria', 'Vienna Public Transport', 'transport', 'Wiener Linien Transport', 'en', 'Vienna has U-Bahn, tram, bus and rail services connecting the city reliably.', '{"category":"transport","city":"Vienna"}'::jsonb),
('budapest-hungary', 'Budapest Solo Traveller Safety Guide', 'safety', 'Budapest Police & Hungarian Tourism Agency', 'en', 'Verify prices before accepting services and use established transport after dusk. Emergency number in Hungary: 112.', '{"category":"safety","city":"Budapest"}'::jsonb),
('budapest-hungary', 'Budapest Local Etiquette', 'culture', 'Budapest Thermal Baths & Culture Board', 'en', 'Verify current thermal bath opening hours and booking rules on official sites.', '{"category":"culture","city":"Budapest"}'::jsonb),
('copenhagen-denmark', 'Copenhagen Solo Traveller Safety Guide', 'safety', 'Copenhagen Police & VisitDenmark', 'en', 'Be mindful of cycle lanes and consider seasonal daylight hours. Emergency number in Denmark: 112.', '{"category":"safety","city":"Copenhagen"}'::jsonb),
('dublin-ireland', 'Dublin Solo Traveller Safety Guide', 'safety', 'An Garda Síochána & Fáilte Ireland', 'en', 'Choose well-lit evening routes and established transport. Emergency numbers in Ireland: 112 or 999.', '{"category":"safety","city":"Dublin"}'::jsonb),
('edinburgh-united kingdom', 'Edinburgh Solo Traveller Safety Guide', 'safety', 'Police Scotland & VisitScotland', 'en', 'Take care on steep cobbled streets and during wet weather. Emergency numbers in the UK: 999 or 112.', '{"category":"safety","city":"Edinburgh"}'::jsonb)
ON CONFLICT (destination_id, title) DO NOTHING;
