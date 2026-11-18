import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  writeBatch,
  runTransaction,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  QuestionSubmission,
  QuestionStatus,
  StudentFeedback,
  ConversationMessage,
  TopicItem,
  LearningModule,
  StudentRecord,
  StudentMappingSource,
  TrainerProfile,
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
const STUDENTS_COLLECTION = "students";
const STUDENT_EMAIL_INDEX_COLLECTION = "student_email_index";

function toEmailIndexId(email: string): string {
  return encodeURIComponent(email.trim().toLowerCase());
}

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
          const itemsById = new Map(items.map((item) => [item.id, item]));
          const defaultIds = new Set(DEFAULT_TOPICS.map((topic) => topic.id));
          const mergedTopics = [
            ...DEFAULT_TOPICS.map((topic) => itemsById.get(topic.id) || topic),
            ...items.filter((item) => !defaultIds.has(item.id)),
          ];
          onUpdate(mergedTopics);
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
// 5. DYNAMIC AUTHORIZED ADMIN / TRAINER ACCESS
// ==========================================

const DEFAULT_ADMIN_EMAILS = PRIMARY_ADMIN_EMAIL ? [PRIMARY_ADMIN_EMAIL] : [];
const DEFAULT_TRAINERS: TrainerProfile[] = PRIMARY_ADMIN_EMAIL
  ? [
      {
        name: "Primary Admin",
        email: PRIMARY_ADMIN_EMAIL.trim().toLowerCase(),
      },
    ]
  : [];

function mergeTrainerProfiles(
  rawEmails: unknown,
  rawTrainers: unknown
): TrainerProfile[] {
  const map = new Map<string, TrainerProfile>();

  if (Array.isArray(rawTrainers)) {
    for (const item of rawTrainers) {
      if (!item || typeof item !== "object") continue;
      const obj = item as { name?: unknown; email?: unknown; addedAt?: unknown };
      const email = String(obj.email || "").trim().toLowerCase();
      if (!email) continue;
      map.set(email, {
        name: String(obj.name || "").trim(),
        email,
        addedAt: typeof obj.addedAt === "string" ? obj.addedAt : undefined,
      });
    }
  }

  if (Array.isArray(rawEmails)) {
    for (const rawEmail of rawEmails) {
      const email = String(rawEmail || "").trim().toLowerCase();
      if (!email) continue;
      if (!map.has(email)) {
        const isPrimary =
          Boolean(PRIMARY_ADMIN_EMAIL) &&
          email === PRIMARY_ADMIN_EMAIL.trim().toLowerCase();
        map.set(email, {
          name: isPrimary ? "Primary Admin" : "",
          email,
        });
      }
    }
  }

  if (PRIMARY_ADMIN_EMAIL) {
    const primary = PRIMARY_ADMIN_EMAIL.trim().toLowerCase();
    if (!map.has(primary)) {
      map.set(primary, { name: "Primary Admin", email: primary });
    }
  }

  return Array.from(map.values());
}

export function subscribeToAuthorizedTrainers(
  onUpdate: (trainers: TrainerProfile[]) => void
): () => void {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, "admins");
    const unsubscribe = onSnapshot(
      docRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          onUpdate(mergeTrainerProfiles(data.emails, data.trainers));
        } else {
          try {
            await setDoc(docRef, {
              emails: DEFAULT_ADMIN_EMAILS,
              trainers: DEFAULT_TRAINERS,
            });
          } catch {
            // fallback
          }
          onUpdate(DEFAULT_TRAINERS);
        }
      },
      () => {
        onUpdate(DEFAULT_TRAINERS);
      }
    );
    return unsubscribe;
  } catch {
    onUpdate(DEFAULT_TRAINERS);
    return () => {};
  }
}

export function subscribeToAdminEmails(
  onUpdate: (emails: string[]) => void
): () => void {
  return subscribeToAuthorizedTrainers((trainers) => {
    onUpdate(trainers.map((t) => t.email));
  });
}

export async function addAuthorizedTrainerToFirestore(
  name: string,
  email: string
): Promise<void> {
  const cleanName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new Error("Please enter a valid trainer email address.");
  }

  const docRef = doc(db, SETTINGS_COLLECTION, "admins");
  const nowIso = new Date().toISOString();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists() ? snap.data() : {};
    const current = mergeTrainerProfiles(data.emails, data.trainers);

    const existingIdx = current.findIndex(
      (t) => t.email.toLowerCase() === normalizedEmail
    );

    if (existingIdx >= 0) {
      current[existingIdx] = {
        ...current[existingIdx],
        name: cleanName || current[existingIdx].name,
      };
    } else {
      current.push({
        name: cleanName,
        email: normalizedEmail,
        addedAt: nowIso,
      });
    }

    const updatedEmails = Array.from(new Set(current.map((t) => t.email)));
    tx.set(
      docRef,
      {
        emails: updatedEmails,
        trainers: current.map((t) =>
          stripUndefined({
            name: t.name,
            email: t.email,
            addedAt: t.addedAt,
          })
        ),
      },
      { merge: true }
    );
  });
}

