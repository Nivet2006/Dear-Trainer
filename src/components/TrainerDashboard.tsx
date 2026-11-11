"use client";

import React, { useState, useEffect, useMemo } from "react";
import { QuestionSubmission, ConversationMessage } from "../data/knowledge";
import {
  updateQuestionStatusAndAnswer,
  addMessageToStoredQuestion,
  exportQuestionsJSON,
} from "../lib/storage";
import {
  updateQuestionInFirestore,
  addMessageToQuestionInFirestore,
  subscribeToAdminEmails,
  addAdminEmailToFirestore,
  removeAdminEmailFromFirestore,
} from "../lib/firestore";
import { PRIMARY_ADMIN_EMAIL } from "../config/admins";
import { useAuth } from "../context/AuthContext";
import { ConversationChatView } from "./ConversationChatView";
import {
  Search,
  Sparkles,
  Download,
  CheckCircle,
  Clock,
  X,
  ShieldCheck,
  UserPlus,
  Trash2,
} from "lucide-react";

function extractUniqueFieldValues(
  questions: QuestionSubmission[],
  getter: (q: QuestionSubmission) => string | undefined
): string[] {
  return Array.from(
    new Set(
      questions
        .map((q) => getter(q)?.trim())
        .filter((val): val is string => Boolean(val))
    )
  ).sort((a, b) => a.localeCompare(b));
}

interface TrainerDashboardProps {
  questions: QuestionSubmission[];
  onQuestionsChange: (updated: QuestionSubmission[]) => void;
}

