import { QuestionSubmission, QuestionStatus, ConversationMessage } from "../data/knowledge";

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

export function syncQuestionsCache(items: QuestionSubmission[]): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}

export function updateQuestionStatusAndAnswer(
  id: string,
  updates: Partial<QuestionSubmission>,
  fallbackItem?: QuestionSubmission
): QuestionSubmission[] {
  const current = getStoredQuestions();
  const nowIso = new Date().toISOString();
  let found = false;

  const updated = current.map((q) => {
    if (q.id === id) {
      found = true;
      return {
        ...q,
        ...updates,
        answeredAt: updates.trainerAnswer ? nowIso : q.answeredAt,
        resolutionRequestedAt:
          updates.status === "Awaiting Confirmation" ? nowIso : q.resolutionRequestedAt,
        closedAt: updates.status === "Closed" ? nowIso : q.closedAt,
      };
    }
    return q;
  });

  if (!found && fallbackItem) {
    updated.unshift({
      ...fallbackItem,
      ...updates,
      answeredAt: updates.trainerAnswer ? nowIso : fallbackItem.answeredAt,
      resolutionRequestedAt:
        updates.status === "Awaiting Confirmation"
          ? nowIso
          : fallbackItem.resolutionRequestedAt,
      closedAt: updates.status === "Closed" ? nowIso : fallbackItem.closedAt,
    });
  }

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function addMessageToStoredQuestion(
  id: string,
  message: ConversationMessage,
  newStatus?: QuestionStatus,
  fallbackItem?: QuestionSubmission
): QuestionSubmission[] {
  const current = getStoredQuestions();
  let found = false;

  const updated = current.map((q) => {
    if (q.id === id) {
      found = true;
      const existingMessages = q.messages || [];
      return {
        ...q,
        status: newStatus || q.status,
        messages: [...existingMessages, message],
      };
    }
    return q;
  });

  if (!found && fallbackItem) {
    updated.unshift({
      ...fallbackItem,
      status: newStatus || fallbackItem.status,
      messages: [...(fallbackItem.messages || []), message],
    });
  }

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
