import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "@/lib/firebase";
import type { AccessRequest, AccessStatus } from "@/types/billing";

function requireDb(): Firestore {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error(
      "Firebase is not configured. Check your .env.local environment variables."
    );
  }
  return db;
}

export async function ensureUserAccessRequest(user: User): Promise<boolean> {
  const db = requireDb();

  const adminSnap = await getDoc(doc(db, "admins", user.uid));
  if (adminSnap.exists() && adminSnap.data()?.role === "admin") {
    return true;
  }

  const reqRef = doc(db, "accessRequests", user.uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    return false;
  }

  const now = Date.now();
  const providerId = user.providerData[0]?.providerId ?? "password";

  await setDoc(reqRef, {
    uid: user.uid,
    email: (user.email ?? "").slice(0, 254),
    displayName: (user.displayName ?? "").slice(0, 150),
    providerId: providerId.slice(0, 64),
    status: "pending" satisfies AccessStatus,
    requestedAt: now,
    updatedAt: now,
  });

  return false;
}

export function subscribeUserAccessState(
  user: User,
  onUpdate: (state: {
    isAdmin: boolean;
    status: AccessStatus | null;
    request: AccessRequest | null;
  }) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();

  let adminReady = false;
  let requestReady = false;
  let ensureFinished = false;
  let isAdmin = false;
  let request: AccessRequest | null = null;
  let cancelled = false;

  const emitIfReady = () => {
    if (cancelled || !ensureFinished || !adminReady || !requestReady) return;
    onUpdate({
      isAdmin,
      status: isAdmin ? "approved" : (request?.status ?? null),
      request,
    });
  };

  void ensureUserAccessRequest(user)
    .then(() => {
      ensureFinished = true;
      emitIfReady();
    })
    .catch((err) => {
      ensureFinished = true;
      if (!cancelled) {
        emitIfReady();
        onError?.(
          err instanceof Error ? err : new Error("Failed to register access request.")
        );
      }
    });

  const unsubAdmin = onSnapshot(
    doc(db, "admins", user.uid),
    (snap) => {
      isAdmin = snap.exists() && snap.data()?.role === "admin";
      adminReady = true;
      emitIfReady();
    },
    (err) => {
      adminReady = true;
      isAdmin = false;
      emitIfReady();
      onError?.(err);
    }
  );

  const unsubReq = onSnapshot(
    doc(db, "accessRequests", user.uid),
    (snap) => {
      request = snap.exists() ? (snap.data() as AccessRequest) : null;
      requestReady = true;
      emitIfReady();
    },
    (err) => {
      requestReady = true;
      request = null;
      emitIfReady();
      onError?.(err);
    }
  );

  return () => {
    cancelled = true;
    unsubAdmin();
    unsubReq();
  };
}

export function subscribeAllAccessRequests(
  onData: (requests: AccessRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = requireDb();
  return onSnapshot(
    collection(db, "accessRequests"),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as AccessRequest);
      const priority: Record<AccessStatus, number> = {
        pending: 0,
        approved: 1,
        rejected: 2,
      };
      list.sort((a, b) => {
        const pDiff = (priority[a.status] ?? 9) - (priority[b.status] ?? 9);
        if (pDiff !== 0) return pDiff;
        return (b.updatedAt ?? b.requestedAt) - (a.updatedAt ?? a.requestedAt);
      });
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export async function reviewAccessRequest(
  targetUid: string,
  status: AccessStatus,
  adminUid: string,
  note?: string
): Promise<void> {
  const db = requireDb();
  const now = Date.now();
  const payload: Record<string, unknown> = {
    status,
    updatedAt: now,
    reviewedAt: now,
    reviewedBy: adminUid,
  };
  if (note !== undefined) {
    payload.note = note.trim().slice(0, 300);
  }
  await updateDoc(doc(db, "accessRequests", targetUid), payload);
}

export async function deleteAccessRequest(targetUid: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "accessRequests", targetUid));
}
