"use client";

import React, { useState, useEffect } from "react";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { TopicsSection } from "../components/TopicsSection";
import { AskSection } from "../components/AskSection";
import { LearningSection } from "../components/LearningSection";
import { TrainerDashboard } from "../components/TrainerDashboard";
import { Footer } from "../components/Footer";
import { QuestionSubmission } from "../data/knowledge";
import { getStoredQuestions } from "../lib/storage";
import { subscribeToQuestions } from "../lib/firestore";

export default function HomePage() {
  const [activePanel, setActivePanel] = useState<string>("home");
  const [questions, setQuestions] = useState<QuestionSubmission[]>([]);
  const [selectedTopicForAsk, setSelectedTopicForAsk] = useState<string>("");

  useEffect(() => {
    // Fast initial load from local cache
    const loaded = getStoredQuestions();
    setQuestions(loaded);

    // Live subscription to Firebase Firestore
    const unsubscribe = subscribeToQuestions((firestoreQuestions) => {
      if (firestoreQuestions && firestoreQuestions.length > 0) {
        setQuestions(firestoreQuestions);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleTopicSelect = (topicName: string) => {
    setSelectedTopicForAsk(topicName);
    setActivePanel("ask");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleQuestionSubmitted = (newQ: QuestionSubmission) => {
    setQuestions((prev) => [newQ, ...prev]);
  };

  const newCount = questions.filter((q) => q.status === "New").length;

  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-ink">
      <Header
        activePanel={activePanel}
        setActivePanel={(panel) => {
          setActivePanel(panel);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        newQuestionsCount={newCount}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-12">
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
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

                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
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

                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-brand-line shadow-sm space-y-3">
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
            />
          </div>
        )}

        {/* PANEL: TOPICS */}
        {activePanel === "topics" && (
          <div className="animate-fadeIn">
            <TopicsSection onSelectTopic={handleTopicSelect} />
          </div>
        )}

        {/* PANEL: LEARN */}
        {activePanel === "learn" && (
          <div className="animate-fadeIn">
            <LearningSection />
          </div>
        )}

        {/* PANEL: ADMIN / TRAINER DASHBOARD */}
        {activePanel === "admin" && (
          <div className="animate-fadeIn">
            <TrainerDashboard
              questions={questions}
              onQuestionsChange={(updated) => setQuestions(updated)}
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
