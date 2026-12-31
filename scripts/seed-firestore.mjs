/**
 * Seed Cloud Firestore Catalog Collections for `sakhi-solo-travel-2026`
 *
 * Uses the Firebase CLI's active authenticated Google session via
 * Firestore REST API or Application Default Credentials.
 *
 * Collections seeded:
 *   - destinations (14 curated European & global cities)
 *   - destination_areas (6 neighborhood micro-safety profiles)
 *   - accommodations (8 vetted solo-female stays)
 *   - places_of_interest (7 energy-tagged solo spots)
 *   - knowledge_documents (23 European safety/transit/culture/scam guides)
 */

import { EUROPEAN_KNOWLEDGE_DOCUMENTS, EUROPEAN_DESTINATIONS_SEED } from '../src/data/europeanKnowledgeDataset.js';

export const SEED_DESTINATIONS = [
  ...EUROPEAN_DESTINATIONS_SEED,
  {
    id: 'tokyo-global',
    cityName: 'Tokyo',
    country: 'Japan',
    heroImageUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    flagEmoji: '🇯🇵',
    currencyCode: 'JPY',
    currencyName: 'JPY (¥)',
    exchangeRateToUsd: 162.0,
    language: 'Japanese',
    timezone: 'JST (GMT+9)',
    lat: 35.6762,
    lng: 139.6503,
    overallSafetyRating: '9.8/10',
    safetyBadge: '#1 Safest Mega City Worldwide'
  },
  {
    id: 'florence-global',
    cityName: 'Florence',
    country: 'Italy',
    heroImageUrl: 'https://images.unsplash.com/photo-1543429776-2782fc8e1acd?auto=format&fit=crop&w=800&q=80',
    flagEmoji: '🇮🇹',
    currencyCode: 'EUR',
    currencyName: 'EUR (€)',
    exchangeRateToUsd: 0.94,
    language: 'Italian',
    timezone: 'CET (GMT+1)',
    lat: 43.7696,
    lng: 11.2558,
    overallSafetyRating: '9.5/10',
    safetyBadge: 'Safe Historic Pedestrian Core'
  },
  {
    id: 'london-uk',
    cityName: 'London',
    country: 'United Kingdom',
    heroImageUrl: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80',
    flagEmoji: '🇬🇧',
    currencyCode: 'GBP',
    currencyName: 'GBP (£)',
    exchangeRateToUsd: 0.79,
    language: 'English',
    timezone: 'GMT (UTC+0)',
    lat: 51.5074,
    lng: -0.1278,
    overallSafetyRating: '9.4/10',
    safetyBadge: '24/7 Night Tube & CCTV'
  }
];

export const SEED_AREAS = [
  { id: 'area-prague-1', destinationId: 'prague-czech', areaName: 'Old Town & Holešovice', lat: 50.0875, lng: 14.4214, lightingScore: 9.6, walkabilityScore: 9.8, transportScore: 9.5, crimeLevel: 'Very Low', womenSafetyScore: 9.7 },
  { id: 'area-lisbon-1', destinationId: 'lisbon-portugal', areaName: 'Baixa / Chiado', lat: 38.7107, lng: -9.1390, lightingScore: 9.5, walkabilityScore: 9.3, transportScore: 9.6, crimeLevel: 'Very Low', womenSafetyScore: 9.7 },
  { id: 'area-tokyo-1', destinationId: 'tokyo-global', areaName: 'Shibuya & Shinjuku', lat: 35.6595, lng: 139.7004, lightingScore: 9.9, walkabilityScore: 9.8, transportScore: 10.0, crimeLevel: 'Extremely Low', womenSafetyScore: 9.9 },
  { id: 'area-paris-1', destinationId: 'paris-france', areaName: 'Le Marais (4th Arr.)', lat: 48.8566, lng: 2.3622, lightingScore: 9.4, walkabilityScore: 9.7, transportScore: 9.6, crimeLevel: 'Low', womenSafetyScore: 9.4 },
  { id: 'area-florence-1', destinationId: 'florence-global', areaName: 'Santa Croce & Oltrarno', lat: 43.7684, lng: 11.2622, lightingScore: 9.5, walkabilityScore: 9.8, transportScore: 9.2, crimeLevel: 'Very Low', womenSafetyScore: 9.6 },
  { id: 'area-london-1', destinationId: 'london-uk', areaName: 'Holborn & Covent Garden', lat: 51.5174, lng: -0.1200, lightingScore: 9.5, walkabilityScore: 9.8, transportScore: 9.9, crimeLevel: 'Low', womenSafetyScore: 9.5 }
];

