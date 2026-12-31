/**
 * Sakhi Firebase Client (Auth + Cloud Firestore)
 *
 * Configured for Google-hosted Firebase project `sakhi-solo-travel-2026`.
 * Provides Authentication (Email/Password + Anonymous/Demo), real-time
 * Cloud Firestore persistence, and zero-pause reliability.
 */

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'firebase/firestore';

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' ? process.env : {});

const firebaseConfig = {
  apiKey: env?.VITE_FIREBASE_API_KEY || 'AIzaSyDIwYl0kX9UFws3j8Bu8osjHPZRVkIbsM4',
  authDomain: env?.VITE_FIREBASE_AUTH_DOMAIN || 'sakhi-solo-travel-2026.firebaseapp.com',
  projectId: env?.VITE_FIREBASE_PROJECT_ID || 'sakhi-solo-travel-2026',
  storageBucket: env?.VITE_FIREBASE_STORAGE_BUCKET || 'sakhi-solo-travel-2026.firebasestorage.app',
  messagingSenderId: env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '621664939934',
  appId: env?.VITE_FIREBASE_APP_ID || '1:621664939934:web:c27219e535499d54aa708f'
};

export const FIREBASE_DATABASE_ID = env?.VITE_FIREBASE_DATABASE_ID || '(default)';
export const isFirebaseConfigured = Boolean(firebaseConfig.projectId && firebaseConfig.apiKey);

export const firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = FIREBASE_DATABASE_ID === '(default)'
  ? getFirestore(firebaseApp)
  : getFirestore(firebaseApp, FIREBASE_DATABASE_ID);

export {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification
};

function sanitizeProfilePayload(profile = {}) {
  const allowed = {};
  const strFields = [
    'name', 'fullName', 'email', 'homeCountry', 'preferredCurrency', 'avatarUrl',
    'budgetTier', 'accPreference', 'transportPref', 'adventureVibe',
    'placesToVisit', 'preferredTransport', 'tripEnergyMotivation',
    'experienceLevel', 'naturalLanguagePreferences', 'emergencyContactPerson',
    'emergencyContactPhone', 'joinedDate'
  ];
  for (const key of strFields) {
    if (typeof profile[key] === 'string') allowed[key] = profile[key].slice(0, 500);
  }
  const boolFields = ['pushNotifications', 'emailAlerts', 'calendarSynced', 'aiAdaptiveLearning'];
  for (const key of boolFields) {
    if (typeof profile[key] === 'boolean') allowed[key] = profile[key];
  }
  return allowed;
}

