"use client";

import React, { useEffect, useState } from "react";
import { Header } from "../../components/Header";
import { Footer } from "../../components/Footer";
import { StudentMapperView } from "../../components/StudentMapperView";
import { useAuth } from "../../context/AuthContext";
import { subscribeToQuestions } from "../../lib/firestore";

export default function MapperPage() {
  const { isTrainer } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!isTrainer) {
      setPendingCount(0);
      return;
    }
    const unsub = subscribeToQuestions((questions) => {
      const pending = questions.filter(
        (q) => q.status === "New" || q.status === "In review"
      ).length;
      setPendingCount(pending);
    });
    return () => unsub();
  }, [isTrainer]);

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden flex flex-col bg-brand-background text-brand-ink">
      <Header
        activePanel="mapper"
        setActivePanel={() => {}}
        pendingQuestionsCount={pendingCount}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-8 pb-10 sm:pb-12">
        <div className="animate-fadeIn">
          <StudentMapperView />
        </div>
      </main>

      <Footer />
    </div>
  );
}

