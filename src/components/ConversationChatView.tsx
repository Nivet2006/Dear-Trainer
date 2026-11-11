"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { QuestionSubmission, QuestionStatus } from "../data/knowledge";
import {
  ArrowLeft,
  X,
  Send,
  CheckCheck,
  CheckCircle2,
  Clock,
  CheckCircle,
  Info,
  GraduationCap,
  Mail,
  Edit3,
  ShieldCheck,
  Calendar,
  RotateCcw,
  Star,
  Archive,
} from "lucide-react";

interface TimelineBubble {
  id: string;
  sender: "student" | "trainer";
  senderName: string;
  text: string;
  sentAt: string;
  kind: "initial-question" | "initial-answer" | "message";
}

export interface ConversationChatViewProps {
  viewerRole: "trainer" | "student";
  activeQuestion: QuestionSubmission;
  onClose: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onStatusChange?: (status: QuestionStatus) => Promise<void>;
  onEditInitialAnswer?: (newText: string) => Promise<void>;
  onMarkResolved?: () => Promise<void>;
  onReopenQuery?: () => Promise<void>;
  onSubmitFeedbackAndClose?: (rating: number, comment: string) => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatChatTime(iso?: string): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatChatDate(iso?: string): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildTimeline(q: QuestionSubmission): TimelineBubble[] {
  const initialQuestion: TimelineBubble = {
    id: `${q.id}_initial_q`,
    sender: "student",
    senderName: q.studentName || "Student",
    text: q.question,
    sentAt: q.submittedAt,
    kind: "initial-question",
  };

  const subsequent: TimelineBubble[] = [];

  if (q.trainerAnswer) {
    subsequent.push({
      id: `${q.id}_initial_a`,
      sender: "trainer",
      senderName: "Soft Skills Trainer",
      text: q.trainerAnswer,
      sentAt: q.answeredAt || q.submittedAt,
      kind: "initial-answer",
    });
  }

  if (q.messages && q.messages.length > 0) {
    for (const msg of q.messages) {
      subsequent.push({
        id: msg.id,
        sender: msg.sender,
        senderName:
          msg.senderName ||
          (msg.sender === "trainer" ? "Soft Skills Trainer" : q.studentName),
        text: msg.text,
        sentAt: msg.sentAt,
        kind: "message",
      });
    }
  }

  subsequent.sort((a, b) => {
    const tA = Date.parse(a.sentAt) || 0;
    const tB = Date.parse(b.sentAt) || 0;
    return tA - tB;
  });

  return [initialQuestion, ...subsequent];
}

function getStatusPillStyles(status: QuestionStatus): string {
  switch (status) {
    case "New":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "In review":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "Awaiting Confirmation":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "Closed":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "Answered":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    default:
      return "bg-amber-100 text-amber-800 border-amber-200";
  }
}

const RATING_LABELS: Record<number, string> = {
  1: "Needs improvement",
  2: "Fair",
  3: "Helpful",
  4: "Very helpful",
  5: "Excellent guidance!",
};

export const ConversationChatView: React.FC<ConversationChatViewProps> = ({
  viewerRole,
  activeQuestion,
  onClose,
  onSendMessage,
  onStatusChange,
  onEditInitialAnswer,
  onMarkResolved,
  onReopenQuery,
  onSubmitFeedbackAndClose,
}) => {
  const [draftText, setDraftText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showInfoStrip, setShowInfoStrip] = useState(false);

  // Resolution / Feedback state
  const [isMarkingResolved, setIsMarkingResolved] = useState(false);
  const [isReopening, setIsReopening] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Inline edit state for trainer's initial answer bubble
  const [isEditingAnswer, setIsEditingAnswer] = useState(false);
  const [editedAnswerText, setEditedAnswerText] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const timeline = useMemo(() => buildTimeline(activeQuestion), [activeQuestion]);

  // Lock body scroll while full-screen chat is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Escape key exits full-screen chat
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Reset composer & feedback UI state cleanly when switching conversations or status
  useEffect(() => {
    setDraftText("");
    setIsEditingAnswer(false);
    setShowFeedbackForm(false);
    setFeedbackRating(0);
    setFeedbackComment("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [activeQuestion.id, activeQuestion.status]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeQuestion.id, timeline.length, activeQuestion.status, showFeedbackForm]);

  const adjustTextareaHeight = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    try {
      await onSendMessage(trimmed);
      setDraftText("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDownTextarea = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    // On desktop viewports, Enter sends and Shift+Enter inserts a newline.
    // On touch/mobile devices, Enter inserts a newline cleanly while tapping Send dispatches.
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      typeof window !== "undefined" &&
      window.innerWidth >= 768
    ) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSaveEditedAnswer = async () => {
    if (!onEditInitialAnswer || !editedAnswerText.trim() || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await onEditInitialAnswer(editedAnswerText.trim());
      setIsEditingAnswer(false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleMarkResolvedClick = async () => {
    if (!onMarkResolved || isMarkingResolved) return;
    setIsMarkingResolved(true);
    try {
      await onMarkResolved();
    } finally {
      setIsMarkingResolved(false);
    }
  };

  const handleReopenClick = async () => {
    if (!onReopenQuery || isReopening) return;
    setIsReopening(true);
    try {
      await onReopenQuery();
    } finally {
      setIsReopening(false);
    }
  };

  const handleFeedbackFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitFeedbackAndClose || feedbackRating < 1 || isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);
    try {
      await onSubmitFeedbackAndClose(feedbackRating, feedbackComment.trim());
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const isTrainerViewer = viewerRole === "trainer";
  const peerName = isTrainerViewer
    ? activeQuestion.studentName
    : "Soft Skills Trainer";
  const peerInitials = isTrainerViewer
    ? getInitials(activeQuestion.studentName)
    : "DT";

  const chatContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${peerName}`}
      className="fixed inset-0 z-[100] !m-0 bg-[#EEF3F7] flex flex-col h-[100dvh] w-screen overflow-hidden animate-fadeIn"
    >
      {/* Sticky Top Chat Header */}
      <header className="w-full bg-white border-b border-brand-line px-3 sm:px-6 py-2.5 sm:py-3 flex-shrink-0 shadow-sm">
        <div className="max-w-5xl mx-auto w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Back to Dashboard Button (Visible across Mobile, Tablet, and Desktop) */}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 -ml-1 rounded-xl hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex-shrink-0 transition-colors"
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="w-4 h-4 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            {/* Avatar */}
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-brand-primary text-white font-black text-[11px] sm:text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
              {peerInitials}
            </div>

            {/* Identity & Topic Meta */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-brand-ink text-sm sm:text-base truncate">
                  {peerName}
                </h3>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-secondary text-brand-primary flex-shrink-0">
                  {activeQuestion.topic}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-brand-muted truncate">
                {isTrainerViewer ? (
                  <>
                    <span className="truncate">{activeQuestion.department}</span>
                    <span>·</span>
                    <span className="flex-shrink-0">
                      {activeQuestion.semester} Sem
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-brand-primary font-bold truncate">
                      {activeQuestion.topic}
                    </span>
                    <span>·</span>
                    <span className="flex-shrink-0">GCEM Support</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {isTrainerViewer && onStatusChange ? (
              <select
                value={activeQuestion.status || "New"}
                onChange={(e) => {
                  const nextStatus = e.target.value as QuestionStatus;
                  void onStatusChange(nextStatus);
                }}
                aria-label="Conversation status"
                className={`px-2 sm:px-2.5 py-1.5 rounded-full border text-[11px] font-black outline-none cursor-pointer transition-colors max-w-[120px] sm:max-w-[180px] md:max-w-none relative z-10 ${getStatusPillStyles(
                  activeQuestion.status
                )}`}
              >
                <option value="New" className="bg-white text-brand-ink">New</option>
                <option value="In review" className="bg-white text-brand-ink">In review</option>
                <option value="Awaiting Confirmation" className="bg-white text-brand-ink">Awaiting Confirmation</option>
                <option value="Closed" className="bg-white text-brand-ink">Closed</option>
                {activeQuestion.status === "Answered" && (
                  <option value="Answered" className="bg-white text-brand-ink">Answered</option>
                )}
              </select>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-black ${getStatusPillStyles(
                  activeQuestion.status
                )}`}
              >
                {activeQuestion.status === "Closed" ? (
                  <Archive className="w-3 h-3" />
                ) : activeQuestion.status === "Answered" ? (
                  <CheckCircle className="w-3 h-3" />
                ) : activeQuestion.status === "Awaiting Confirmation" ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <Clock className="w-3 h-3" />
                )}
                <span className="truncate max-w-[125px] sm:max-w-none">
                  {activeQuestion.status === "Awaiting Confirmation"
                    ? "Confirm Resolution"
                    : activeQuestion.status}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowInfoStrip((prev) => !prev)}
              className={`p-2 rounded-xl border transition-colors ${showInfoStrip
                  ? "bg-brand-secondary border-brand-primary/30 text-brand-primary"
                  : "border-brand-line text-brand-muted hover:text-brand-ink hover:bg-brand-surfaceSoft"
                }`}
              title="Toggle conversation details"
              aria-label="Conversation details"
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-2 rounded-xl border border-brand-line text-brand-muted hover:text-brand-ink hover:bg-brand-surfaceSoft transition-colors"
              title="Close chat (Esc)"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Context Details Strip */}
      {showInfoStrip && (
        <div className="w-full bg-white/95 border-b border-brand-line px-4 sm:px-6 py-3 animate-fadeIn flex-shrink-0">
          <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-brand-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-brand-ink">
              <GraduationCap className="w-3.5 h-3.5 text-brand-primary" />
              <span>
                {activeQuestion.department} ({activeQuestion.semester} Sem)
              </span>
            </span>
            {activeQuestion.collegeEmail && (
              <a
                href={`mailto:${activeQuestion.collegeEmail}`}
                className="inline-flex items-center gap-1.5 text-brand-primary hover:underline font-medium"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{activeQuestion.collegeEmail}</span>
              </a>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-muted" />
              <span>Asked on {formatChatDate(activeQuestion.submittedAt)}</span>
            </span>
          </div>
        </div>
      )}

      {/* Scrollable Messaging Feed */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
        <div className="max-w-4xl mx-auto w-full space-y-3.5">
          {/* Date & Topic Pill */}
          <div className="flex justify-center pb-1">
            <span className="px-3.5 py-1 rounded-full bg-white/90 border border-brand-line/80 text-[11px] font-bold text-brand-muted shadow-sm text-center">
              {activeQuestion.topic} · Started{" "}
              {formatChatDate(activeQuestion.submittedAt)}
            </span>
          </div>

          {/* Chat Bubbles */}
          {timeline.map((msg) => {
            const isMine = msg.sender === viewerRole;
            const isSolutionCard = msg.kind === "initial-answer";
            const isCurrentlyEditingThis =
              isSolutionCard && isTrainerViewer && isEditingAnswer;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"
                  }`}
              >
                {/* Peer Avatar on Left */}
                {!isMine && (
                  <div className="hidden sm:flex w-7 h-7 rounded-full bg-white border border-brand-line text-brand-primary text-[10px] font-black items-center justify-center flex-shrink-0 mb-1 shadow-sm">
                    {msg.sender === "trainer"
                      ? "DT"
                      : getInitials(msg.senderName)}
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 max-w-[88%] sm:max-w-[76%] lg:max-w-[66%] shadow-sm space-y-1.5 ${isMine
                      ? "bg-brand-primary text-white rounded-br-sm"
                      : isSolutionCard
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-bl-sm"
                        : "bg-white border border-brand-line text-brand-ink rounded-bl-sm"
                    }`}
                >
                  {/* Bubble Header */}
                  <div
                    className={`flex items-center justify-between gap-3 text-[10px] font-bold ${isMine
                        ? "text-white/75"
                        : isSolutionCard
                          ? "text-emerald-800"
                          : "text-brand-muted"
                      }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {msg.sender === "trainer" && (
                        <ShieldCheck className="w-3 h-3 text-brand-accent" />
                      )}
                      <span>
                        {isMine ? "You" : msg.senderName}
                        {isSolutionCard ? " · Trainer Guidance" : ""}
                      </span>
                    </span>

                    <div className="flex items-center gap-2">
                      {isSolutionCard && isTrainerViewer && !isEditingAnswer && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditedAnswerText(msg.text);
                            setIsEditingAnswer(true);
                          }}
                          className="inline-flex items-center gap-0.5 text-white/80 hover:text-white underline"
                          title="Edit initial guidance"
                        >
                          <Edit3 className="w-2.5 h-2.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      <span>{formatChatTime(msg.sentAt)}</span>
                      {isMine && (
                        <CheckCheck className="w-3.5 h-3.5 text-brand-accent" />
                      )}
                    </div>
                  </div>

                  {/* Bubble Body (with optional inline edit for trainer's initial answer) */}
                  {isCurrentlyEditingThis ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={5}
                        value={editedAnswerText}
                        onChange={(e) => setEditedAnswerText(e.target.value)}
                        className="w-full p-3 rounded-xl bg-white text-brand-ink text-xs sm:text-sm outline-none border border-brand-line leading-relaxed"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingAnswer(false)}
                          className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEditedAnswer}
                          disabled={isSavingEdit || !editedAnswerText.trim()}
                          className="px-3 py-1.5 rounded-lg bg-brand-accent text-slate-900 text-xs font-extrabold disabled:opacity-50"
                        >
                          {isSavingEdit ? "Saving..." : "Save Edit"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words">
                      {msg.text}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {/* Helpful hint when awaiting first reply */}
          {timeline.length === 1 && activeQuestion.status !== "Closed" && (
            <div className="flex justify-center pt-2">
              <div className="px-4 py-2 rounded-2xl bg-white/85 border border-brand-line/80 text-[11px] text-brand-muted text-center max-w-md shadow-sm">
                {isTrainerViewer
                  ? "No response sent yet. Write your guidance below to start the conversation."
                  : "Your query is in the trainer queue. You can send additional context below anytime."}
              </div>
            </div>
          )}

          {/* Resolution Prompt Event Pill in Timeline */}
          {activeQuestion.status === "Awaiting Confirmation" && (
            <div className="flex justify-center pt-2">
              <div className="px-4 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-bold text-center max-w-md shadow-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
                <span>
                  Trainer marked this query as resolved · Awaiting student
                  confirmation
                </span>
              </div>
            </div>
          )}

          {/* Closed & Student Review Feedback Card in Timeline */}
          {activeQuestion.status === "Closed" && (
            <div className="flex justify-center pt-3">
              <div className="w-full max-w-md p-4 rounded-2xl bg-white border border-brand-line shadow-sm space-y-2 text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-wider">
                  <Archive className="w-3 h-3" />
                  <span>
                    Conversation Closed
                    {activeQuestion.closedAt
                      ? ` · ${formatChatDate(activeQuestion.closedAt)}`
                      : ""}
                  </span>
                </div>

                {activeQuestion.studentFeedback && (
                  <div className="pt-1 space-y-1.5">
                    <div className="flex items-center justify-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= activeQuestion.studentFeedback!.rating
                              ? "fill-brand-accent text-brand-accent"
                              : "text-brand-line"
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 text-xs font-black text-brand-ink">
                        {activeQuestion.studentFeedback.rating}/5
                      </span>
                    </div>
                    {activeQuestion.studentFeedback.comment && (
                      <p className="text-xs text-brand-ink/90 italic bg-brand-surfaceSoft px-3 py-2 rounded-xl border border-brand-line/60">
                        &ldquo;{activeQuestion.studentFeedback.comment}&rdquo;
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Sticky Bottom Chat Footer */}
      <footer className="bg-white border-t border-brand-line px-3 sm:px-6 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex-shrink-0">
        <div className="max-w-4xl mx-auto w-full">
          {activeQuestion.status === "Closed" ? (
            /* Read-only Closed History Footer */
            <div className="py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-brand-muted">
              <div className="flex items-center gap-2 font-bold text-brand-ink">
                <Archive className="w-4 h-4 text-brand-primary" />
                <span>
                  {isTrainerViewer
                    ? "This query has been closed and archived with student feedback."
                    : "This query is closed and saved in your history."}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl border border-brand-line text-brand-ink font-bold text-xs hover:bg-brand-surfaceSoft transition-colors"
              >
                Back to Dashboard
              </button>
            </div>
          ) : !isTrainerViewer &&
            activeQuestion.status === "Awaiting Confirmation" ? (
            /* Student Confirmation Flow: Reopen vs Give Review & Close */
            !showFeedbackForm ? (
              <div className="py-1.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-black text-indigo-950 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                      <span>Your trainer marked this query as resolved</span>
                    </p>
                    <p className="text-[11px] sm:text-xs text-indigo-900/80">
                      Do you have any other query, or would you like to submit a
                      review &amp; close this session?
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleReopenClick}
                      disabled={isReopening}
                      className="w-full sm:w-auto justify-center px-3.5 py-2.5 sm:py-2 rounded-xl border border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isReopening ? "Reopening..." : "Reopen Query"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFeedbackForm(true)}
                      className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white font-extrabold text-xs inline-flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      <Star className="w-3.5 h-3.5 text-brand-accent fill-brand-accent" />
                      <span>Give Review &amp; Close</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Student Star Rating + Review Form -> Auto-Close */
              <form onSubmit={handleFeedbackFormSubmit} className="py-1 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-brand-ink">
                      Rate Guidance &amp; Close Query
                    </h4>
                    <p className="text-[11px] text-brand-muted">
                      Submitting your review will automatically close and save
                      this query to your history.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackForm(false)}
                    className="text-xs font-bold text-brand-muted hover:text-brand-ink px-2.5 py-1 rounded-lg hover:bg-brand-surfaceSoft flex-shrink-0"
                  >
                    ← Back
                  </button>
                </div>

                {/* Star Selector */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-brand-ink">
                    Rating *:
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFeedbackRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1.5 sm:p-1 rounded-lg hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`w-6 h-6 sm:w-5 sm:h-5 ${
                            star <= feedbackRating
                              ? "fill-brand-accent text-brand-accent"
                              : "text-brand-line hover:text-brand-accent/60"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-bold text-brand-primary">
                    {feedbackRating > 0
                      ? RATING_LABELS[feedbackRating]
                      : "Tap a star to rate"}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                  <textarea
                    rows={2}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Share your feedback or review about how helpful the guidance was (optional)..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-brand-line bg-brand-background/50 focus:bg-white focus:border-brand-primary outline-none text-base sm:text-sm resize-none"
                  />
                  <button
                    type="submit"
                    disabled={feedbackRating < 1 || isSubmittingFeedback}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-45 flex-shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isSubmittingFeedback
                        ? "Closing..."
                        : "Submit Feedback & Close"}
                    </span>
                  </button>
                </div>
              </form>
            )
          ) : (
            /* Regular Active Chat Composer */
            <>
              {/* Trainer Resolution Action Bar */}
              {isTrainerViewer && (
                <div className="flex items-center justify-end gap-2 pb-2">
                  {activeQuestion.status === "Awaiting Confirmation" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-bold">
                      <Clock className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
                      <span>
                        Marked as resolved · Waiting for student response
                      </span>
                    </span>
                  ) : (
                    onMarkResolved && (
                      <button
                        type="button"
                        onClick={handleMarkResolvedClick}
                        disabled={isMarkingResolved}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-extrabold text-[11px] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          {isMarkingResolved
                            ? "Marking resolved..."
                            : "Mark as resolved"}
                        </span>
                      </button>
                    )
                  )}
                </div>
              )}

              {/* Input Bar */}
              <form onSubmit={handleSubmit} className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={draftText}
                  onChange={(e) => {
                    setDraftText(e.target.value);
                    adjustTextareaHeight(e.target);
                  }}
                  onKeyDown={handleKeyDownTextarea}
                  placeholder={
                    isTrainerViewer
                      ? `Message ${activeQuestion.studentName}...`
                      : "Type your message or follow-up to the trainer..."
                  }
                  className="flex-1 px-4 py-2.5 rounded-2xl border border-brand-line bg-brand-background/50 focus:bg-white focus:border-brand-primary outline-none text-base sm:text-sm resize-none leading-relaxed max-h-40 overflow-y-auto transition-all"
                />
                <button
                  type="submit"
                  disabled={isSending || !draftText.trim()}
                  aria-label="Send message"
                  className="h-10 sm:h-11 px-4 sm:px-5 rounded-2xl bg-brand-primary text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-brand-primary/90 transition-all shadow-sm disabled:opacity-45 flex-shrink-0"
                >
                  <Send className="w-4 h-4 text-brand-accent" />
                  <span className="hidden sm:inline">
                    {isSending ? "Sending..." : "Send"}
                  </span>
                </button>
              </form>

              <div className="hidden md:flex justify-between items-center pt-1.5 text-[10px] text-brand-muted px-1">
                <span>Enter to send · Shift+Enter for new line</span>
                <span>Press Esc to close chat</span>
              </div>
            </>
          )}
        </div>
      </footer>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(chatContent, document.body)
    : null;
};
