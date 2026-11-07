import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { QuestionSubmission, INITIAL_QUESTIONS } from "../data/knowledge";
import { getStoredQuestions } from "./storage";

const COLLECTION_NAME = "questions";

/**
 * Subscribe to real-time updates from Firestore 'questions' collection.
 * Falls back gracefully to localStorage if offline or during rule initial setup.
 */
export function subscribeToQuestions(
  onUpdate: (questions: QuestionSubmission[]) => void
): () => void {
  try {
    const q = query(collection(db, COLLECTION_NAME), orderBy("submittedAt", "desc"));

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
              status: data.status || "New",
              submittedAt: data.submittedAt?.toDate
                ? data.submittedAt.toDate().toISOString()
                : data.submittedAt || new Date().toISOString(),
              trainerAnswer: data.trainerAnswer || undefined,
              answeredAt: data.answeredAt?.toDate
                ? data.answeredAt.toDate().toISOString()
                : data.answeredAt || undefined,
            };
          });
          onUpdate(items);
        } else {
          // If Firestore collection has no documents yet, provide the initial sample questions
          const local = getStoredQuestions();
          onUpdate(local.length > 0 ? local : INITIAL_QUESTIONS);
        }
      },
      (error) => {
        console.warn("Firestore snapshot listener notice (falling back to local storage):", error.message);
        onUpdate(getStoredQuestions());
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn("Could not attach Firestore listener:", err);
    onUpdate(getStoredQuestions());
    return () => {};
  }
}

/**
 * Add a new question to Firestore.
 */
export async function addQuestionToFirestore(
  data: Omit<QuestionSubmission, "id" | "status" | "submittedAt">
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...data,
      status: "New",
      submittedAt: serverTimestamp(),
      createdAtIso: new Date().toISOString(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error adding question to Firestore:", error);
    throw error;
  }
}

/**
 * Update question status and trainer answer in Firestore.
 */
export async function updateQuestionInFirestore(
  id: string,
  updates: Partial<QuestionSubmission>
): Promise<void> {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    const payload: Record<string, unknown> = { ...updates };
    if (updates.trainerAnswer) {
      payload.answeredAt = serverTimestamp();
    }
    await updateDoc(docRef, payload);
  } catch (error) {
    console.error("Error updating question in Firestore:", error);
    throw error;
  }
}

/**
 * Delete a question from Firestore.
 */
export async function deleteQuestionFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.error("Error deleting question from Firestore:", error);
    throw error;
  }
}
