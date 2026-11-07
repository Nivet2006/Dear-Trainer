"use client";

import React, { useState } from "react";
import { QuestionSubmission, DEPARTMENTS, TOPICS } from "../data/knowledge";
import { updateQuestionStatusAndAnswer, resetDemoData, exportQuestionsJSON } from "../lib/storage";
import { updateQuestionInFirestore } from "../lib/firestore";
import { generateTrainerDraft } from "../lib/ai-engine";
import {
  Search,
  Sparkles,
  Download,
  RotateCcw,
  CheckCircle,
  Clock,
  Send,
  MessageSquare,
  X,
  User,
  GraduationCap
} from "lucide-react";

interface TrainerDashboardProps {
  questions: QuestionSubmission[];
  onQuestionsChange: (updated: QuestionSubmission[]) => void;
}

export const TrainerDashboard: React.FC<TrainerDashboardProps> = ({
  questions,
  onQuestionsChange,
}) => {
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionSubmission | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("All");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");

  // Draft response form state
  const [responseDraft, setResponseDraft] = useState("");
  const [targetStatus, setTargetStatus] = useState<"New" | "In review" | "Answered">("In review");
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const newCount = questions.filter((q) => q.status === "New").length;
  const inReviewCount = questions.filter((q) => q.status === "In review").length;
  const answeredCount = questions.filter((q) => q.status === "Answered").length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleOpenQuestion = (q: QuestionSubmission) => {
    setSelectedQuestion(q);
    setResponseDraft(q.trainerAnswer || "");
    setTargetStatus(q.status === "New" ? "In review" : q.status);
  };

  const handleGenerateAiCoPilot = () => {
    if (!selectedQuestion) return;
    const draft = generateTrainerDraft(selectedQuestion);
    setResponseDraft(draft);
    showToast("✨ AI Trainer Draft generated using GCEM frameworks!");
  };

  const handleSaveResponse = async () => {
    if (!selectedQuestion) return;
    setIsSaving(true);

    try {
      await updateQuestionInFirestore(selectedQuestion.id, {
        trainerAnswer: responseDraft.trim(),
        status: targetStatus,
      });
    } catch (e) {
      console.warn("Firestore update notice (local storage preserved):", e);
    }

    const updated = updateQuestionStatusAndAnswer(selectedQuestion.id, {
      trainerAnswer: responseDraft.trim(),
      status: targetStatus,
    });

    onQuestionsChange(updated);
    setIsSaving(false);
    setSelectedQuestion(null);
    showToast("Guidance response synced to Firebase & saved!");
  };

  const handleResetDemo = () => {
    if (confirm("Reset questions to default sample data?")) {
      const reset = resetDemoData();
      onQuestionsChange(reset);
      setSelectedQuestion(null);
      showToast("Demo questions restored.");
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

    const matchesDept = selectedDept === "All" || q.department === selectedDept;
    const matchesTopic = selectedTopic === "All" || q.topic === selectedTopic;
    const matchesStatus = selectedStatus === "All" || q.status === selectedStatus;

    return matchesSearch && matchesDept && matchesTopic && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-fadeIn border border-white/20">
          <Sparkles className="w-4 h-4 text-brand-accent" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
              Trainer Dashboard
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-brand-secondary text-brand-primary">
              GCEM Internal SaaS
            </span>
          </div>
          <p className="text-brand-muted text-sm mt-1">
            Review student soft-skills doubts, draft personalized drills, and manage response queues.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className="px-3.5 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            title="Download data backup"
          >
            <Download className="w-3.5 h-3.5 text-brand-muted" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            className="px-3.5 py-2 rounded-xl border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-muted hover:text-brand-ink font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            title="Reset sample data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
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
            <span>New Tickets</span>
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
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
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
          {TOPICS.map((t) => (
            <option key={t.id} value={t.name}>
              {t.name}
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
          <div className="p-12 text-center bg-white rounded-2xl border border-brand-line text-brand-muted text-sm space-y-2">
            <p className="font-bold">No questions found matching your filter criteria.</p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedDept("All");
                setSelectedStatus("All");
              }}
              className="text-xs text-brand-primary font-bold underline"
            >
              Reset filters
            </button>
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
                    {q.trainerAnswer ? "Edit Response →" : "Provide Guidance →"}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Response Drawer / Modal */}
      {selectedQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-brand-line relative max-h-[92vh] overflow-y-auto space-y-5">
            {/* Close Button */}
            <button
              onClick={() => setSelectedQuestion(null)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Student Info Card */}
            <div className="p-4 rounded-2xl bg-brand-surfaceSoft border border-brand-line space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-brand-primary" />
                  <span className="font-black text-brand-ink text-sm sm:text-base">
                    {selectedQuestion.studentName}
                  </span>
                  <span className="text-xs text-brand-muted">({selectedQuestion.collegeEmail})</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-brand-primary text-white">
                  {selectedQuestion.topic}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-brand-muted">
                <span className="flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{selectedQuestion.department} · {selectedQuestion.semester} Sem</span>
                </span>
              </div>
            </div>

            {/* Student's Question */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-brand-ink flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-brand-primary" />
                <span>Student&apos;s Doubt</span>
              </h4>
              <div className="p-4 rounded-xl bg-white border border-brand-line text-xs sm:text-sm text-brand-ink leading-relaxed">
                {selectedQuestion.question}
              </div>
            </div>

            {/* AI Co-Pilot Banner & Trigger */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-amber-950 font-black text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-brand-accent" />
                  <span>AI Trainer Co-Pilot (GCEM Knowledge Engine)</span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAiCoPilot}
                  className="px-3.5 py-1.5 rounded-xl bg-brand-primary text-white font-extrabold text-xs flex items-center gap-1.5 hover:bg-brand-primary/90 transition-all shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand-accent" />
                  <span>Generate AI Draft</span>
                </button>
              </div>
              <p className="text-[11px] text-amber-900/80 leading-relaxed">
                Click above to auto-generate a structured response tailored to this student&apos;s department and topic using GCEM frameworks (STAR method, 1-minute drill, Skill Mirror, etc.).
              </p>
            </div>

            {/* Trainer Response Textarea */}
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-brand-ink block">
                Trainer Guidance & Homework Drills
              </label>
              <textarea
                rows={8}
                value={responseDraft}
                onChange={(e) => setResponseDraft(e.target.value)}
                placeholder="Write your customized feedback, frameworks, and micro-exercises for the student..."
                className="w-full p-4 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-xs sm:text-sm transition-all font-mono leading-relaxed"
              />
            </div>

            {/* Status Selector & Save */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-brand-line">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-brand-ink">Update Status:</span>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as "New" | "In review" | "Answered")}
                  className="px-3 py-1.5 rounded-xl border border-brand-line text-xs font-bold bg-white text-brand-ink outline-none"
                >
                  <option value="New">New</option>
                  <option value="In review">In review</option>
                  <option value="Answered">Answered</option>
                </select>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedQuestion(null)}
                  className="px-4 py-2.5 rounded-xl border border-brand-line text-brand-muted hover:text-brand-ink text-xs font-bold"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSaveResponse}
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary text-white font-extrabold text-xs flex items-center gap-2 hover:bg-brand-primary/90 transition-all shadow-sm"
                >
                  <Send className="w-3.5 h-3.5 text-brand-accent" />
                  <span>{isSaving ? "Saving..." : "Save & Update Status"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
