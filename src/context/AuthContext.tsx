"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import { isAuthorizedTrainer, PRIMARY_ADMIN_EMAIL } from "../config/admins";
import { subscribeToAdminEmails } from "../lib/firestore";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isSigningIn: boolean;
  isTrainer: boolean;
  signInWithGoogle: () => Promise<User | null>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isSigningIn: false,
  isTrainer: false,
  signInWithGoogle: async () => null,
  logOut: async () => {},
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [adminEmails, setAdminEmails] = useState<string[]>(
    PRIMARY_ADMIN_EMAIL ? [PRIMARY_ADMIN_EMAIL] : []
  );

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    const unsubscribeAdmins = subscribeToAdminEmails((emails) => {
      setAdminEmails(emails);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeAdmins();
    };
  }, []);

  const normalizedUserEmail = user?.email?.trim().toLowerCase() || "";
  const isTrainer =
    Boolean(normalizedUserEmail) &&
    (isAuthorizedTrainer(normalizedUserEmail) ||
      adminEmails.some(
        (e) => Boolean(e) && e.trim().toLowerCase() === normalizedUserEmail
      ));

  const signInWithGoogle = async (): Promise<User | null> => {
    if (isSigningIn) return null; // Prevent duplicate concurrent popups

    setIsSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      return credential.user;
    } catch (error) {
      const err = error as { code?: string; message?: string };
      
      // Known benign user actions (closing popup, clicking again, or popup blocker)
      const ignoredCodes = [
        "auth/popup-closed-by-user",
        "auth/cancelled-popup-request",
        "auth/user-cancelled",
      ];

      if (err?.code && ignoredCodes.includes(err.code)) {
        // Expected cancellation, do not crash the app
        console.info("Firebase sign-in popup was closed or cancelled by the user.");
      } else if (err?.code === "auth/popup-blocked") {
        alert("The sign-in popup was blocked by your browser. Please allow popups for localhost / this site.");
      } else {
        console.error("Firebase Sign-In Error:", err?.code, err?.message);
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const logOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Firebase Sign-Out error:", error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, isSigningIn, isTrainer, signInWithGoogle, logOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
