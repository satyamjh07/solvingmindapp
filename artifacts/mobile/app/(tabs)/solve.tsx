import React, { useState } from "react";

import { ExamSelectionScreen } from "@/components/solve/ExamSelectionScreen";
import { FilterScreen, FilterState } from "@/components/solve/FilterScreen";
import { ModeSelectionScreen } from "@/components/solve/ModeSelectionScreen";
import { QuestionSolverScreen } from "@/components/solve/QuestionSolverScreen";

type Screen = "mode" | "exam" | "filter" | "solving";

export default function SolveScreen() {
  const [screen, setScreen] = useState<Screen>("mode");
  const [selectedExam, setSelectedExam] = useState<string>("jee_mains");
  const [filters, setFilters] = useState<FilterState | null>(null);

  if (screen === "solving" && filters) {
    return (
      <QuestionSolverScreen
        filters={filters}
        exam={selectedExam}
        onBack={() => setScreen("filter")}
      />
    );
  }

  if (screen === "filter") {
    return (
      <FilterScreen
        exam={selectedExam}
        onBack={() => setScreen("exam")}
        onStartSolving={(f) => {
          setFilters(f);
          setScreen("solving");
        }}
      />
    );
  }

  if (screen === "exam") {
    return (
      <ExamSelectionScreen
        onBack={() => setScreen("mode")}
        onSelectExam={(exam) => {
          setSelectedExam(exam);
          setScreen("filter");
        }}
      />
    );
  }

  return (
    <ModeSelectionScreen
      onSelectPYQ={() => setScreen("exam")}
    />
  );
}
