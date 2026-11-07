import { QuestionSubmission, ConversationMessage } from "../data/knowledge";

const STORAGE_KEY = "dear_trainer_questions_v1";

export function getStoredQuestions(): QuestionSubmission[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    return JSON.parse(raw) as QuestionSubmission[];
  } catch (err) {
    console.error("Failed to load questions from storage", err);
    return [];
  }
}

export function saveQuestionSubmission(data: Omit<QuestionSubmission, "id" | "status" | "submittedAt">): QuestionSubmission {
  const newSubmission: QuestionSubmission = {
    ...data,
    id: "q_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    status: "New",
    submittedAt: new Date().toISOString(),
    messages: [],
  };

  const current = getStoredQuestions();
  const updated = [newSubmission, ...current];
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return newSubmission;
}

export function updateQuestionStatusAndAnswer(
  id: string,
  updates: Partial<QuestionSubmission>
): QuestionSubmission[] {
  const current = getStoredQuestions();
  const updated = current.map((q) => {
    if (q.id === id) {
      return {
        ...q,
        ...updates,
        answeredAt: updates.trainerAnswer ? new Date().toISOString() : q.answeredAt,
      };
    }
    return q;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function addMessageToStoredQuestion(
  id: string,
  message: ConversationMessage,
  newStatus?: "New" | "In review" | "Answered"
): QuestionSubmission[] {
  const current = getStoredQuestions();
  const updated = current.map((q) => {
    if (q.id === id) {
      const existingMessages = q.messages || [];
      return {
        ...q,
        status: newStatus || q.status,
        messages: [...existingMessages, message],
      };
    }
    return q;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function clearStoredCache(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function exportQuestionsJSON(): string {
  const current = getStoredQuestions();
  return JSON.stringify(current, null, 2);
}
