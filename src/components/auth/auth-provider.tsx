"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  getFirebaseAppCheck,
  getFirebaseAuth,
  googleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase";
import { subscribeUserAccessState } from "@/lib/access-service";
import type { UserAccessState } from "@/types/billing";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  configured: boolean;
  access: UserAccessState;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_ACCESS_STATE: UserAccessState = {
  loading: false,
  isAdmin: false,
  status: null,
  request: null,
  error: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [configured] = useState<boolean>(() => isFirebaseConfigured());
  const [loading, setLoading] = useState<boolean>(() => isFirebaseConfigured());
  const [access, setAccess] = useState<UserAccessState>(DEFAULT_ACCESS_STATE);

  useEffect(() => {
    getFirebaseAppCheck();
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      if (nextUser) {
        setAccess({
          loading: true,
          isAdmin: false,
          status: null,
          request: null,
          error: null,
        });
      } else {
        setAccess(DEFAULT_ACCESS_STATE);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !configured) {
      return;
    }

    const unsubAccess = subscribeUserAccessState(
      user,
      (nextState) => {
        setAccess({
          loading: false,
          isAdmin: nextState.isAdmin,
          status: nextState.status,
          request: nextState.request,
          error: null,
        });
      },
      (err) => {
        setAccess((prev) => ({
          ...prev,
          loading: false,
          error: err.message,
        }));
      }
    );

    return () => unsubAccess();
  }, [user, configured]);

  async function signInWithEmail(email: string, password: string) {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured.");
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function signUpWithEmail(
    email: string,
    password: string,
    displayName?: string
  ) {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured.");
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName?.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
  }

  async function signInWithGoogle() {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured.");
    await signInWithPopup(auth, googleProvider);
  }

  async function signOut() {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await firebaseSignOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configured,
        access,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