export async function removeAuthorizedTrainerFromFirestore(
  email: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (
    PRIMARY_ADMIN_EMAIL &&
    normalizedEmail === PRIMARY_ADMIN_EMAIL.trim().toLowerCase()
  ) {
    throw new Error("The primary admin email cannot be removed.");
  }

  const docRef = doc(db, SETTINGS_COLLECTION, "admins");
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const filtered = mergeTrainerProfiles(data.emails, data.trainers).filter(
      (t) => t.email.toLowerCase() !== normalizedEmail
    );
    tx.set(
      docRef,
      {
        emails: filtered.map((t) => t.email),
        trainers: filtered.map((t) =>
          stripUndefined({
            name: t.name,
            email: t.email,
            addedAt: t.addedAt,
          })
        ),
      },
      { merge: true }
    );
  });
}

export async function addAdminEmailToFirestore(email: string): Promise<void> {
  await addAuthorizedTrainerToFirestore("", email);
}

export async function removeAdminEmailFromFirestore(email: string): Promise<void> {
  await removeAuthorizedTrainerFromFirestore(email);
}

// ==========================================
// 6. STUDENT ONBOARDING & GOOGLE MAPPER
// ==========================================

function mapDocToStudentRecord(
  id: string,
  data: Record<string, unknown>
): StudentRecord {
  const emailId = String(data.emailId || "").trim().toLowerCase();
  const usn = String(data.usn || "").trim().toUpperCase();
  return {
    id,
    fullName: String(data.fullName || "").trim(),
    department: String(data.department || "").trim(),
    semester: String(data.semester || "").trim(),
    usn,
    emailId,
    googleUid: data.googleUid ? String(data.googleUid) : undefined,
    googleDisplayName: data.googleDisplayName ? String(data.googleDisplayName) : undefined,
    googlePhotoUrl: data.googlePhotoUrl ? String(data.googlePhotoUrl) : undefined,
    isMapped: Boolean(data.isMapped || emailId),
    mappedAt: parseFirestoreTimestamp(data.mappedAt) || (typeof data.mappedAtIso === "string" ? data.mappedAtIso : undefined),
    mappingSource: (data.mappingSource as StudentMappingSource) || undefined,
    createdAt:
      parseFirestoreTimestamp(data.createdAt) ||
      (typeof data.createdAtIso === "string" ? data.createdAtIso : new Date().toISOString()),
    updatedAt: parseFirestoreTimestamp(data.updatedAt),
  };
}

export function subscribeToStudents(
  onUpdate: (students: StudentRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  try {
    const q = query(
      collection(db, STUDENTS_COLLECTION),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) =>
          mapDocToStudentRecord(d.id, d.data() as Record<string, unknown>)
        );
        onUpdate(list);
      },
      (err) => {
        console.warn("Firestore students listener notice:", err.message);
        if (onError) onError(err);
      }
    );
    return unsubscribe;
  } catch (err) {
    console.warn("Could not attach Firestore students listener:", err);
    return () => {};
  }
}

