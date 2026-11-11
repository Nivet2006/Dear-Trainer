import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  QuestionSubmission,
  QuestionStatus,
  StudentFeedback,
  ConversationMessage,
  TopicItem,
  LearningModule,
  DEFAULT_TOPICS,
  DEFAULT_LEARNING_MODULES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_SEMESTERS,
} from "../data/knowledge";
import { getStoredQuestions } from "./storage";
import { PRIMARY_ADMIN_EMAIL } from "../config/admins";

const QUESTIONS_COLLECTION = "questions";
const TOPICS_COLLECTION = "topics";
const MODULES_COLLECTION = "learning_modules";
const SETTINGS_COLLECTION = "settings";

function parseFirestoreTimestamp(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const ts = value as { toDate: () => Date };
    return ts.toDate().toISOString();
  }
  return typeof value === "string" ? value : undefined;
}

// ==========================================
// 1. DYNAMIC QUESTIONS
// ==========================================

export function subscribeToQuestions(
  onUpdate: (questions: QuestionSubmission[]) => void
): () => void {
  try {
    const q = query(collection(db, QUESTIONS_COLLECTION), orderBy("submittedAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const items: QuestionSubmission[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              studentName: data.studentName || "Anonymous Student",
              collegeEmail: data.collegeEmail || "",
              department: data.department || "Other",
              semester: data.semester || "Other",
              topic: data.topic || "Communication Skills",
              question: data.question || "",
              status: (data.status as QuestionStatus) || "New",
              submittedAt:
                parseFirestoreTimestamp(data.submittedAt) || new Date().toISOString(),
              trainerAnswer: data.trainerAnswer || undefined,
              answeredAt: parseFirestoreTimestamp(data.answeredAt),
              resolutionRequestedAt: parseFirestoreTimestamp(data.resolutionRequestedAt),
              closedAt: parseFirestoreTimestamp(data.closedAt),
              studentFeedback: (data.studentFeedback as StudentFeedback) || undefined,
              messages: data.messages || [],
            };
          });
          onUpdate(items);
        } else {
          // Dynamic empty database: No hardcoded questions!
          const local = getStoredQuestions();
          onUpdate(local.length > 0 ? local : []);
        }
      },
      (error) => {
        console.warn("Firestore snapshot listener notice (local storage fallback):", error.message);
        onUpdate(getStoredQuestions());
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn("Could not attach Firestore questions listener:", err);
    onUpdate(getStoredQuestions());
    return () => {};
  }
}

export async function addQuestionToFirestore(
  data: Omit<QuestionSubmission, "id" | "status" | "submittedAt">
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, QUESTIONS_COLLECTION), {
      ...data,
      status: "New",
      submittedAt: serverTimestamp(),
      createdAtIso: new Date().toISOString(),
      messages: [],
    });
    return docRef.id;
  } catch (error) {
    console.error("Error adding question to Firestore:", error);
    throw error;
  }
}

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  );
}

export async function updateQuestionInFirestore(
  id: string,
  updates: Partial<QuestionSubmission>,
  fallbackDoc?: QuestionSubmission
): Promise<void> {
  const docRef = doc(db, QUESTIONS_COLLECTION, id);
  const payload: Record<string, unknown> = stripUndefined({
    ...(updates as Record<string, unknown>),
  });
  if (updates.trainerAnswer) {
    payload.answeredAt = serverTimestamp();
  }
  if (updates.status === "Awaiting Confirmation") {
    payload.resolutionRequestedAt = serverTimestamp();
  }
  if (updates.status === "Closed") {
    payload.closedAt = serverTimestamp();
  }

  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "not-found" && fallbackDoc) {
      await setDoc(
        docRef,
        stripUndefined({
          ...(fallbackDoc as unknown as Record<string, unknown>),
          ...payload,
        }),
        { merge: true }
      );
      return;
    }
    console.error("Error updating question in Firestore:", error);
    throw error;
  }
}

export async function deleteQuestionFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, QUESTIONS_COLLECTION, id));
  } catch (error) {
    console.error("Error deleting question from Firestore:", error);
    throw error;
  }
}

export async function addMessageToQuestionInFirestore(
  id: string,
  message: ConversationMessage,
  newStatus?: QuestionStatus,
  fallbackDoc?: QuestionSubmission
): Promise<void> {
  const docRef = doc(db, QUESTIONS_COLLECTION, id);
  const payload: Record<string, unknown> = {
    messages: arrayUnion(message),
  };
  if (newStatus) {
    payload.status = newStatus;
  }

  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "not-found" && fallbackDoc) {
      await setDoc(
        docRef,
        stripUndefined({
          ...(fallbackDoc as unknown as Record<string, unknown>),
          messages: [...(fallbackDoc.messages || []), message],
          ...(newStatus ? { status: newStatus } : {}),
        }),
        { merge: true }
      );
      return;
    }
    console.error("Error adding message in Firestore:", error);
    throw error;
  }
}

// ==========================================
// 2. DYNAMIC TOPICS
// ==========================================

