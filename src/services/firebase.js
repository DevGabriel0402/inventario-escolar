/**
 * Inicialização do Firebase.
 * A configuração Web do Firebase é pública por natureza (identifica o projeto);
 * a proteção dos dados é feita pelas regras do Firestore (firestore.rules).
 */
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  // eslint-disable-next-line no-console
  console.error('Configuração do Firebase ausente. Verifique o arquivo .env (veja .env.example).');
}

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Cache local persistente: reduz leituras no Firestore (importante no plano gratuito).
let firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  firestore = initializeFirestore(app, {});
}
export const db = firestore;

// Google Analytics (gratuito e opcional). Carregado sob demanda para não pesar o app.
if (firebaseConfig.measurementId && typeof window !== 'undefined') {
  import('firebase/analytics')
    .then(({ getAnalytics, isSupported }) =>
      isSupported().then((ok) => ok && getAnalytics(app))
    )
    .catch(() => {});
}
