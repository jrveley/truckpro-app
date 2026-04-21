import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyB0aBmle6B9u0tGqm8PNc2p6X5qPtEtOxQ',
  authDomain: 'trucking-b0898.firebaseapp.com',
  projectId: 'trucking-b0898',
  storageBucket: 'trucking-b0898.firebasestorage.app',
  messagingSenderId: '446172155118',
  appId: '1:446172155118:web:e3f50cdb4a6f93ea8a37ff',
  measurementId: 'G-L45P1DDY2Q',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export { firebaseConfig };
