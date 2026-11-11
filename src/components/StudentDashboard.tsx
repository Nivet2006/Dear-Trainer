"use client";

import React, { useState, useMemo } from "react";
import {
  QuestionSubmission,
  QuestionStatus,
  StudentFeedback,
  ConversationMessage,
} from "../data/knowledge";
import {
  addMessageToQuestionInFirestore,
  updateQuestionInFirestore,
} from "../lib/firestore";
import {
  addMessageToStoredQuestion,
  updateQuestionStatusAndAnswer,
} from "../lib/storage";
import { useAuth } from "../context/AuthContext";
import { ConversationChatView } from "./ConversationChatView";
import {
  CheckCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  MessageCircle,
  PlusCircle,
  ChevronRight,
  Star,
  Archive,
} from "lucide-react";

interface StudentDashboardProps {
  questions: QuestionSubmission[];
  onQuestionsChange: (updated: QuestionSubmission[]) => void;
  onNavigateToAsk: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  questions,
  onQuestionsChange,
  onNavigateToAsk,
}) => {
  const { user } = useAuth();
  const [filterTab, setFilterTab] = useState<"all" | "active" | "closed">("all");
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const userEmail = user?.email?.toLowerCase().trim() || "";

  // Filter queries belonging to this logged in student
  const myQuestions = useMemo(
    () =>
      questions.filter((q) => {
        if (!userEmail) return false;
        return q.collegeEmail?.toLowerCase().trim() === userEmail;
      }),
    [questions, userEmail]
  );

  const activeQuestion = useMemo(
    () => myQuestions.find((q) => q.id === activeQuestionId) || null,
    [myQuestions, activeQuestionId]
  );

  const activeQuestions = myQuestions.filter(
    (q) =>
      q.status === "New" ||
      q.status === "In review" ||
      q.status === "Awaiting Confirmation"
  );
  const closedQuestions = myQuestions.filter(
    (q) => q.status === "Closed" || q.status === "Answered"
  );

  const displayedQuestions =
    filterTab === "active"
      ? activeQuestions
      : filterTab === "closed"
      ? closedQuestions
      : myQuestions;

  const applyStudentPatch = async (
    target: QuestionSubmission,
    patch: Partial<QuestionSubmission>,
    successToast: string
  ) => {
    const nowIso = new Date().toISOString();
    const enrichedPatch: Partial<QuestionSubmission> = {
      ...patch,
      ...(patch.status === "Closed" ? { closedAt: nowIso } : {}),
    };

    updateQuestionStatusAndAnswer(target.id, enrichedPatch, target);
    onQuestionsChange(
      questions.map((q) => (q.id === target.id ? { ...q, ...enrichedPatch } : q))
    );
    showToast(successToast);

    try {
      await updateQuestionInFirestore(target.id, patch);
    } catch (err) {
      console.warn("Firestore update warning (local backup preserved):", err);
    }
  };

  const handleSendFollowUp = async (text: string) => {
    if (!activeQuestion) return;

    const newMsg: ConversationMessage = {
      id: "msg_" + Date.now().toString(36),
      sender: "student",
      senderName: user?.displayName || activeQuestion.studentName || "Student",
      text,
      sentAt: new Date().toISOString(),
    };

    // Transition back to 'In review' so the trainer sees the new follow-up
    const nextStatus: QuestionStatus = "In review";

    addMessageToStoredQuestion(
      activeQuestion.id,
      newMsg,
      nextStatus,
      activeQuestion
    );

    onQuestionsChange(
      questions.map((q) =>
        q.id === activeQuestion.id
          ? {
              ...q,
              status: nextStatus,
              messages: [...(q.messages || []), newMsg],
            }
          : q
      )
    );
    showToast("Message sent to your trainer!");

    try {
      await addMessageToQuestionInFirestore(activeQuestion.id, newMsg, nextStatus);
    } catch (err) {
      console.warn("Firestore message save warning:", err);
    }
  };

  const handleReopenQuery = async () => {
    if (!activeQuestion) return;
    await applyStudentPatch(
      activeQuestion,
      { status: "In review" },
      "Query reopened! You can now continue chatting with your trainer."
    );
  };

  const handleSubmitFeedbackAndClose = async (
    rating: number,
    comment: string
  ) => {
    if (!activeQuestion) return;
    const feedback: StudentFeedback = {
      rating,
      comment,
      submittedAt: new Date().toISOString(),
    };

    await applyStudentPatch(
      activeQuestion,
      { studentFeedback: feedback, status: "Closed" },
      "Thank you for your review! Query closed and saved to history."
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[110] px-4 sm:px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
          <Sparkles className="w-4 h-4 text-brand-accent flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Banner / Welcome */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-brand-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-secondary text-brand-primary flex-shrink-0">
              Student Space
            </span>
            <span className="text-xs text-brand-muted hidden sm:inline">·</span>
            <span className="text-xs text-brand-muted font-medium truncate max-w-full">{user?.email}</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-black text-brand-ink tracking-tight">
            Welcome back, {user?.displayName?.split(" ")[0] || "Student"}!
          </h2>
          <p className="text-brand-muted text-xs sm:text-sm mt-1">
            Track your submitted soft-skills doubts, read trainer guidance, and send follow-ups.
          </p>
        </div>

        <button
          onClick={onNavigateToAsk}
          className="w-full sm:w-auto px-5 py-3 rounded-xl bg-brand-primary text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-all shadow-sm flex-shrink-0"
        >
          <PlusCircle className="w-4 h-4 text-brand-accent" />
          <span>Ask a New Doubt</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div
          onClick={() => setFilterTab("all")}
          className={`col-span-2 sm:col-span-1 p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer ${
            filterTab === "all"
              ? "bg-white border-brand-primary shadow-sm ring-2 ring-brand-primary/10"
              : "bg-white/80 border-brand-line hover:border-brand-primary/50"
          }`}
        >
          <div className="text-xs font-bold text-brand-muted uppercase tracking-wider mb-1">
            Total Asked
          </div>
          <div className="text-2xl sm:text-3xl font-black text-brand-ink">
            {myQuestions.length}
          </div>
        </div>

        <div
          onClick={() => setFilterTab("active")}
          className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer ${
            filterTab === "active"
              ? "bg-amber-50/70 border-amber-400 shadow-sm ring-2 ring-amber-400/20"
              : "bg-white/80 border-brand-line hover:border-amber-300"
          }`}
        >
          <div className="text-[11px] sm:text-xs font-bold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
            <span className="truncate">Active / Live</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-700">
            {activeQuestions.length}
          </div>
        </div>

        <div
          onClick={() => setFilterTab("closed")}
          className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer ${
            filterTab === "closed"
              ? "bg-emerald-50/70 border-emerald-400 shadow-sm ring-2 ring-emerald-400/20"
              : "bg-white/80 border-brand-line hover:border-emerald-300"
          }`}
        >
          <div className="text-[11px] sm:text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Archive className="w-3 h-3 text-emerald-600 flex-shrink-0" />
            <span className="truncate">History (Closed)</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {closedQuestions.length}
          </div>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-brand-line pb-3">
        <button
          onClick={() => setFilterTab("all")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filterTab === "all"
              ? "bg-brand-primary text-white"
              : "bg-white text-brand-muted hover:text-brand-ink border border-brand-line"
          }`}
        >
          All Questions ({myQuestions.length})
        </button>

        <button
          onClick={() => setFilterTab("active")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filterTab === "active"
              ? "bg-brand-primary text-white"
              : "bg-white text-brand-muted hover:text-brand-ink border border-brand-line"
          }`}
        >
          Active / Live ({activeQuestions.length})
        </button>

        <button
          onClick={() => setFilterTab("closed")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filterTab === "closed"
              ? "bg-brand-primary text-white"
              : "bg-white text-brand-muted hover:text-brand-ink border border-brand-line"
          }`}
        >
          History (Closed) ({closedQuestions.length})
        </button>
      </div>

      {/* Questions Feed */}
      <div className="space-y-3">
        {displayedQuestions.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-brand-line space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-secondary text-brand-primary flex items-center justify-center mx-auto text-2xl">
              💬
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="font-extrabold text-brand-ink text-lg">
                {filterTab === "all"
                  ? "No questions asked yet"
                  : filterTab === "active"
                  ? "No active questions right now"
                  : "No closed queries in history yet"}
              </h3>
              <p className="text-brand-muted text-xs sm:text-sm leading-relaxed">
                {filterTab === "all"
                  ? "Have a doubt about communication, presentation anxiety, viva, or placement interviews? Ask your trainer to get targeted guidance."
                  : filterTab === "closed"
                  ? "Once you review and close a resolved conversation, it will appear here in your history."
                  : "Your active queries will appear here as soon as they are processed."}
              </p>
            </div>
            <button
              onClick={onNavigateToAsk}
              className="px-5 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>Ask Your First Doubt</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          displayedQuestions.map((q) => {
            const isAnswered = q.status === "Answered";
            const isClosed = q.status === "Closed";
            const isAwaiting = q.status === "Awaiting Confirmation";
            const isInReview = q.status === "In review";
            const messageCount = (q.messages?.length || 0) + (q.trainerAnswer ? 1 : 0);

            return (
              <div
                key={q.id}
                onClick={() => setActiveQuestionId(q.id)}
                className={`bg-white p-4 sm:p-6 rounded-2xl border transition-all cursor-pointer space-y-3 group hover:shadow-md ${
                  isAwaiting
                    ? "border-indigo-300 ring-2 ring-indigo-100 hover:border-indigo-500"
                    : "border-brand-line hover:border-brand-primary"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-brand-secondary text-brand-primary">
                      {q.topic}
                    </span>
                    <span className="text-xs text-brand-muted">·</span>
                    <span className="text-xs text-brand-muted">
                      {new Date(q.submittedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {q.studentFeedback && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-900 border border-amber-200">
                        <Star className="w-3 h-3 fill-brand-accent text-brand-accent" />
                        <span>{q.studentFeedback.rating}/5</span>
                      </span>
                    )}
                    {q.status === "New" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                        <span>Submitted · Awaiting Review</span>
                      </span>
                    )}
                    {isInReview && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-100 text-blue-800">
                        <Clock className="w-3.5 h-3.5" />
                        <span>In Review by Trainer</span>
                      </span>
                    )}
                    {isAwaiting && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-indigo-100 text-indigo-800">
                        <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                        <span>Action Needed · Confirm or Reopen</span>
                      </span>
                    )}
                    {isClosed && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-700">
                        <Archive className="w-3.5 h-3.5" />
                        <span>Closed · History</span>
                      </span>
                    )}
                    {isAnswered && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Guidance Ready & Solved</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Question */}
                <h4 className="font-bold text-sm sm:text-base text-brand-ink group-hover:text-brand-primary transition-colors leading-snug">
                  &ldquo;{q.question}&rdquo;
                </h4>

                {/* Action prompt banner if trainer marked resolved */}
                {isAwaiting && (
                  <div className="p-3 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 text-xs font-medium flex items-center justify-between gap-2">
                    <span>
                      Your trainer marked this query as resolved. Open chat to confirm or reopen if you have another question.
                    </span>
                  </div>
                )}

                {/* Trainer Answer Snippet if answered */}
                {q.trainerAnswer && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-100 text-emerald-950 text-xs leading-relaxed space-y-1">
                    <div className="font-extrabold flex items-center gap-1.5 text-emerald-900">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Trainer&apos;s Solution:</span>
                    </div>
                    <p className="line-clamp-2 text-emerald-900/90">{q.trainerAnswer}</p>
                  </div>
                )}

                {/* Card Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-brand-muted pt-2 border-t border-brand-line/60">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-3.5 h-3.5 text-brand-primary" />
                    <span>
                      {messageCount > 0
                        ? `${messageCount} message${messageCount > 1 ? "s" : ""} in conversation`
                        : "No replies yet"}
                    </span>
                  </div>

                  <span className="font-bold text-brand-primary flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>
                      {isClosed
                        ? "View History"
                        : isAwaiting
                        ? "Reopen or Give Review"
                        : isAnswered
                        ? "View Solution & Follow Up"
                        : "Open Conversation"}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Full-Screen Responsive Messaging / Chat View */}
      {activeQuestion && (
        <ConversationChatView
          viewerRole="student"
          activeQuestion={activeQuestion}
          onClose={() => setActiveQuestionId(null)}
          onSendMessage={handleSendFollowUp}
          onReopenQuery={handleReopenQuery}
          onSubmitFeedbackAndClose={handleSubmitFeedbackAndClose}
        />
      )}
    </div>
  );
};