export const TrainerDashboard: React.FC<TrainerDashboardProps> = ({
  questions,
  onQuestionsChange,
}) => {
  const { user } = useAuth();
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");

  const [toastMessage, setToastMessage] = useState("");

  // Dynamic Admin Email Management Modal
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminEmails, setAdminEmails] = useState<string[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);

  const selectedQuestion = useMemo(
    () => questions.find((q) => q.id === selectedQuestionId) || null,
    [questions, selectedQuestionId]
  );

  // Dynamically extract unique departments & topics present in the questions list
  const availableDepartments = useMemo(
    () => extractUniqueFieldValues(questions, (q) => q.department),
    [questions]
  );

  const availableTopics = useMemo(
    () => extractUniqueFieldValues(questions, (q) => q.topic),
    [questions]
  );

  useEffect(() => {
    if (selectedDept !== "All" && !availableDepartments.includes(selectedDept)) {
      setSelectedDept("All");
    }
  }, [availableDepartments, selectedDept]);

  useEffect(() => {
    if (selectedTopic !== "All" && !availableTopics.includes(selectedTopic)) {
      setSelectedTopic("All");
    }
  }, [availableTopics, selectedTopic]);

  useEffect(() => {
    const unsub = subscribeToAdminEmails((emails) => {
      setAdminEmails(emails);
    });
    return () => unsub();
  }, []);

  const newCount = questions.filter((q) => q.status === "New").length;
  const inReviewCount = questions.filter((q) => q.status === "In review").length;
  const answeredCount = questions.filter((q) => q.status === "Answered").length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleOpenQuestion = (q: QuestionSubmission) => {
    setSelectedQuestionId(q.id);
  };

  const handleSendTrainerMessage = async (
    text: string,
    nextStatus?: "New" | "In review" | "Answered"
  ) => {
    if (!selectedQuestion) return;
    const resolvedStatus = nextStatus || selectedQuestion.status;
    const isFirstTrainerReply =
      !selectedQuestion.trainerAnswer &&
      (!selectedQuestion.messages || selectedQuestion.messages.length === 0);

    if (isFirstTrainerReply) {
      try {
        await updateQuestionInFirestore(selectedQuestion.id, {
          trainerAnswer: text,
          status: resolvedStatus,
        });
      } catch (e) {
        console.warn("Firestore update notice (local storage preserved):", e);
      }

      updateQuestionStatusAndAnswer(selectedQuestion.id, {
        trainerAnswer: text,
        status: resolvedStatus,
      });

      const nowIso = new Date().toISOString();
      onQuestionsChange(
        questions.map((q) =>
          q.id === selectedQuestion.id
            ? {
                ...q,
                trainerAnswer: text,
                answeredAt: nowIso,
                status: resolvedStatus,
              }
            : q
        )
      );
      showToast("Guidance sent & synced to Firebase!");
      return;
    }

    const newMsg: ConversationMessage = {
      id: "msg_" + Date.now().toString(36),
      sender: "trainer",
      senderName: user?.displayName || "Soft Skills Trainer",
      text,
      sentAt: new Date().toISOString(),
    };

    try {
      await addMessageToQuestionInFirestore(
        selectedQuestion.id,
        newMsg,
        resolvedStatus
      );
    } catch (e) {
      console.warn("Firestore message notice (local storage preserved):", e);
    }

    addMessageToStoredQuestion(selectedQuestion.id, newMsg, resolvedStatus);

    onQuestionsChange(
      questions.map((q) =>
        q.id === selectedQuestion.id
          ? {
              ...q,
              status: resolvedStatus,
              messages: [...(q.messages || []), newMsg],
            }
          : q
      )
    );
    showToast("Message sent to student!");
  };

  const handleStatusChange = async (
    newStatus: "New" | "In review" | "Answered"
  ) => {
    if (!selectedQuestion) return;

    try {
      await updateQuestionInFirestore(selectedQuestion.id, {
        status: newStatus,
      });
    } catch (e) {
      console.warn("Firestore status notice (local storage preserved):", e);
    }

    updateQuestionStatusAndAnswer(selectedQuestion.id, { status: newStatus });

    onQuestionsChange(
      questions.map((q) =>
        q.id === selectedQuestion.id ? { ...q, status: newStatus } : q
      )
    );
    showToast(`Status updated to ${newStatus}.`);
  };

  const handleEditInitialAnswer = async (newText: string) => {
    if (!selectedQuestion) return;

    try {
      await updateQuestionInFirestore(selectedQuestion.id, {
        trainerAnswer: newText,
      });
    } catch (e) {
      console.warn("Firestore edit notice (local storage preserved):", e);
    }

    updateQuestionStatusAndAnswer(selectedQuestion.id, {
      trainerAnswer: newText,
    });

    onQuestionsChange(
      questions.map((q) =>
        q.id === selectedQuestion.id
          ? {
              ...q,
              trainerAnswer: newText,
              answeredAt: q.answeredAt || new Date().toISOString(),
            }
          : q
      )
    );
    showToast("Trainer guidance updated!");
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToSave = newAdminEmail.trim().toLowerCase();
    if (!emailToSave || !emailToSave.includes("@")) {
      alert("Please enter a valid email address.");
      return;
    }
    setIsAddingAdmin(true);
    try {
      await addAdminEmailToFirestore(emailToSave);
      setNewAdminEmail("");
      showToast(`Added ${emailToSave} to authorized trainers!`);
    } catch (err) {
      alert("Failed to add trainer email: " + (err as Error).message);
    } finally {
      setIsAddingAdmin(false);
    }
  };

  const handleRemoveAdminEmail = async (email: string) => {
    if (PRIMARY_ADMIN_EMAIL && email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      alert("The primary admin email cannot be removed.");
      return;
    }
    if (confirm(`Remove ${email} from authorized trainers?`)) {
      try {
        await removeAdminEmailFromFirestore(email);
        showToast(`Removed ${email} from authorized trainers.`);
      } catch (err) {
        alert("Failed to remove email: " + (err as Error).message);
      }
    }
  };

  const handleExportJSON = () => {
    const json = exportQuestionsJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dear-trainer-submissions-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded submissions as JSON.");
  };

  // Filtered questions
  const filteredQuestions = questions.filter((q) => {
    const matchesSearch =
      q.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.collegeEmail.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDept = selectedDept === "All" || (q.department?.trim() || "") === selectedDept;
    const matchesTopic = selectedTopic === "All" || (q.topic?.trim() || "") === selectedTopic;
    const matchesStatus = selectedStatus === "All" || q.status === selectedStatus;

    return matchesSearch && matchesDept && matchesTopic && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[60] px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
          <Sparkles className="w-4 h-4 text-brand-accent" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            Trainer Dashboard
          </h2>
          <p className="text-brand-muted text-sm mt-1">
            Review live student soft-skills doubts, draft personalized drills, and manage response queues.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="px-3.5 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            title="Manage authorized trainer emails"
          >
            <UserPlus className="w-3.5 h-3.5 text-brand-primary" />
            <span>Manage Trainers ({adminEmails.length})</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="px-3.5 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            title="Download data backup"
          >
            <Download className="w-3.5 h-3.5 text-brand-muted" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-xs font-bold text-brand-muted uppercase tracking-wider mb-1">
            Total Queries
          </div>
          <div className="text-2xl sm:text-3xl font-black text-brand-ink">
            {questions.length}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-xs font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>New</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600">
            {newCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span>In Review</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600">
            {inReviewCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Answered</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">
            {answeredCount}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-brand-line space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name, email, or query text..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-brand-line text-xs sm:text-sm focus:border-brand-primary outline-none"
          />
        </div>

        {/* Filter Department */}
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="px-3 py-2 rounded-xl border border-brand-line text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Departments</option>
          {availableDepartments.map((deptName) => (
            <option key={deptName} value={deptName}>
              {deptName}
            </option>
          ))}
        </select>

        {/* Filter Topic */}
        <select
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          className="px-3 py-2 rounded-xl border border-brand-line text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Topics</option>
          {availableTopics.map((topicName) => (
            <option key={topicName} value={topicName}>
              {topicName}
            </option>
          ))}
        </select>

        {/* Filter Status */}
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-2 rounded-xl border border-brand-line text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="New">New</option>
          <option value="In review">In review</option>
          <option value="Answered">Answered</option>
        </select>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {filteredQuestions.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-brand-line text-brand-muted text-sm space-y-2">
            <p className="font-bold text-brand-ink">No questions in the database matching your filters.</p>
            <p className="text-xs text-brand-muted">
              Live submissions from students will appear here in real time.
            </p>
          </div>
        ) : (
          filteredQuestions.map((q) => {
            const isNew = q.status === "New";
            const isInReview = q.status === "In review";
            const isAnswered = q.status === "Answered";

            return (
              <div
                key={q.id}
                onClick={() => handleOpenQuestion(q)}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-line hover:border-brand-primary hover:shadow-md transition-all cursor-pointer space-y-3 group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-brand-ink text-sm sm:text-base group-hover:text-brand-primary transition-colors">
                      {q.studentName}
                    </span>
                    <span className="text-xs text-brand-muted">·</span>
                    <span className="text-xs text-brand-muted font-medium">
                      {q.department} ({q.semester} sem)
                    </span>
                    <span className="text-xs text-brand-muted">·</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-surfaceSoft text-brand-muted">
                      {q.topic}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div>
                    {isNew && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                        <span>New</span>
                      </span>
                    )}
                    {isInReview && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-100 text-blue-800">
                        <Clock className="w-3 h-3" />
                        <span>In review</span>
                      </span>
                    )}
                    {isAnswered && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800">
                        <CheckCircle className="w-3 h-3 text-emerald-600" />
                        <span>Answered</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Question snippet */}
                <p className="text-xs sm:text-sm text-brand-ink/90 line-clamp-2 leading-relaxed">
                  &ldquo;{q.question}&rdquo;
                </p>

                {/* Answer snippet if present */}
                {q.trainerAnswer && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-emerald-900 text-xs line-clamp-2 leading-relaxed">
                    <strong>Trainer Answer:</strong> {q.trainerAnswer}
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-brand-muted pt-1 border-t border-brand-line/50">
                  <span>Contact: {q.collegeEmail}</span>
                  <span className="font-bold text-brand-primary group-hover:underline">
                    {q.trainerAnswer || (q.messages && q.messages.length > 0)
                      ? `Open Chat (${(q.messages?.length || 0) + (q.trainerAnswer ? 1 : 0) + 1}) →`
                      : "Reply in Chat →"}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Full-Screen Responsive Messaging / Chat View */}
      {selectedQuestion && (
        <ConversationChatView
          viewerRole="trainer"
          activeQuestion={selectedQuestion}
          threads={filteredQuestions.length > 0 ? filteredQuestions : questions}
          onSelectThread={(id) => setSelectedQuestionId(id)}
          onClose={() => setSelectedQuestionId(null)}
          onSendMessage={handleSendTrainerMessage}
          onStatusChange={handleStatusChange}
          onEditInitialAnswer={handleEditInitialAnswer}
        />
      )}

      {/* Admin Email Management Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-brand-line relative max-h-[90vh] overflow-y-auto space-y-5">
            <button
              onClick={() => setShowAdminModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-5 h-5 text-brand-accent" />
                <h3 className="text-lg font-black text-brand-ink">
                  Authorized Trainer Access
                </h3>
              </div>
              <p className="text-xs text-brand-muted leading-relaxed">
                Users logged in with these email addresses automatically see the <strong>Trainer Dashboard</strong> and can answer student queries. Changes sync instantly to Firestore.
              </p>
            </div>

            {/* Add Trainer Form */}
            <form onSubmit={handleAddAdminEmail} className="space-y-2">
              <label className="text-xs font-bold text-brand-ink block">
                Authorize New Trainer Email
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="e.g. mentor@gcem.edu.in"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-brand-line text-xs sm:text-sm focus:border-brand-primary outline-none"
                />
                <button
                  type="submit"
                  disabled={isAddingAdmin || !newAdminEmail.trim()}
                  className="px-4 py-2.5 rounded-xl bg-brand-primary text-white font-bold text-xs flex items-center gap-1.5 hover:bg-brand-primary/90 transition-all disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5 text-brand-accent" />
                  <span>{isAddingAdmin ? "Adding..." : "Authorize"}</span>
                </button>
              </div>
            </form>

            {/* List of current authorized emails */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                Currently Authorized ({adminEmails.length})
              </label>
              <div className="divide-y divide-brand-line border border-brand-line rounded-2xl max-h-56 overflow-y-auto bg-brand-surfaceSoft/40">
                {adminEmails.map((email) => {
                  const isPrimary = Boolean(
                    PRIMARY_ADMIN_EMAIL && email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
                  );
                  return (
                    <div
                      key={email}
                      className="p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="font-bold text-brand-ink truncate">{email}</span>
                        {isPrimary && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-brand-secondary text-brand-primary">
                            Primary
                          </span>
                        )}
                      </div>

                      {!isPrimary && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdminEmail(email)}
                          className="text-brand-muted hover:text-brand-danger p-1 transition-colors"
                          title="Revoke trainer access"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-brand-line flex justify-end">
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