export function subscribeToTopics(
  onUpdate: (topics: TopicItem[]) => void
): () => void {
  try {
    const topicsRef = collection(db, TOPICS_COLLECTION);
    const unsubscribe = onSnapshot(
      topicsRef,
      async (snapshot) => {
        if (!snapshot.empty) {
          const items: TopicItem[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name || "Untitled Topic",
              icon: data.icon || "💬",
              summary: data.summary || "",
              details: Array.isArray(data.details) ? data.details : [],
            };
          });
          onUpdate(items);
        } else {
          // Seed defaults into database if freshly created
          try {
            for (const t of DEFAULT_TOPICS) {
              await setDoc(doc(db, TOPICS_COLLECTION, t.id), t);
            }
          } catch {
            // If offline, provide default topics
          }
          onUpdate(DEFAULT_TOPICS);
        }
      },
      (err) => {
        console.warn("Topics listener notice:", err.message);
        onUpdate(DEFAULT_TOPICS);
      }
    );
    return unsubscribe;
  } catch {
    onUpdate(DEFAULT_TOPICS);
    return () => {};
  }
}

export async function addTopicToFirestore(topic: Omit<TopicItem, "id"> & { id?: string }): Promise<void> {
  const id = topic.id || "topic_" + Date.now().toString(36);
  await setDoc(doc(db, TOPICS_COLLECTION, id), { ...topic, id });
}

// ==========================================
// 3. DYNAMIC LEARNING MODULES
// ==========================================

export function subscribeToLearningModules(
  onUpdate: (modules: LearningModule[]) => void
): () => void {
  try {
    const modulesRef = collection(db, MODULES_COLLECTION);
    const unsubscribe = onSnapshot(
      modulesRef,
      async (snapshot) => {
        if (!snapshot.empty) {
          const items: LearningModule[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              category: data.category || "GENERAL",
              title: data.title || "Untitled Blueprint",
              timeGuideline: data.timeGuideline || undefined,
              summary: data.summary || "",
              steps: Array.isArray(data.steps) ? data.steps : [],
            };
          });
          onUpdate(items);
        } else {
          // Seed defaults into database if empty
          try {
            for (const m of DEFAULT_LEARNING_MODULES) {
              await setDoc(doc(db, MODULES_COLLECTION, m.id), m);
            }
          } catch {
            // fallback
          }
          onUpdate(DEFAULT_LEARNING_MODULES);
        }
      },
      (err) => {
        console.warn("Learning modules listener notice:", err.message);
        onUpdate(DEFAULT_LEARNING_MODULES);
      }
    );
    return unsubscribe;
  } catch {
    onUpdate(DEFAULT_LEARNING_MODULES);
    return () => {};
  }
}

// ==========================================
// 4. DYNAMIC ACADEMIC METADATA (DEPARTMENTS & SEMESTERS)
// ==========================================

export function subscribeToAcademicMeta(
  onUpdate: (meta: { departments: string[]; semesters: string[] }) => void
): () => void {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, "academic");
    const unsubscribe = onSnapshot(
      docRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          onUpdate({
            departments: Array.isArray(data.departments) && data.departments.length > 0
              ? data.departments
              : Array.from(DEFAULT_DEPARTMENTS),
            semesters: Array.isArray(data.semesters) && data.semesters.length > 0
              ? data.semesters
              : Array.from(DEFAULT_SEMESTERS),
          });
        } else {
          // Seed initial config into Firestore
          try {
            await setDoc(docRef, {
              departments: Array.from(DEFAULT_DEPARTMENTS),
              semesters: Array.from(DEFAULT_SEMESTERS),
            });
          } catch {
            // fallback
          }
          onUpdate({
            departments: Array.from(DEFAULT_DEPARTMENTS),
            semesters: Array.from(DEFAULT_SEMESTERS),
          });
        }
      },
      () => {
        onUpdate({
          departments: Array.from(DEFAULT_DEPARTMENTS),
          semesters: Array.from(DEFAULT_SEMESTERS),
        });
      }
    );
    return unsubscribe;
  } catch {
    onUpdate({
      departments: Array.from(DEFAULT_DEPARTMENTS),
      semesters: Array.from(DEFAULT_SEMESTERS),
    });
    return () => {};
  }
}

// ==========================================
// 5. DYNAMIC AUTHORIZED ADMIN / TRAINER EMAILS
// ==========================================

const DEFAULT_ADMIN_EMAILS = PRIMARY_ADMIN_EMAIL ? [PRIMARY_ADMIN_EMAIL] : [];

export function subscribeToAdminEmails(
  onUpdate: (emails: string[]) => void
): () => void {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, "admins");
    const unsubscribe = onSnapshot(
      docRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const list: string[] = Array.isArray(data.emails) ? data.emails : DEFAULT_ADMIN_EMAILS;
          onUpdate(list);
        } else {
          // Seed default admin in Firestore
          try {
            await setDoc(docRef, { emails: DEFAULT_ADMIN_EMAILS });
          } catch {
            // fallback
          }
          onUpdate(DEFAULT_ADMIN_EMAILS);
        }
      },
      () => {
        onUpdate(DEFAULT_ADMIN_EMAILS);
      }
    );
    return unsubscribe;
  } catch {
    onUpdate(DEFAULT_ADMIN_EMAILS);
    return () => {};
  }
}

export async function addAdminEmailToFirestore(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const docRef = doc(db, SETTINGS_COLLECTION, "admins");
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    await updateDoc(docRef, { emails: arrayUnion(normalized) });
  } else {
    await setDoc(docRef, { emails: [normalized, ...DEFAULT_ADMIN_EMAILS] });
  }
}

export async function removeAdminEmailFromFirestore(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const docRef = doc(db, SETTINGS_COLLECTION, "admins");
  await updateDoc(docRef, { emails: arrayRemove(normalized) });
}
