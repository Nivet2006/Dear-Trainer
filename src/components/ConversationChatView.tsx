"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { QuestionSubmission } from "../data/knowledge";
import {
  ArrowLeft,
  X,
  Send,
  CheckCheck,
  Clock,
  CheckCircle,
  Info,
  GraduationCap,
  Mail,
  Search,
  Edit3,
  ShieldCheck,
  Calendar,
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
  threads: QuestionSubmission[];
  onSelectThread: (id: string) => void;
  onClose: () => void;
  onSendMessage: (
    text: string,
    nextStatus?: "New" | "In review" | "Answered"
  ) => Promise<void>;
  onStatusChange?: (status: "New" | "In review" | "Answered") => Promise<void>;
  onEditInitialAnswer?: (newText: string) => Promise<void>;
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

function getThreadPreview(q: QuestionSubmission): { text: string; time: string } {
  if (q.messages && q.messages.length > 0) {
    const last = q.messages[q.messages.length - 1];
    return {
      text: `${last.sender === "trainer" ? "Trainer: " : ""}${last.text}`,
      time: last.sentAt,
    };
  }
  if (q.trainerAnswer) {
    return {
      text: `Guidance: ${q.trainerAnswer}`,
      time: q.answeredAt || q.submittedAt,
    };
  }
  return {
    text: q.question,
    time: q.submittedAt,
  };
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

function getStatusPillStyles(status: QuestionSubmission["status"]): string {
  switch (status) {
    case "New":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "In review":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "Answered":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
  }
}

export const ConversationChatView: React.FC<ConversationChatViewProps> = ({
  viewerRole,
  activeQuestion,
  threads,
  onSelectThread,
  onClose,
  onSendMessage,
  onStatusChange,
  onEditInitialAnswer,
}) => {
  const [draftText, setDraftText] = useState("");
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showInfoStrip, setShowInfoStrip] = useState(false);
  const [sendStatusChoice, setSendStatusChoice] = useState<
    "keep" | "In review" | "Answered"
  >(!activeQuestion.trainerAnswer ? "Answered" : "keep");

  // Inline edit state for trainer's initial answer bubble
  const [isEditingAnswer, setIsEditingAnswer] = useState(false);
  const [editedAnswerText, setEditedAnswerText] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const timeline = useMemo(() => buildTimeline(activeQuestion), [activeQuestion]);

  const filteredThreads = useMemo(() => {
    const term = sidebarSearch.trim().toLowerCase();
    if (!term) return threads;
    return threads.filter(
      (t) =>
        t.studentName.toLowerCase().includes(term) ||
        t.topic.toLowerCase().includes(term) ||
        t.department.toLowerCase().includes(term) ||
        t.question.toLowerCase().includes(term)
    );
  }, [threads, sidebarSearch]);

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

  // Reset composer state cleanly when switching conversations
  useEffect(() => {
    setDraftText("");
    setIsEditingAnswer(false);
    setSendStatusChoice(!activeQuestion.trainerAnswer ? "Answered" : "keep");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [activeQuestion.id, activeQuestion.trainerAnswer]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeQuestion.id, timeline.length]);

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
      const nextStatus =
        viewerRole === "trainer" && sendStatusChoice !== "keep"
          ? sendStatusChoice
          : undefined;
      await onSendMessage(trimmed, nextStatus);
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

  const isTrainerViewer = viewerRole === "trainer";
  const peerName = isTrainerViewer
    ? activeQuestion.studentName
    : "Soft Skills Trainer";
  const peerInitials = isTrainerViewer
    ? getInitials(activeQuestion.studentName)
    : "DT";

  return (
    <div className="fixed inset-0 z-50 bg-brand-background flex flex-col md:flex-row h-[100dvh] w-screen overflow-hidden animate-fadeIn">
      {/* LEFT SIDEBAR: Conversation Switcher (Desktop md+ Split View) */}
      <aside className="hidden md:flex md:w-80 lg:w-96 flex-shrink-0 bg-white border-r border-brand-line flex-col h-full">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-brand-line space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-primary hover:text-brand-primary/80 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-secondary text-brand-primary">
              {threads.length} {threads.length === 1 ? "Chat" : "Chats"}
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder={
                isTrainerViewer
                  ? "Search student, topic, or message..."
                  : "Search your queries..."
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-brand-line bg-brand-background/50 focus:bg-white focus:border-brand-primary text-xs outline-none transition-all"
            />
          </div>
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto divide-y divide-brand-line/60">
          {filteredThreads.length === 0 ? (
            <div className="p-6 text-center text-xs text-brand-muted">
              No matching conversations.
            </div>
          ) : (
            filteredThreads.map((t) => {
              const isSelected = t.id === activeQuestion.id;
              const preview = getThreadPreview(t);
              const dotColor =
                t.status === "New"
                  ? "bg-amber-500"
                  : t.status === "In review"
                    ? "bg-blue-500"
                    : "bg-emerald-500";

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectThread(t.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors ${isSelected
                      ? "bg-brand-secondary/60 border-l-4 border-l-brand-primary"
                      : "hover:bg-brand-surfaceSoft/70 border-l-4 border-l-transparent"
                    }`}
                >
                  <div className="relative flex-shrink-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-black ${isSelected
                          ? "bg-brand-primary text-white"
                          : "bg-brand-secondary text-brand-primary"
                        }`}
                    >
                      {isTrainerViewer ? getInitials(t.studentName) : "DT"}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${dotColor}`}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs text-brand-ink truncate">
                        {isTrainerViewer ? t.studentName : t.topic}
                      </span>
                      <span className="text-[10px] text-brand-muted flex-shrink-0">
                        {formatChatTime(preview.time) || formatChatDate(preview.time)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-brand-primary truncate">
                      <span>{isTrainerViewer ? t.topic : t.status}</span>
                      {isTrainerViewer && (
                        <>
                          <span className="text-brand-muted">·</span>
                          <span className="text-brand-muted font-medium truncate">
                            {t.status}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-[11px] text-brand-muted line-clamp-1">
                      {preview.text}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT / MAIN FULL-SCREEN CHAT CANVAS */}
      <section className="flex-1 flex flex-col h-full min-w-0 bg-[#EEF3F7]">
        {/* Sticky Top Chat Header */}
        <header className="bg-white border-b border-brand-line px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Mobile Back Button */}
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-2 -ml-1 rounded-xl hover:bg-brand-surfaceSoft text-brand-ink flex-shrink-0"
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {/* Avatar */}
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-brand-primary text-white font-black text-xs sm:text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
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
                value={activeQuestion.status}
                onChange={(e) =>
                  onStatusChange(
                    e.target.value as "New" | "In review" | "Answered"
                  )
                }
                aria-label="Conversation status"
                className={`px-2.5 py-1.5 rounded-full border text-[11px] font-black outline-none cursor-pointer transition-colors ${getStatusPillStyles(
                  activeQuestion.status
                )}`}
              >
                <option value="New">New</option>
                <option value="In review">In review</option>
                <option value="Answered">Answered</option>
              </select>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-black ${getStatusPillStyles(
                  activeQuestion.status
                )}`}
              >
                {activeQuestion.status === "Answered" ? (
                  <CheckCircle className="w-3 h-3" />
                ) : (
                  <Clock className="w-3 h-3" />
                )}
                <span>{activeQuestion.status}</span>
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
              className="hidden md:inline-flex p-2 rounded-xl border border-brand-line text-brand-muted hover:text-brand-ink hover:bg-brand-surfaceSoft transition-colors"
              title="Close chat (Esc)"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Collapsible Context Details Strip */}
        {showInfoStrip && (
          <div className="bg-white/95 border-b border-brand-line px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-brand-muted animate-fadeIn flex-shrink-0">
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
        )}

        {/* Scrollable Messaging Feed */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 lg:px-10 py-4 sm:py-6 space-y-3.5">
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
          {timeline.length === 1 && (
            <div className="flex justify-center pt-2">
              <div className="px-4 py-2 rounded-2xl bg-white/85 border border-brand-line/80 text-[11px] text-brand-muted text-center max-w-md shadow-sm">
                {isTrainerViewer
                  ? "No response sent yet. Write your guidance below to start the conversation."
                  : "Your query is in the trainer queue. You can send additional context below anytime."}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sticky Bottom Chat Composer */}
        <footer className="bg-white border-t border-brand-line px-3 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex-shrink-0">
          {/* Trainer Status on Send Strip */}
          {isTrainerViewer && (
            <div className="flex items-center justify-end gap-1.5 text-[11px] pb-2">
              <span className="text-brand-muted font-semibold">
                On send:
              </span>
              <select
                value={sendStatusChoice}
                onChange={(e) =>
                  setSendStatusChoice(
                    e.target.value as "keep" | "In review" | "Answered"
                  )
                }
                aria-label="Status on send"
                className="px-2.5 py-1 rounded-lg border border-brand-line bg-brand-surfaceSoft text-brand-ink font-bold text-[11px] outline-none"
              >
                <option value="Answered">Mark Answered</option>
                <option value="In review">Keep In Review</option>
                <option value="keep">Keep Current ({activeQuestion.status})</option>
              </select>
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
              className="flex-1 px-4 py-2.5 rounded-2xl border border-brand-line bg-brand-background/50 focus:bg-white focus:border-brand-primary outline-none text-xs sm:text-sm resize-none leading-relaxed max-h-40 overflow-y-auto transition-all"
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
        </footer>
      </section>
    </div>
  );
};