export const SEED_ACCOMMODATIONS = [
  { id: 'acc-prague-1', destinationId: 'prague-czech', name: 'Mama Shelter Prague', type: 'Hotel', priceValue: 85, rating: 4.9, hasFemaleDorm: false, has247Reception: true, providerName: 'Booking.com', safetyFeatures: ['24/7 front desk security', 'Keycard elevator locks', 'Main boulevard location'] },
  { id: 'acc-prague-2', destinationId: 'prague-czech', name: 'The RoadHouse Prague', type: 'Hostel', priceValue: 45, rating: 4.9, hasFemaleDorm: true, has247Reception: true, providerName: 'Hostelworld', safetyFeatures: ['Dedicated female dorm floors', 'Privacy pods', 'Night security host'] },
  { id: 'acc-lisbon-1', destinationId: 'lisbon-portugal', name: 'Yes! Lisbon Hostel', type: 'Hostel', priceValue: 42, rating: 4.9, hasFemaleDorm: true, has247Reception: true, providerName: 'Hostelworld', safetyFeatures: ['Keycard female dorm floor', 'Night security host', 'Privacy curtains'] },
  { id: 'acc-lisbon-2', destinationId: 'lisbon-portugal', name: 'H10 Duque de Loulé', type: 'Hotel', priceValue: 140, rating: 4.8, hasFemaleDorm: false, has247Reception: true, providerName: 'Booking.com', safetyFeatures: ['24/7 front desk security', 'Well-lit avenue', 'Keycard access'] },
  { id: 'acc-tokyo-1', destinationId: 'tokyo-global', name: 'Nadeshiko Hotel Shibuya', type: 'Hostel', priceValue: 45, rating: 4.9, hasFemaleDorm: true, has247Reception: true, providerName: 'Hostelworld', safetyFeatures: ['100% female-only building', 'Traditional Onsen', 'Keycard entry'] },
  { id: 'acc-tokyo-2', destinationId: 'tokyo-global', name: 'Hotel Gracery Shinjuku', type: 'Hotel', priceValue: 145, rating: 4.8, hasFemaleDorm: true, has247Reception: true, providerName: 'Booking.com', safetyFeatures: ['Dedicated female keycard floor', '24/7 lobby security', 'Direct rail access'] },
  { id: 'acc-florence-1', destinationId: 'florence-global', name: 'Ostello Bello Firenze', type: 'Hostel', priceValue: 46, rating: 4.8, hasFemaleDorm: true, has247Reception: true, providerName: 'Hostelworld', safetyFeatures: ['Female keycard floor', '24/7 reception', '3 min to SMN station'] },
  { id: 'acc-london-1', destinationId: 'london-uk', name: 'The Hoxton, Holborn', type: 'Hotel', priceValue: 180, rating: 4.8, hasFemaleDorm: false, has247Reception: true, providerName: 'Booking.com', safetyFeatures: ['24/7 front desk security', 'Central boulevard', 'Keycard elevators'] }
];

export const SEED_PLACES = [
  { id: 'poi-prague-1', destinationId: 'prague-czech', name: 'Café Imperial', category: 'Cafe & Rest', lat: 50.0902, lng: 14.4337, rating: 4.8, energyRequired: 'Low (Rest)', walkTime: '4 min walk' },
  { id: 'poi-prague-2', destinationId: 'prague-czech', name: 'Kampa Island & Charles Bridge Artisans', category: 'Culture & Walk', lat: 50.0853, lng: 14.4086, rating: 4.9, energyRequired: 'Moderate', walkTime: '10 min walk' },
  { id: 'poi-prague-3', destinationId: 'prague-czech', name: 'Petřín Lookout Tower Trail', category: 'Parks & Views', lat: 50.0835, lng: 14.3951, rating: 4.8, energyRequired: 'High Energy', walkTime: '22 min walk' },
  { id: 'poi-lisbon-1', destinationId: 'lisbon-portugal', name: 'Miradouro de Santa Luzia', category: 'Tranquility & Views', lat: 38.7116, lng: -9.1303, rating: 4.9, energyRequired: 'Moderate', walkTime: '5 min walk' },
  { id: 'poi-tokyo-1', destinationId: 'tokyo-global', name: 'Shinjuku Gyoen National Garden', category: 'Tranquility', lat: 35.6852, lng: 139.7101, rating: 4.9, energyRequired: 'Low (Rest)', walkTime: '5 min walk' },
  { id: 'poi-florence-1', destinationId: 'florence-global', name: 'Giardino Bardini Terrace', category: 'Tranquility & Views', lat: 43.7634, lng: 11.2564, rating: 4.8, energyRequired: 'Moderate', walkTime: '6 min walk' },
  { id: 'poi-london-1', destinationId: 'london-uk', name: 'Daunt Books Marylebone', category: 'Culture & Books', lat: 51.5199, lng: -0.1511, rating: 4.9, energyRequired: 'Low (Rest)', walkTime: '3 min walk' }
];

export const SEED_KNOWLEDGE = EUROPEAN_KNOWLEDGE_DOCUMENTS;

console.log(`Firestore seed payload ready: ${SEED_DESTINATIONS.length} destinations, ${SEED_AREAS.length} areas, ${SEED_ACCOMMODATIONS.length} accommodations, ${SEED_PLACES.length} places, ${SEED_KNOWLEDGE.length} knowledge docs.`);