export async function getStudentByEmailFromFirestore(
  email: string
): Promise<StudentRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  try {
    const q = query(
      collection(db, STUDENTS_COLLECTION),
      where("emailId", "==", normalized)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return mapDocToStudentRecord(first.id, first.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export interface StudentOnboardingInput {
  fullName: string;
  department: string;
  semester: string;
  usn: string;
  emailId: string;
}

export async function bulkImportStudentsToFirestore(
  inputs: StudentOnboardingInput[]
): Promise<{ importedCount: number; skippedCount: number }> {
  if (inputs.length === 0) return { importedCount: 0, skippedCount: 0 };

  // Re-verify live Firestore records to strictly enforce 1-student = 1-email and unique USN
  const [liveStudentsSnap, liveEmailIndexSnap] = await Promise.all([
    getDocs(collection(db, STUDENTS_COLLECTION)),
    getDocs(collection(db, STUDENT_EMAIL_INDEX_COLLECTION)),
  ]);

  const takenEmails = new Set<string>();
  const takenUsns = new Set<string>();

  for (const d of liveStudentsSnap.docs) {
    const data = d.data();
    const e = String(data.emailId || "").trim().toLowerCase();
    const u = String(data.usn || "").trim().toUpperCase();
    if (e) takenEmails.add(e);
    if (u) takenUsns.add(u);
  }
  for (const d of liveEmailIndexSnap.docs) {
    const e = String(d.data().email || "").trim().toLowerCase();
    if (e) takenEmails.add(e);
  }

  const readyToInsert: StudentOnboardingInput[] = [];
  let skippedCount = 0;

  for (const raw of inputs) {
    const fullName = raw.fullName.trim();
    const department = raw.department.trim();
    const semester = raw.semester.trim();
    const usn = raw.usn.trim().toUpperCase();
    const emailId = raw.emailId.trim().toLowerCase();

    if (!fullName || (!usn && !emailId)) {
      skippedCount++;
      continue;
    }
    if (emailId && takenEmails.has(emailId)) {
      skippedCount++;
      continue;
    }
    if (usn && takenUsns.has(usn)) {
      skippedCount++;
      continue;
    }

    if (emailId) takenEmails.add(emailId);
    if (usn) takenUsns.add(usn);
    readyToInsert.push({ fullName, department, semester, usn, emailId });
  }

  const nowIso = new Date().toISOString();
  // Chunk at 200 students (up to 400 Firestore ops per batch, well under the 500-op limit)
  const CHUNK_SIZE = 200;
  for (let i = 0; i < readyToInsert.length; i += CHUNK_SIZE) {
    const chunk = readyToInsert.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const item of chunk) {
      const studentRef = doc(collection(db, STUDENTS_COLLECTION));
      const hasEmail = Boolean(item.emailId);
      batch.set(
        studentRef,
        stripUndefined({
          fullName: item.fullName,
          department: item.department,
          semester: item.semester,
          usn: item.usn,
          emailId: item.emailId,
          isMapped: hasEmail,
          mappedAt: hasEmail ? serverTimestamp() : null,
          mappedAtIso: hasEmail ? nowIso : undefined,
          mappingSource: hasEmail ? "csv" : null,
          createdAt: serverTimestamp(),
          createdAtIso: nowIso,
          updatedAt: serverTimestamp(),
        })
      );

      if (hasEmail) {
        const indexRef = doc(
          db,
          STUDENT_EMAIL_INDEX_COLLECTION,
          toEmailIndexId(item.emailId)
        );
        batch.set(indexRef, {
          email: item.emailId,
          studentId: studentRef.id,
          fullName: item.fullName,
          usn: item.usn,
          mappedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  }

  return {
    importedCount: readyToInsert.length,
    skippedCount,
  };
}

export async function addSingleStudentToFirestore(
  input: StudentOnboardingInput
): Promise<string> {
  const fullName = input.fullName.trim();
  const department = input.department.trim();
  const semester = input.semester.trim();
  const usn = input.usn.trim().toUpperCase();
  const emailId = input.emailId.trim().toLowerCase();

  if (!fullName) {
    throw new Error("Full name is required.");
  }
  if (!usn && !emailId) {
    throw new Error("Please provide either a USN or an Email ID.");
  }

  if (usn) {
    const usnSnap = await getDocs(
      query(collection(db, STUDENTS_COLLECTION), where("usn", "==", usn))
    );
    if (!usnSnap.empty) {
      const owner = usnSnap.docs[0].data().fullName || "another student";
      throw new Error(`USN ${usn} is already registered to ${owner}.`);
    }
  }

  if (emailId) {
    const emailSnap = await getDocs(
      query(collection(db, STUDENTS_COLLECTION), where("emailId", "==", emailId))
    );
    if (!emailSnap.empty) {
      const owner = emailSnap.docs[0].data().fullName || "another student";
      throw new Error(
        `Email ${emailId} is already linked to ${owner}. One student per email only.`
      );
    }
  }

  const nowIso = new Date().toISOString();
  const studentRef = doc(collection(db, STUDENTS_COLLECTION));

  await runTransaction(db, async (tx) => {
    if (emailId) {
      const indexRef = doc(
        db,
        STUDENT_EMAIL_INDEX_COLLECTION,
        toEmailIndexId(emailId)
      );
      const indexSnap = await tx.get(indexRef);
      if (indexSnap.exists()) {
        const owner = indexSnap.data().fullName || "another student";
        throw new Error(
          `Email ${emailId} is already mapped to ${owner}. One student per email only.`
        );
      }
      tx.set(indexRef, {
        email: emailId,
        studentId: studentRef.id,
        fullName,
        usn,
        mappedAt: serverTimestamp(),
      });
    }

    tx.set(
      studentRef,
      stripUndefined({
        fullName,
        department,
        semester,
        usn,
        emailId,
        isMapped: Boolean(emailId),
        mappedAt: emailId ? serverTimestamp() : null,
        mappedAtIso: emailId ? nowIso : undefined,
        mappingSource: emailId ? "trainer" : null,
        createdAt: serverTimestamp(),
        createdAtIso: nowIso,
        updatedAt: serverTimestamp(),
      })
    );
  });

  return studentRef.id;
}

export async function mapStudentWithGoogleInFirestore(
  studentId: string,
  googleAccount: {
    email: string;
    uid: string;
    displayName?: string | null;
    photoURL?: string | null;
  }
): Promise<StudentRecord> {
  const normalizedEmail = googleAccount.email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error("The selected Google account does not have an email address.");
  }

  // Pre-transaction check in case a pre-seeded CSV student record had emailId without index doc
  const existingEmailSnap = await getDocs(
    query(collection(db, STUDENTS_COLLECTION), where("emailId", "==", normalizedEmail))
  );
  for (const existingDoc of existingEmailSnap.docs) {
    if (existingDoc.id !== studentId) {
      const ownerName = existingDoc.data().fullName || "another student";
      throw new Error(
        `This Google account (${normalizedEmail}) is already mapped to ${ownerName}. One Google email can only be linked to one student.`
      );
    }
  }

  const studentRef = doc(db, STUDENTS_COLLECTION, studentId);
  const indexRef = doc(
    db,
    STUDENT_EMAIL_INDEX_COLLECTION,
    toEmailIndexId(normalizedEmail)
  );
  const nowIso = new Date().toISOString();

  const updated = await runTransaction(db, async (tx) => {
    const [studentSnap, indexSnap] = await Promise.all([
      tx.get(studentRef),
      tx.get(indexRef),
    ]);

    if (!studentSnap.exists()) {
      throw new Error("Student record could not be found.");
    }

    const currentData = studentSnap.data();
    const existingStudentEmail = String(currentData.emailId || "").trim().toLowerCase();
    if (currentData.isMapped || existingStudentEmail) {
      throw new Error(
        `${currentData.fullName || "This student"} is already mapped and locked.`
      );
    }

    if (indexSnap.exists() && indexSnap.data().studentId !== studentId) {
      const ownerName = indexSnap.data().fullName || "another student";
      throw new Error(
        `This Google account (${normalizedEmail}) is already mapped to ${ownerName}. One Google email can only be linked to one student.`
      );
    }

    const patch: Record<string, unknown> = stripUndefined({
      emailId: normalizedEmail,
      googleUid: googleAccount.uid,
      googleDisplayName: googleAccount.displayName || undefined,
      googlePhotoUrl: googleAccount.photoURL || undefined,
      isMapped: true,
      mappedAt: serverTimestamp(),
      mappedAtIso: nowIso,
      mappingSource: "google-mapper",
      updatedAt: serverTimestamp(),
    });

    tx.update(studentRef, patch);
    tx.set(indexRef, {
      email: normalizedEmail,
      studentId,
      fullName: currentData.fullName || "",
      usn: currentData.usn || "",
      mappedAt: serverTimestamp(),
    });

    return mapDocToStudentRecord(studentId, {
      ...currentData,
      ...patch,
      mappedAt: nowIso,
    });
  });

  return updated;
}

export async function resetStudentMappingInFirestore(
  studentId: string
): Promise<void> {
  const studentRef = doc(db, STUDENTS_COLLECTION, studentId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(studentRef);
    if (!snap.exists()) return;
    const emailId = String(snap.data().emailId || "").trim().toLowerCase();
    if (emailId) {
      const indexRef = doc(
        db,
        STUDENT_EMAIL_INDEX_COLLECTION,
        toEmailIndexId(emailId)
      );
      tx.delete(indexRef);
    }
    tx.update(studentRef, {
      emailId: "",
      googleUid: "",
      googleDisplayName: "",
      googlePhotoUrl: "",
      isMapped: false,
      mappedAt: null,
      mappedAtIso: "",
      mappingSource: null,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function deleteStudentFromFirestore(
  studentId: string
): Promise<void> {
  const studentRef = doc(db, STUDENTS_COLLECTION, studentId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(studentRef);
    if (!snap.exists()) return;
    const emailId = String(snap.data().emailId || "").trim().toLowerCase();
    if (emailId) {
      const indexRef = doc(
        db,
        STUDENT_EMAIL_INDEX_COLLECTION,
        toEmailIndexId(emailId)
      );
      tx.delete(indexRef);
    }
    tx.delete(studentRef);
  });
}
