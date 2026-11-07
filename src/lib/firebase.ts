import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyBIs5grMxomCiSF8L5QS0e8-QYsY89oXaA",
  authDomain: "dear-trainer.firebaseapp.com",
  projectId: "dear-trainer",
  storageBucket: "dear-trainer.firebasestorage.app",
  messagingSenderId: "298899683004",
  appId: "1:298899683004:web:aeec30b6dd8c968c42c2b9",
  measurementId: "G-0TY34CQ980",
};

// Initialize Firebase (singleton pattern for Next.js)
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Safe Analytics loader for client side
export let analytics: ReturnType<typeof getAnalytics> | null = null;
if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

