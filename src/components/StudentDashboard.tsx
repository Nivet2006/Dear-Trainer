"use client";

import React, { useState, useMemo } from "react";
import { QuestionSubmission, ConversationMessage } from "../data/knowledge";
import { addMessageToQuestionInFirestore } from "../lib/firestore";
import { addMessageToStoredQuestion } from "../lib/storage";
import { useAuth } from "../context/AuthContext";
import { ConversationChatView } from "./ConversationChatView";
import {
  CheckCircle,
  Clock,
  Sparkles,
  ArrowRight,
  MessageCircle,
  PlusCircle,
  ChevronRight,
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

  const activeQuestions = myQuestions.filter((q) => q.status === "New" || q.status === "In review");
  const closedQuestions = myQuestions.filter((q) => q.status === "Answered");

  const displayedQuestions =
    filterTab === "active"
      ? activeQuestions
      : filterTab === "closed"
      ? closedQuestions
      : myQuestions;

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
    const nextStatus = "In review";

    try {
      await addMessageToQuestionInFirestore(activeQuestion.id, newMsg, nextStatus);
    } catch (err) {
      console.warn("Firestore message save warning:", err);
    }

    addMessageToStoredQuestion(activeQuestion.id, newMsg, nextStatus);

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
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[60] px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
          <Sparkles className="w-4 h-4 text-brand-accent" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Banner / Welcome */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-brand-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-secondary text-brand-primary">
              Student Space
            </span>
            <span className="text-xs text-brand-muted">·</span>
            <span className="text-xs text-brand-muted font-medium">{user?.email}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            Welcome back, {user?.displayName?.split(" ")[0] || "Student"}!
          </h2>
          <p className="text-brand-muted text-xs sm:text-sm mt-1">
            Track your submitted soft-skills doubts, read trainer guidance, and send follow-ups.
          </p>
        </div>

        <button
          onClick={onNavigateToAsk}
          className="px-5 py-3 rounded-xl bg-brand-primary text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-all shadow-sm"
        >
          <PlusCircle className="w-4 h-4 text-brand-accent" />
          <span>Ask a New Doubt</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div
          onClick={() => setFilterTab("all")}
          className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer ${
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
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Active / In Review</span>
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
          <div className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <CheckCircle className="w-3 h-3 text-emerald-600" />
            <span>Solved & Answered</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {closedQuestions.length}
          </div>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="flex items-center gap-2 border-b border-brand-line pb-3">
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
          Completed & Solved ({closedQuestions.length})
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
                  : "No completed questions yet"}
              </h3>
              <p className="text-brand-muted text-xs sm:text-sm leading-relaxed">
                {filterTab === "all"
                  ? "Have a doubt about communication, presentation anxiety, viva, or placement interviews? Ask your trainer to get targeted guidance."
                  : "Your queries will appear here as soon as they are processed."}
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
            const isInReview = q.status === "In review";
            const messageCount = (q.messages?.length || 0) + (q.trainerAnswer ? 1 : 0);

            return (
              <div
                key={q.id}
                onClick={() => setActiveQuestionId(q.id)}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-line hover:border-brand-primary hover:shadow-md transition-all cursor-pointer space-y-3 group"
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
                  <div>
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
                <div className="flex items-center justify-between text-xs text-brand-muted pt-2 border-t border-brand-line/60">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-3.5 h-3.5 text-brand-primary" />
                    <span>
                      {messageCount > 0
                        ? `${messageCount} message${messageCount > 1 ? "s" : ""} in conversation`
                        : "No replies yet"}
                    </span>
                  </div>

                  <span className="font-bold text-brand-primary flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>{isAnswered ? "View Solution & Follow Up" : "Open Conversation"}</span>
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
          threads={displayedQuestions.length > 0 ? displayedQuestions : myQuestions}
          onSelectThread={(id) => setActiveQuestionId(id)}
          onClose={() => setActiveQuestionId(null)}
          onSendMessage={handleSendFollowUp}
        />
      )}
    </div>
  );
};

