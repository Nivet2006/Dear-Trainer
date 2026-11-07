"use client";

import React, { useState, useEffect } from "react";
import { DEPARTMENTS, SEMESTERS, TOPICS, TopicItem, QuestionSubmission } from "../data/knowledge";
import { saveQuestionSubmission } from "../lib/storage";
import { addQuestionToFirestore } from "../lib/firestore";
import { generateTrainerDraft } from "../lib/ai-engine";
import { Send, CheckCircle2, AlertCircle, Sparkles, Shield, Info } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface AskSectionProps {
  initialTopic?: string;
  onSubmitted?: (submission: QuestionSubmission) => void;
  topics?: TopicItem[];
  departments?: string[];
  semesters?: string[];
}

export const AskSection: React.FC<AskSectionProps> = ({
  initialTopic = "",
  onSubmitted,
  topics,
  departments,
  semesters,
}) => {
  const activeTopics = topics && topics.length > 0 ? topics : TOPICS;
  const activeDepartments = departments && departments.length > 0 ? departments : Array.from(DEPARTMENTS);
  const activeSemesters = semesters && semesters.length > 0 ? semesters : Array.from(SEMESTERS);
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    studentName: "",
    collegeEmail: "",
    department: "",
    semester: "",
    topic: initialTopic || "",
    question: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<QuestionSubmission | null>(null);
  const [showAiPreview, setShowAiPreview] = useState(false);
  const [aiPreviewText, setAiPreviewText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (initialTopic) {
      setFormData((prev) => ({ ...prev, topic: initialTopic }));
    }
  }, [initialTopic]);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        studentName: prev.studentName || user.displayName || "",
        collegeEmail: prev.collegeEmail || user.email || "",
      }));
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formData.studentName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!formData.collegeEmail.trim() || !formData.collegeEmail.includes("@")) {
      setErrorMessage("Please enter a valid college email address.");
      return;
    }
    if (!formData.department) {
      setErrorMessage("Please select your department.");
      return;
    }
    if (!formData.semester) {
      setErrorMessage("Please select your semester.");
      return;
    }
    if (!formData.topic) {
      setErrorMessage("Please choose a soft-skills topic.");
      return;
    }
    if (formData.question.trim().length < 10) {
      setErrorMessage("Please describe your question with at least 10 characters so your trainer can guide you well.");
      return;
    }

    setIsSubmitting(true);

    try {
      let firestoreId = "";
      try {
        firestoreId = await addQuestionToFirestore({
          studentName: formData.studentName.trim(),
          collegeEmail: formData.collegeEmail.trim(),
          department: formData.department,
          semester: formData.semester,
          topic: formData.topic,
          question: formData.question.trim(),
        });
      } catch (cloudErr) {
        console.warn("Firestore sync notice (local backup preserved):", cloudErr);
      }

      const submission = saveQuestionSubmission({
        studentName: formData.studentName.trim(),
        collegeEmail: formData.collegeEmail.trim(),
        department: formData.department,
        semester: formData.semester,
        topic: formData.topic,
        question: formData.question.trim(),
      });

      if (firestoreId) {
        submission.id = firestoreId;
      }

      setSubmittedSuccess(submission);
      if (onSubmitted) {
        onSubmitted(submission);
      }

      // Reset form
      setFormData({
        studentName: user?.displayName || "",
        collegeEmail: user?.email || "",
        department: "",
        semester: "",
        topic: "",
        question: "",
      });
      setShowAiPreview(false);
    } catch {
      setErrorMessage("Failed to save submission. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerAiPreview = () => {
    if (formData.question.trim().length < 5) {
      setErrorMessage("Type a few words about your question first to preview AI guidance.");
      return;
    }
    const mockSubmission: QuestionSubmission = {
      id: "preview",
      studentName: formData.studentName || "Student",
      collegeEmail: formData.collegeEmail || "student@gcem.edu.in",
      department: formData.department || "Engineering",
      semester: formData.semester || "Undergraduate",
      topic: formData.topic || "Communication Skills",
      question: formData.question,
      status: "New",
      submittedAt: new Date().toISOString(),
    };
    const draft = generateTrainerDraft(mockSubmission);
    setAiPreviewText(draft);
    setShowAiPreview(true);
  };

  return (
    <div className="space-y-6">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
          Ask Your Trainer
        </h2>
        <p className="text-brand-muted text-sm sm:text-base mt-1">
          There is no silly question when you are willing to learn and grow.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Form */}
        <div className="lg:col-span-8 bg-white p-6 sm:p-8 rounded-3xl border border-brand-line shadow-sm">
          <h3 className="text-xl font-black text-brand-ink mb-1">What&apos;s on your mind?</h3>
          <p className="text-brand-muted text-xs sm:text-sm mb-6">
            Tell us what you are finding difficult. Add context so your trainer can prepare targeted advice.
          </p>

          {errorMessage && (
            <div className="p-4 mb-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {submittedSuccess ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2 font-black text-base">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Question Submitted Successfully!</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">
                Thank you, <strong>{submittedSuccess.studentName}</strong>. Your question on{" "}
                <strong>{submittedSuccess.topic}</strong> has been logged in the portal. Your trainer has received it in the dashboard and will review it.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSubmittedSuccess(null)}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold text-xs hover:bg-emerald-800 transition-colors"
                >
                  Ask Another Question
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Student Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.studentName}
                    onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                    placeholder="e.g. Aditi Rao"
                    className="w-full px-4 py-3 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all"
                  />
                </div>

                {/* College Email */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                    College Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.collegeEmail}
                    onChange={(e) => setFormData({ ...formData, collegeEmail: e.target.value })}
                    placeholder="name@gcem.edu.in"
                    className="w-full px-4 py-3 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Department */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                    Department *
                  </label>
                  <select
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all"
                  >
                    <option value="">Select your department</option>
                    {activeDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Semester */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                    Semester *
                  </label>
                  <select
                    required
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all"
                  >
                    <option value="">Select semester</option>
                    {activeSemesters.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem} Semester
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Topic */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                  Choose a Soft-Skills Topic *
                </label>
                <select
                  required
                  value={formData.topic}
                  onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all"
                >
                  <option value="">Select a soft-skills area</option>
                  {activeTopics.map((topic) => (
                    <option key={topic.id} value={topic.name}>
                      {topic.icon} {topic.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Question Text */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                  Describe Your Question *
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.question}
                  onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                  placeholder="Example: I know the technical concepts, but during presentations or vivas my voice shakes and I forget key points. How can I practice to stay calm?"
                  className="w-full p-4 rounded-xl border border-brand-line bg-brand-background/40 focus:bg-white focus:border-brand-primary outline-none text-sm transition-all resize-y"
                />
                <span className="text-[11px] text-brand-muted block">
                  Include context (e.g., viva, seminar, placements) and what you have tried so far.
                </span>
              </div>

              {/* Privacy Notice Banner */}
              <div className="p-3.5 rounded-xl bg-brand-surfaceSoft border border-brand-line/70 text-brand-muted text-xs leading-relaxed flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-brand-ink">Privacy & Identity Note:</strong> Your name and college email are collected so your trainer can personalize their guidance. Never include passwords, financial records, or sensitive private documents.
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3.5 rounded-xl bg-brand-primary text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-all shadow-sm disabled:opacity-50"
                >
                  <Send className="w-4 h-4 text-brand-accent" />
                  <span>{isSubmitting ? "Submitting..." : "Submit Question to Trainer →"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerAiPreview}
                  className="px-5 py-3.5 rounded-xl border border-brand-line bg-white hover:bg-brand-secondary/40 text-brand-primary font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-brand-accent" />
                  <span>Preview AI Guidance Drill</span>
                </button>
              </div>
            </form>
          )}

          {/* AI Instant Preview Drawer/Box */}
          {showAiPreview && (
            <div className="mt-6 p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-brand-ink space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-brand-accent" />
                  <span>Instant AI Co-Pilot Recommendation (Based on GCEM Knowledge Base)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAiPreview(false)}
                  className="text-xs text-amber-800 font-bold hover:underline"
                >
                  Close
                </button>
              </div>
              <div className="text-xs leading-relaxed whitespace-pre-line bg-white p-4 rounded-xl border border-amber-200/60 max-h-72 overflow-y-auto">
                {aiPreviewText}
              </div>
              <div className="text-[11px] text-amber-800/80">
                💡 <em>Note: Submitting this form sends your question to your college trainer for human review.</em>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Guidance */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-brand-secondary text-brand-primary p-6 rounded-3xl space-y-4">
            <h4 className="font-black text-base tracking-tight flex items-center gap-2">
              <Info className="w-4 h-4" />
              <span>A little guidance before you ask</span>
            </h4>
            <ul className="text-xs space-y-2.5 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary mt-1.5 flex-shrink-0" />
                <span><strong>Be clear about the situation:</strong> Mention if this happens during viva, group discussions, or campus placements.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary mt-1.5 flex-shrink-0" />
                <span><strong>One main question at a time:</strong> Focus on one specific obstacle to receive structured, actionable drills.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary mt-1.5 flex-shrink-0" />
                <span><strong>Share what you have tried:</strong> Your trainer will build upon your existing effort.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary mt-1.5 flex-shrink-0" />
                <span><strong>Patient & respectful:</strong> Your trainer reviews each submission individually.</span>
              </li>
            </ul>
            <div className="pt-2 border-t border-brand-primary/15 text-[11px] leading-relaxed text-brand-primary/90 italic">
              &quot;Your question matters. The aim is never to judge you, but to help you practice and improve.&quot;
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-brand-line text-xs space-y-2">
            <div className="font-bold text-brand-ink flex items-center gap-1.5">
              <span>⚡ Fast Response Workflow</span>
            </div>
            <p className="text-brand-muted leading-relaxed">
              1. Your question is assigned to the trainer queue.<br />
              2. Practical action drills (STAR, 1-Minute drill, etc.) are prepared.<br />
              3. You receive targeted guidance directly to your inbox.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
