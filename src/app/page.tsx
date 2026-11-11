"use client";

import React, { useState, useEffect } from "react";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { TopicsSection } from "../components/TopicsSection";
import { AskSection } from "../components/AskSection";
import { LearningSection } from "../components/LearningSection";
import { TrainerDashboard } from "../components/TrainerDashboard";
import { StudentDashboard } from "../components/StudentDashboard";
import { Footer } from "../components/Footer";
import {
  QuestionSubmission,
  TopicItem,
  LearningModule,
  DEFAULT_TOPICS,
  DEFAULT_LEARNING_MODULES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_SEMESTERS,
} from "../data/knowledge";
import { getStoredQuestions } from "../lib/storage";
import {
  subscribeToQuestions,
  subscribeToTopics,
  subscribeToLearningModules,
  subscribeToAcademicMeta,
} from "../lib/firestore";
import { useAuth } from "../context/AuthContext";
import { ShieldAlert } from "lucide-react";

export default function HomePage() {
  const { isTrainer } = useAuth();
  const [activePanel, setActivePanel] = useState<string>("home");
  const [questions, setQuestions] = useState<QuestionSubmission[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>(DEFAULT_TOPICS);
  const [modules, setModules] = useState<LearningModule[]>(DEFAULT_LEARNING_MODULES);
  const [academicMeta, setAcademicMeta] = useState<{ departments: string[]; semesters: string[] }>({
    departments: Array.from(DEFAULT_DEPARTMENTS),
    semesters: Array.from(DEFAULT_SEMESTERS),
  });
  const [selectedTopicForAsk, setSelectedTopicForAsk] = useState<string>("");

  useEffect(() => {
    const requestedPanel = new URLSearchParams(window.location.search).get("panel");
    const validPanels = new Set([
      "home",
      "ask",
      "topics",
      "learn",
      "student-dashboard",
      "admin",
    ]);
    if (requestedPanel && validPanels.has(requestedPanel)) {
      setActivePanel(requestedPanel);
    }

    // Fast initial load from local cache
    const loaded = getStoredQuestions();
    setQuestions(loaded);

    // Live subscription to Firebase Firestore
    const unsubQuestions = subscribeToQuestions((firestoreQuestions) => {
      setQuestions(firestoreQuestions || []);
    });

    const unsubTopics = subscribeToTopics((firestoreTopics) => {
      if (firestoreTopics && firestoreTopics.length > 0) {
        setTopics(firestoreTopics);
      }
    });

    const unsubModules = subscribeToLearningModules((firestoreModules) => {
      if (firestoreModules && firestoreModules.length > 0) {
        setModules(firestoreModules);
      }
    });

    const unsubAcademic = subscribeToAcademicMeta((meta) => {
      if (meta && meta.departments && meta.semesters) {
        setAcademicMeta(meta);
      }
    });

    return () => {
      unsubQuestions();
      unsubTopics();
      unsubModules();
      unsubAcademic();
    };
  }, []);

  const handleTopicSelect = (topicName: string) => {
    setSelectedTopicForAsk(topicName);
    setActivePanel("ask");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleQuestionSubmitted = (newQ: QuestionSubmission) => {
    setQuestions((prev) => [newQ, ...prev]);
  };

  const pendingCount = questions.filter(
    (q) => q.status === "New" || q.status === "In review"
  ).length;

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden flex flex-col bg-brand-background text-brand-ink">
      <Header
        activePanel={activePanel}
        setActivePanel={(panel) => {
          setActivePanel(panel);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        pendingQuestionsCount={pendingCount}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-8 pb-10 sm:pb-12">
        {/* PANEL: HOME */}
        {activePanel === "home" && (
          <div className="space-y-12 sm:space-y-16 animate-fadeIn">
            {/* Hero */}
            <Hero
              onAskClick={() => {
                setSelectedTopicForAsk("");
                setActivePanel("ask");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onExploreClick={() => {
                setActivePanel("topics");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />

            {/* Featured Improvement Areas */}
            <TopicsSection
              topics={topics}
              onSelectTopic={handleTopicSelect}
              featuredOnly={true}
            />

            {/* How It Works Section */}
            <section className="space-y-6">
              <div className="section-head">
                <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
                  How It Works
                </h2>
                <p className="text-brand-muted text-sm sm:text-base mt-1">
                  A simple, pressure-free path from doubt to confidence.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-secondary text-brand-primary font-black flex items-center justify-center text-sm">
                    01
                  </div>
                  <h3 className="font-extrabold text-brand-ink text-lg tracking-tight">
                    Ask
                  </h3>
                  <p className="text-brand-muted text-xs sm:text-sm leading-relaxed">
                    Share your question with your department and semester context. No hesitation, no judgment.
                  </p>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-secondary text-brand-primary font-black flex items-center justify-center text-sm">
                    02
                  </div>
                  <h3 className="font-extrabold text-brand-ink text-lg tracking-tight">
                    Get Guidance
                  </h3>
                  <p className="text-brand-muted text-xs sm:text-sm leading-relaxed">
                    Your trainer reviews your query and prepares a structured, practical drill (STAR, 1-min practice, etc.).
                  </p>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-secondary text-brand-primary font-black flex items-center justify-center text-sm">
                    03
                  </div>
                  <h3 className="font-extrabold text-brand-ink text-lg tracking-tight">
                    Practise
                  </h3>
                  <p className="text-brand-muted text-xs sm:text-sm leading-relaxed">
                    Apply the techniques in classroom vivas, seminars, or placement interviews and watch your confidence grow.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* PANEL: ASK */}
        {activePanel === "ask" && (
          <div className="animate-fadeIn">
            <AskSection
              initialTopic={selectedTopicForAsk}
              onSubmitted={handleQuestionSubmitted}
              topics={topics}
              departments={academicMeta.departments}
              semesters={academicMeta.semesters}
            />
          </div>
        )}

        {/* PANEL: TOPICS */}
        {activePanel === "topics" && (
          <div className="animate-fadeIn">
            <TopicsSection
              topics={topics}
              onSelectTopic={handleTopicSelect}
            />
          </div>
        )}

        {/* PANEL: LEARN */}
        {activePanel === "learn" && (
          <div className="animate-fadeIn">
            <LearningSection modules={modules} />
          </div>
        )}

        {/* PANEL: STUDENT DASHBOARD */}
        {activePanel === "student-dashboard" && (
          <div className="animate-fadeIn">
            <StudentDashboard
              questions={questions}
              onQuestionsChange={(updated) => setQuestions(updated)}
              onNavigateToAsk={() => {
                setSelectedTopicForAsk("");
                setActivePanel("ask");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        )}

        {/* PANEL: ADMIN / TRAINER DASHBOARD */}
        {activePanel === "admin" && (
          <div className="animate-fadeIn">
            {isTrainer ? (
              <TrainerDashboard
                questions={questions}
                onQuestionsChange={(updated) => setQuestions(updated)}
              />
            ) : (
              <div className="bg-white p-8 sm:p-12 rounded-3xl border border-brand-line text-center max-w-lg mx-auto space-y-4 shadow-sm my-12">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-black text-brand-ink">Trainer Authorization Required</h3>
                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
                  The Trainer Dashboard is strictly reserved for verified GCEM soft-skills trainers. Please sign in using your authorized trainer Google account.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActivePanel("home")}
                    className="px-5 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-bold hover:bg-brand-primary/90 transition-all"
                  >
                    Return to Home
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
