"use client";

import React, { useState } from "react";
import { QuestionSubmission, ConversationMessage } from "../data/knowledge";
import { addMessageToQuestionInFirestore } from "../lib/firestore";
import { addMessageToStoredQuestion } from "../lib/storage";
import { useAuth } from "../context/AuthContext";
import {
  CheckCircle,
  Clock,
  Send,
  Sparkles,
  ArrowRight,
  MessageCircle,
  X,
  User,
  PlusCircle,
  ShieldCheck,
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
  const [activeQuestion, setActiveQuestion] = useState<QuestionSubmission | null>(null);
  const [followUpText, setFollowUpText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const userEmail = user?.email?.toLowerCase().trim() || "";

  // Filter queries belonging to this logged in student
  const myQuestions = questions.filter((q) => {
    if (!userEmail) return false;
    return q.collegeEmail?.toLowerCase().trim() === userEmail;
  });

  const activeQuestions = myQuestions.filter((q) => q.status === "New" || q.status === "In review");
  const closedQuestions = myQuestions.filter((q) => q.status === "Answered");

  const displayedQuestions =
    filterTab === "active"
      ? activeQuestions
      : filterTab === "closed"
      ? closedQuestions
      : myQuestions;

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion || !followUpText.trim()) return;

    setIsSending(true);
    const newMsg: ConversationMessage = {
      id: "msg_" + Date.now().toString(36),
      sender: "student",
      senderName: user?.displayName || activeQuestion.studentName || "Student",
      text: followUpText.trim(),
      sentAt: new Date().toISOString(),
    };

    // Transition back to 'In review' so the trainer sees the new follow-up
    const nextStatus = "In review";

    try {
      await addMessageToQuestionInFirestore(activeQuestion.id, newMsg, nextStatus);
    } catch (err) {
      console.warn("Firestore message save warning:", err);
    }

    const updatedList = addMessageToStoredQuestion(activeQuestion.id, newMsg, nextStatus);
    onQuestionsChange(updatedList);

    // Update active question state
    const currentActive = updatedList.find((q) => q.id === activeQuestion.id);
    if (currentActive) {
      setActiveQuestion(currentActive);
    }

    setFollowUpText("");
    setIsSending(false);
    showToast("Follow-up sent to your trainer!");
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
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
                onClick={() => setActiveQuestion(q)}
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

      {/* Interactive Communication & Thread Drawer */}
      {activeQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-brand-line relative max-h-[92vh] flex flex-col">
            {/* Close Button */}
            <button
              onClick={() => setActiveQuestion(null)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="pb-4 border-b border-brand-line pr-8">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-brand-secondary text-brand-primary">
                  {activeQuestion.topic}
                </span>
                <span className="text-xs text-brand-muted">
                  {activeQuestion.status === "Answered" ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Solved
                    </span>
                  ) : (
                    <span className="text-amber-700 font-bold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Active / In Review
                    </span>
                  )}
                </span>
              </div>
              <h3 className="text-lg font-black text-brand-ink leading-tight">
                Question & Trainer Conversation
              </h3>
            </div>

            {/* Messages Thread (Scrollable) */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {/* Original Question Bubble */}
              <div className="p-4 rounded-2xl bg-brand-surfaceSoft border border-brand-line space-y-2">
                <div className="flex items-center justify-between text-xs text-brand-muted">
                  <div className="flex items-center gap-1.5 font-bold text-brand-ink">
                    <User className="w-3.5 h-3.5 text-brand-primary" />
                    <span>You ({activeQuestion.studentName})</span>
                  </div>
                  <span>
                    {new Date(activeQuestion.submittedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-brand-ink leading-relaxed">
                  {activeQuestion.question}
                </p>
              </div>

              {/* Trainer Initial Answer */}
              {activeQuestion.trainerAnswer && (
                <div className="p-5 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-emerald-950 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-black text-emerald-900">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>Soft Skills Trainer Guidance</span>
                    </div>
                    {activeQuestion.answeredAt && (
                      <span className="text-emerald-800/80 text-[11px]">
                        {new Date(activeQuestion.answeredAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-line text-emerald-950">
                    {activeQuestion.trainerAnswer}
                  </div>
                </div>
              )}

              {/* Follow-up Messages Thread */}
              {activeQuestion.messages &&
                activeQuestion.messages.map((msg) => {
                  const isStudent = msg.sender === "student";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isStudent ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`p-4 rounded-2xl max-w-[85%] text-xs sm:text-sm space-y-1 ${
                          isStudent
                            ? "bg-brand-primary text-white rounded-br-sm"
                            : "bg-white border border-brand-line text-brand-ink rounded-bl-sm shadow-sm"
                        }`}
                      >
                        <div
                          className={`text-[10px] font-bold ${
                            isStudent ? "text-white/70" : "text-brand-muted"
                          }`}
                        >
                          {msg.senderName} ·{" "}
                          {new Date(msg.sentAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Follow-up Input Bar */}
            <form onSubmit={handleSendFollowUp} className="pt-3 border-t border-brand-line space-y-2">
              <label className="text-[11px] font-bold text-brand-muted uppercase tracking-wider block">
                Ask a follow-up or continue this conversation
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={followUpText}
                  onChange={(e) => setFollowUpText(e.target.value)}
                  placeholder="Type your follow-up doubt or question to your trainer..."
                  className="flex-1 px-4 py-2.5 rounded-xl border border-brand-line text-xs sm:text-sm focus:border-brand-primary outline-none"
                />
                <button
                  type="submit"
                  disabled={isSending || !followUpText.trim()}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 hover:bg-brand-primary/90 transition-all disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5 text-brand-accent" />
                  <span>{isSending ? "Sending..." : "Send"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

