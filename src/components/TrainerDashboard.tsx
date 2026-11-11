"use client";

import React, { useState, useEffect, useMemo } from "react";
import { QuestionSubmission, QuestionStatus, ConversationMessage, StudentRecord, TrainerProfile } from "../data/knowledge";
import {
  updateQuestionStatusAndAnswer,
  addMessageToStoredQuestion,
  exportQuestionsJSON,
} from "../lib/storage";
import {
  updateQuestionInFirestore,
  addMessageToQuestionInFirestore,
  subscribeToAuthorizedTrainers,
  addAuthorizedTrainerToFirestore,
  removeAuthorizedTrainerFromFirestore,
  subscribeToStudents,
} from "../lib/firestore";
import { PRIMARY_ADMIN_EMAIL } from "../config/admins";
import { useAuth } from "../context/AuthContext";
import { ConversationChatView } from "./ConversationChatView";
import { StudentsManager } from "./StudentsManager";
import {
  Search,
  Sparkles,
  Download,
  CheckCircle,
  CheckCircle2,
  Clock,
  X,
  ShieldCheck,
  UserPlus,
  Trash2,
  Star,
  Archive,
  Users,
  MessageSquare,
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
  const [activeTab, setActiveTab] = useState<"queries" | "students">("queries");
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");

  const [toastMessage, setToastMessage] = useState("");

  // Dynamic Admin / Trainer Access Management Modal
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [authorizedTrainers, setAuthorizedTrainers] = useState<TrainerProfile[]>([]);
  const [newTrainerName, setNewTrainerName] = useState("");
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
    const unsubAdmins = subscribeToAuthorizedTrainers((trainers) => {
      setAuthorizedTrainers(trainers);
    });
    const unsubStudents = subscribeToStudents(
      (list) => {
        setStudents(list);
        setLoadingStudents(false);
      },
      () => {
        setLoadingStudents(false);
      }
    );
    return () => {
      unsubAdmins();
      unsubStudents();
    };
  }, []);

  const newCount = questions.filter((q) => q.status === "New").length;
  const inReviewCount = questions.filter((q) => q.status === "In review").length;
  const awaitingCount = questions.filter(
    (q) => q.status === "Awaiting Confirmation"
  ).length;
  const closedCount = questions.filter(
    (q) => q.status === "Closed" || q.status === "Answered"
  ).length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleOpenQuestion = (q: QuestionSubmission) => {
    setSelectedQuestionId(q.id);
  };

  const applyQuestionPatch = async (
    target: QuestionSubmission,
    patch: Partial<QuestionSubmission>,
    successToast: string
  ) => {
    const nowIso = new Date().toISOString();
    const enrichedPatch: Partial<QuestionSubmission> = {
      ...patch,
      ...(patch.trainerAnswer ? { answeredAt: target.answeredAt || nowIso } : {}),
      ...(patch.status === "Awaiting Confirmation"
        ? { resolutionRequestedAt: nowIso }
        : {}),
      ...(patch.status === "Closed" ? { closedAt: nowIso } : {}),
    };

    // Instant optimistic update so controlled UI inputs (e.g. status <select>) respond immediately
    updateQuestionStatusAndAnswer(target.id, enrichedPatch, target);
    onQuestionsChange(
      questions.map((q) => (q.id === target.id ? { ...q, ...enrichedPatch } : q))
    );
    showToast(successToast);

    try {
      await updateQuestionInFirestore(target.id, patch);
    } catch (e) {
      const err = e as { code?: string; message?: string };
      console.warn("Firestore update notice (local storage preserved):", err?.code, err?.message);
      if (err?.code === "permission-denied") {
        showToast("Updated locally — Firebase rejected write (check Firestore Rules).");
      }
    }
  };

  const handleSendTrainerMessage = async (text: string) => {
    if (!selectedQuestion) return;
    // Automatically move New or Awaiting Confirmation conversations into active 'In review'
    const resolvedStatus: QuestionStatus =
      selectedQuestion.status === "New" ||
      selectedQuestion.status === "Awaiting Confirmation"
        ? "In review"
        : selectedQuestion.status;

    const isFirstTrainerReply =
      !selectedQuestion.trainerAnswer &&
      (!selectedQuestion.messages || selectedQuestion.messages.length === 0);

    if (isFirstTrainerReply) {
      await applyQuestionPatch(
        selectedQuestion,
        { trainerAnswer: text, status: resolvedStatus },
        "Guidance sent & synced to Firebase!"
      );
      return;
    }

    const currentTrainerProfile = authorizedTrainers.find(
      (t) => t.email.toLowerCase() === (user?.email || "").trim().toLowerCase()
    );

    const newMsg: ConversationMessage = {
      id: "msg_" + Date.now().toString(36),
      sender: "trainer",
      senderName:
        currentTrainerProfile?.name || user?.displayName || "Soft Skills Trainer",
      text,
      sentAt: new Date().toISOString(),
    };

    addMessageToStoredQuestion(
      selectedQuestion.id,
      newMsg,
      resolvedStatus,
      selectedQuestion
    );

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

    try {
      await addMessageToQuestionInFirestore(
        selectedQuestion.id,
        newMsg,
        resolvedStatus
      );
    } catch (e) {
      const err = e as { code?: string; message?: string };
      console.warn("Firestore message notice (local storage preserved):", err?.code, err?.message);
    }
  };

  const handleStatusChange = async (newStatus: QuestionStatus) => {
    if (!selectedQuestion) return;
    await applyQuestionPatch(
      selectedQuestion,
      { status: newStatus },
      `Status updated to ${newStatus}.`
    );
  };

  const handleMarkResolved = async () => {
    if (!selectedQuestion) return;
    await applyQuestionPatch(
      selectedQuestion,
      { status: "Awaiting Confirmation" },
      "Marked as resolved! Student asked to confirm or submit feedback."
    );
  };

  const handleEditInitialAnswer = async (newText: string) => {
    if (!selectedQuestion) return;
    await applyQuestionPatch(
      selectedQuestion,
      { trainerAnswer: newText },
      "Trainer guidance updated!"
    );
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameToSave = newTrainerName.trim();
    const emailToSave = newAdminEmail.trim().toLowerCase();
    if (!nameToSave) {
      alert("Please enter the trainer's name.");
      return;
    }
    if (!emailToSave || !emailToSave.includes("@")) {
      alert("Please enter a valid email address.");
      return;
    }
    setIsAddingAdmin(true);
    try {
      await addAuthorizedTrainerToFirestore(nameToSave, emailToSave);
      setNewTrainerName("");
      setNewAdminEmail("");
      showToast(`Authorized ${nameToSave} (${emailToSave}) as trainer!`);
    } catch (err) {
      alert("Failed to add trainer: " + (err as Error).message);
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
        await removeAuthorizedTrainerFromFirestore(email);
        showToast(`Removed ${email} from authorized trainers.`);
      } catch (err) {
        alert("Failed to remove trainer: " + (err as Error).message);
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
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[110] px-4 sm:px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
          <Sparkles className="w-4 h-4 text-brand-accent flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            Trainer Dashboard
          </h2>
          <p className="text-brand-muted text-xs sm:text-sm mt-1">
            Review live student soft-skills doubts, draft personalized drills, and manage response queues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 sm:py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm whitespace-nowrap"
            title="Manage authorized trainer emails"
          >
            <UserPlus className="w-3.5 h-3.5 text-brand-primary flex-shrink-0" />
            <span>Manage Trainers ({authorizedTrainers.length})</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 sm:py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm whitespace-nowrap"
            title="Download data backup"
          >
            <Download className="w-3.5 h-3.5 text-brand-muted flex-shrink-0" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Dashboard View Switcher: Queries vs Students Onboarding & Mapping */}
      <div className="inline-flex w-full sm:w-auto p-1 rounded-2xl bg-white border border-brand-line shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("queries")}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === "queries"
              ? "bg-brand-primary text-white shadow-sm"
              : "text-brand-muted hover:text-brand-ink"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Queries ({questions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("students")}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === "students"
              ? "bg-brand-primary text-white shadow-sm"
              : "text-brand-muted hover:text-brand-ink"
          }`}
        >
          <Users className="w-3.5 h-3.5 text-brand-accent" />
          <span>Students ({students.length})</span>
        </button>
      </div>

      {activeTab === "students" ? (
        <StudentsManager
          students={students}
          loading={loadingStudents}
          onShowToast={showToast}
        />
      ) : (
        <>
          {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm col-span-2 sm:col-span-4 lg:col-span-1">
          <div className="text-[11px] sm:text-xs font-bold text-brand-muted uppercase tracking-wider mb-1">
            Total Queries
          </div>
          <div className="text-2xl sm:text-3xl font-black text-brand-ink">
            {questions.length}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] sm:text-xs font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
            <span className="truncate">New</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600">
            {newCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] sm:text-xs font-bold text-blue-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
            <span className="truncate">In Review</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600">
            {inReviewCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] sm:text-xs font-bold text-indigo-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
            <span className="truncate">Awaiting Confirm</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600">
            {awaitingCount}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-line shadow-sm">
          <div className="text-[11px] sm:text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span className="truncate">Closed</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">
            {closedCount}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-brand-line grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-12 gap-2.5 sm:gap-3">
        {/* Search */}
        <div className="relative sm:col-span-3 lg:col-span-5">
          <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name, email, or query text..."
            className="w-full pl-10 pr-4 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-sm focus:border-brand-primary outline-none"
          />
        </div>

        {/* Filter Department */}
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          aria-label="Filter by department"
          className="w-full min-w-0 lg:col-span-3 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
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
          aria-label="Filter by topic"
          className="w-full min-w-0 lg:col-span-2 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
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
          aria-label="Filter by status"
          className="w-full min-w-0 lg:col-span-2 px-3 py-2.5 sm:py-2 rounded-xl border border-brand-line text-base sm:text-xs bg-white text-brand-ink outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="New">New</option>
          <option value="In review">In review</option>
          <option value="Awaiting Confirmation">Awaiting Confirmation</option>
          <option value="Closed">Closed</option>
          {questions.some((q) => q.status === "Answered") && (
            <option value="Answered">Answered</option>
          )}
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
            const isAwaiting = q.status === "Awaiting Confirmation";
            const isClosed = q.status === "Closed";
            const isAnswered = q.status === "Answered";

            return (
              <div
                key={q.id}
                onClick={() => handleOpenQuestion(q)}
                className="bg-white p-4 sm:p-6 rounded-2xl border border-brand-line hover:border-brand-primary hover:shadow-md transition-all cursor-pointer space-y-3 group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-x-2 gap-y-1 flex-wrap min-w-0">
                    <span className="font-black text-brand-ink text-sm sm:text-base group-hover:text-brand-primary transition-colors">
                      {q.studentName}
                    </span>
                    <span className="text-xs text-brand-muted hidden sm:inline">·</span>
                    <span className="text-xs text-brand-muted font-medium">
                      {q.department} ({q.semester} sem)
                    </span>
                    <span className="text-xs text-brand-muted hidden sm:inline">·</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-surfaceSoft text-brand-muted">
                      {q.topic}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {q.studentFeedback && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-900 border border-amber-200">
                        <Star className="w-3 h-3 fill-brand-accent text-brand-accent" />
                        <span>{q.studentFeedback.rating}/5</span>
                      </span>
                    )}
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
                    {isAwaiting && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-indigo-100 text-indigo-800">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Awaiting Confirmation</span>
                      </span>
                    )}
                    {isClosed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-700">
                        <Archive className="w-3 h-3" />
                        <span>Closed</span>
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

                {/* Student Review snippet if closed with feedback */}
                {q.studentFeedback?.comment && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-amber-950 text-xs line-clamp-1">
                    <strong>Student Review:</strong> &ldquo;{q.studentFeedback.comment}&rdquo;
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-brand-muted pt-1.5 border-t border-brand-line/50">
                  <span className="truncate max-w-full">Contact: {q.collegeEmail}</span>
                  <span className="font-bold text-brand-primary group-hover:underline flex-shrink-0">
                    {isClosed
                      ? "View History →"
                      : q.trainerAnswer || (q.messages && q.messages.length > 0)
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
          onClose={() => setSelectedQuestionId(null)}
          onSendMessage={handleSendTrainerMessage}
          onStatusChange={handleStatusChange}
          onEditInitialAnswer={handleEditInitialAnswer}
          onMarkResolved={handleMarkResolved}
        />
      )}
        </>
      )}

      {/* Admin Email Management Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-brand-line relative max-h-[92dvh] overflow-y-auto space-y-5">
            <button
              onClick={() => setShowAdminModal(false)}
              className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8">
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-5 h-5 text-brand-accent flex-shrink-0" />
                <h3 className="text-lg font-black text-brand-ink">
                  Authorized Trainer Access
                </h3>
              </div>
              <p className="text-xs text-brand-muted leading-relaxed">
                Users logged in with these email addresses automatically see the <strong>Trainer Dashboard</strong> and can answer student queries. Changes sync instantly to Firestore.
              </p>
            </div>

            {/* Add Trainer Form */}
            <form onSubmit={handleAddAdminEmail} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-brand-ink block">
                    Trainer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTrainerName}
                    onChange={(e) => setNewTrainerName(e.target.value)}
                    placeholder="e.g. Dr. Meera Nair"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm focus:border-brand-primary outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-brand-ink block">
                    Trainer Email ID *
                  </label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="e.g. mentor@gcem.edu.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-base sm:text-sm focus:border-brand-primary outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={
                  isAddingAdmin || !newTrainerName.trim() || !newAdminEmail.trim()
                }
                className="w-full justify-center px-4 py-2.5 rounded-xl bg-brand-primary text-white font-bold text-xs flex items-center gap-1.5 hover:bg-brand-primary/90 transition-all disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5 text-brand-accent" />
                <span>{isAddingAdmin ? "Authorizing..." : "Authorize Trainer"}</span>
              </button>
            </form>

            {/* List of current authorized trainers */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                Currently Authorized ({authorizedTrainers.length})
              </label>
              <div className="divide-y divide-brand-line border border-brand-line rounded-2xl max-h-56 overflow-y-auto bg-brand-surfaceSoft/40">
                {authorizedTrainers.map((trainer) => {
                  const isPrimary = Boolean(
                    PRIMARY_ADMIN_EMAIL &&
                      trainer.email.toLowerCase() ===
                        PRIMARY_ADMIN_EMAIL.toLowerCase()
                  );
                  return (
                    <div
                      key={trainer.email}
                      className="p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-brand-ink truncate">
                              {trainer.name || (isPrimary ? "Primary Admin" : "Trainer")}
                            </span>
                            {isPrimary && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-brand-secondary text-brand-primary">
                                Primary
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-brand-muted truncate">
                            {trainer.email}
                          </div>
                        </div>
                      </div>

                      {!isPrimary && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdminEmail(trainer.email)}
                          className="text-brand-muted hover:text-brand-danger p-1.5 rounded-lg hover:bg-red-50 transition-colors flex-shrink-0"
                          title={`Revoke trainer access for ${trainer.email}`}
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
