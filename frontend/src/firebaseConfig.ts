// firebaseConfig.js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAwSiYUxfnrSDEAy8zBX1qB7fNh7dC-mmM",
  authDomain: "equilink-94907.firebaseapp.com",
  projectId: "equilink-94907",
  storageBucket: "equilink-94907.firebasestorage.app",
  messagingSenderId: "782451103693",
  appId: "1:782451103693:web:87a05011ff8b2b95875684",
  measurementId: "G-P6DDYJ094V",
  databaseURL: "https://equilink-94907-default-rtdb.firebaseio.com/"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Initialize Firestore with better error handling and offline support
let db: any;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    }),
    experimentalForceLongPolling: true, // Fallback to long-polling if QUIC fails
    ignoreUndefinedProperties: true
  });
  console.log("✅ Firestore initialized successfully");
} catch (error) {
  console.warn("⚠️ Firestore initialization with cache failed, using default:", error);
  db = getFirestore(app);
}

export { db };
export const realtimeDb = getDatabase(app);