export const firebaseDbService = {
  async saveUserProfile(uid, profile) {
    if (!uid || !isFirebaseConfigured) return null;
    const payload = {
      ...sanitizeProfilePayload(profile),
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(firestoreDb, 'users', uid), payload, { merge: true });
    return payload;
  },

  async getUserProfile(uid) {
    if (!uid || !isFirebaseConfigured) return null;
    const snap = await getDoc(doc(firestoreDb, 'users', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async saveTrip(uid, trip) {
    if (!uid || !trip?.id || !isFirebaseConfigured) return null;
    const docData = {
      destId: String(trip.destId || trip.destinationId || '').slice(0, 120),
      destName: String(trip.destName || '').slice(0, 150),
      tripStatus: String(trip.tripStatus || 'needs-planning').slice(0, 50),
      startDate: String(trip.startDate || '').slice(0, 30),
      endDate: String(trip.endDate || '').slice(0, 30),
      durationDays: Math.min(365, Math.max(1, parseInt(trip.durationDays || 5, 10) || 5)),
      flightNumber: String(trip.flightNumber || '').slice(0, 100),
      airline: String(trip.airline || '').slice(0, 120),
      arrivalTime: String(trip.arrivalTime || '').slice(0, 30),
      departureTime: String(trip.departureTime || '').slice(0, 30),
      destinationAirport: String(trip.destinationAirport || '').slice(0, 150),
      flightConfirmed: Boolean(trip.flightConfirmed),
      bookedStayName: String(trip.bookedStayName || '').slice(0, 200),
      stayAddress: String(trip.stayAddress || '').slice(0, 300),
      stayConfirmed: Boolean(trip.stayConfirmed),
      planStatus: String(trip.planStatus || 'suggested').slice(0, 50),
      departureFlightConfirmed: Boolean(trip.departureFlightConfirmed),
      departureFlightNumber: String(trip.departureFlightNumber || '').slice(0, 100),
      departureAirline: String(trip.departureAirline || '').slice(0, 120),
      departureDate: String(trip.departureDate || '').slice(0, 30),
      departureAirport: String(trip.departureAirport || '').slice(0, 150),
      returnAirport: String(trip.returnAirport || '').slice(0, 150),
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(firestoreDb, 'users', uid, 'trips', String(trip.id)), docData, { merge: true });
    return { id: String(trip.id), ...docData };
  },

  async getTrips(uid) {
    if (!uid || !isFirebaseConfigured) return [];
    const snap = await getDocs(collection(firestoreDb, 'users', uid, 'trips'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async deleteTrip(uid, tripId) {
    if (!uid || !tripId || !isFirebaseConfigured) return false;
    await deleteDoc(doc(firestoreDb, 'users', uid, 'trips', String(tripId)));
    return true;
  },

  async saveChatMessage(uid, destId, msg) {
    if (!uid || !msg?.text || !isFirebaseConfigured) return null;
    const msgId = String(msg.id || `msg-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
    const sender = ['user', 'sakhi', 'aura'].includes(msg.sender) ? msg.sender : 'user';
    const sequence = Number.isInteger(msg.sequence) ? msg.sequence : Date.now();
    const docData = {
      id: msgId,
      destinationId: String(destId || 'default').slice(0, 120),
      sender,
      text: String(msg.text).slice(0, 7900),
      time: String(msg.time || 'Just now').slice(0, 50),
      sequence,
      createdAt: serverTimestamp()
    };
    await setDoc(doc(firestoreDb, 'users', uid, 'chat_messages', msgId), docData);
    return docData;
  },

  async getChatMessages(uid, destId = null) {
    if (!uid || !isFirebaseConfigured) return [];
    const colRef = collection(firestoreDb, 'users', uid, 'chat_messages');
    const q = destId
      ? query(colRef, where('destinationId', '==', String(destId)), limit(50))
      : query(colRef, orderBy('sequence', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  },

  async saveMemory(uid, key, value, source = 'User Interaction') {
    if (!uid || !key || !isFirebaseConfigured) return null;
    const safeId = String(key).toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 100);
    const docData = {
      preferenceKey: String(key).slice(0, 100),
      preferenceValue: String(value).slice(0, 1000),
      source: String(source).slice(0, 100),
      confidenceScore: 0.95,
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(firestoreDb, 'users', uid, 'memories', safeId), docData, { merge: true });
    return { id: safeId, ...docData };
  },

  async getMemories(uid) {
    if (!uid || !isFirebaseConfigured) return [];
    const snap = await getDocs(collection(firestoreDb, 'users', uid, 'memories'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getCatalogDestinations() {
    const snap = await getDocs(collection(firestoreDb, 'destinations'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getCatalogAccommodations(destId) {
    const q = destId
      ? query(collection(firestoreDb, 'accommodations'), where('destinationId', '==', destId))
      : collection(firestoreDb, 'accommodations');
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getCatalogKnowledge(cityOrDestId) {
    const snap = await getDocs(collection(firestoreDb, 'knowledge_documents'));
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!cityOrDestId) return all;
    const needle = String(cityOrDestId).toLowerCase().split('-')[0];
    return all.filter((docItem) =>
      String(docItem.destinationId || '').toLowerCase().includes(needle) ||
      String(docItem.city || '').toLowerCase().includes(needle)
    );
  }
};
