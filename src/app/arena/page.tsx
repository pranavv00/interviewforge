"use client";

import { useState, useEffect, useCallback } from "react";
import { Zap, Timer, Trophy, RotateCcw, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { ARENA_QUESTIONS, type Question } from "@/data/arena-questions";

const TOTAL_QUESTIONS_PER_ROUND = 15;

export default function ArenaPage() {
  const [gameState, setGameState] = useState<"idle" | "playing" | "finished">("idle");
  const [view, setView] = useState<"categories" | "languages">("categories");
  const [selectedTopic, setSelectedTopic] = useState<{ category: string; subCategory?: string } | null>(null);
  const [currentQuestions, setCurrentQuestions] = useState<Question[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const startGame = (category: string, subCategory?: string) => {
    // Filter questions
    let filtered = ARENA_QUESTIONS.filter(q => q.category === category);
    if (subCategory) {
      filtered = filtered.filter(q => q.subCategory === subCategory);
    }

    // Shuffle and pick 15
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, TOTAL_QUESTIONS_PER_ROUND);

    setCurrentQuestions(selected);
    setSelectedTopic({ category, subCategory });
    setGameState("playing");
    setCurrentQuestionIdx(0);
    setScore(0);
    setTimeLeft(60);
    setSelectedOption(null);
    setIsCorrect(null);
  };

  const finishGame = useCallback(() => {
    setGameState("finished");
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameState === "playing" && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      finishGame();
    }
    return () => clearInterval(timer);
  }, [gameState, timeLeft, finishGame]);

  const handleOptionSelect = (idx: number) => {
    if (selectedOption !== null) return;

    setSelectedOption(idx);
    const correct = idx === currentQuestions[currentQuestionIdx].answer;
    setIsCorrect(correct);
    if (correct) setScore(score + 10);

    setTimeout(() => {
      if (currentQuestionIdx < currentQuestions.length - 1) {
        setCurrentQuestionIdx(currentQuestionIdx + 1);
        setSelectedOption(null);
        setIsCorrect(null);
      } else {
        finishGame();
      }
    }, 1000);
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-10">
      <AnimatePresence mode="wait">
        {gameState === "idle" && (
          <motion.div
            key="idle"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center space-y-8"
          >
            <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(245,158,11,0.2)]">
              <Zap className="w-8 h-8 fill-amber-500" />
            </div>

            <div className="space-y-2">
              <h1 className="text-4xl sm:text-5xl font-extrabold text-white">The Arena</h1>
              <p className="text-neutral-400 text-sm sm:text-base max-w-md mx-auto">
                Select a topic to start your 60-second speed round.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
              {view === "categories" ? (
                <>
                  <CategoryCard
                    title="DSA"
                    description="Arrays, Graphs, Trees & More"
                    onClick={() => startGame("DSA")}
                  />
                  <CategoryCard
                    title="System Design"
                    description="Scaling, LB, DBs & Architecture"
                    onClick={() => startGame("System Design")}
                  />
                  <CategoryCard
                    title="Languages"
                    description="JS, Java, C++ & More"
                    onClick={() => setView("languages")}
                  />
                </>
              ) : (
                <>
                  <CategoryCard
                    title="JavaScript"
                    description="Closures, Async & Engines"
                    onClick={() => startGame("Languages", "JavaScript")}
                  />
                  <CategoryCard
                    title="Java"
                    description="JVM, OOP & Multi-threading"
                    onClick={() => startGame("Languages", "Java")}
                  />
                  <CategoryCard
                    title="C++"
                    description="Pointers, STL & Memory"
                    onClick={() => startGame("Languages", "C++")}
                  />
                  <div className="sm:col-span-3 pt-4">
                    <button
                      onClick={() => setView("categories")}
                      className="text-neutral-500 hover:text-white transition-colors flex items-center gap-2 mx-auto font-medium"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Back to Categories
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}

        {gameState === "playing" && (
          <motion.div
            key="playing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="space-y-8"
          >
            <div className="flex items-center justify-between bg-neutral-900 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-800 mx-4 sm:mx-0">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className={cn(
                  "flex items-center gap-2 px-2.5 py-1 rounded-full text-xs sm:text-sm font-bold",
                  timeLeft < 10 ? "bg-red-500/20 text-red-400" : "bg-neutral-800 text-neutral-300"
                )}>
                  <Timer className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4", timeLeft < 10 && "animate-pulse")} />
                  {timeLeft}s
                </div>
                <div className="text-[11px] sm:text-sm font-medium text-neutral-500">
                  Question <span className="text-white">{currentQuestionIdx + 1}</span> / {currentQuestions.length}
                </div>
              </div>
              <div className="text-lg sm:text-xl font-bold text-amber-500">
                Score: {score}
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 p-6 sm:p-8 rounded-[24px] sm:rounded-3xl shadow-2xl relative overflow-hidden mx-4 sm:mx-0">
              <div className="absolute top-0 left-0 h-1 bg-amber-500/50 transition-all duration-300" style={{ width: `${(currentQuestionIdx / currentQuestions.length) * 100}%` }} />

              <span className="inline-block px-2 py-1 rounded-md bg-neutral-800 text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-4">
                {currentQuestions[currentQuestionIdx].category} {currentQuestions[currentQuestionIdx].subCategory && `- ${currentQuestions[currentQuestionIdx].subCategory}`}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-6 sm:mb-8 leading-snug">
                {currentQuestions[currentQuestionIdx].question}
              </h2>

              <div className="grid grid-cols-1 gap-3">
                {currentQuestions[currentQuestionIdx].options.map((option, idx) => (
                  <button
                    key={idx}
                    disabled={selectedOption !== null}
                    onClick={() => handleOptionSelect(idx)}
                    className={cn(
                      "group flex items-center justify-between p-4 sm:p-5 rounded-xl border text-left transition-all",
                      selectedOption === null
                        ? "bg-neutral-800 border-neutral-700 hover:border-neutral-500 hover:bg-neutral-700"
                        : selectedOption === idx
                          ? isCorrect
                            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                            : "bg-red-500/20 border-red-500/50 text-red-400"
                          : idx === currentQuestions[currentQuestionIdx].answer && selectedOption !== null
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                            : "bg-neutral-900 border-neutral-800 text-neutral-600"
                    )}
                  >
                    <span className="font-medium text-sm sm:text-base">{option}</span>
                    {selectedOption === idx && (
                      isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {gameState === "finished" && (
          <motion.div
            key="finished"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8 sm:space-y-10 px-4"
          >
            <div className="space-y-4">
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-yellow-400 to-amber-600 rounded-full flex items-center justify-center mx-auto shadow-[0_0_50px_rgba(251,191,36,0.3)]">
                <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-black" />
              </div>
            </div>

            <button
              onClick={() => {
                setGameState("idle");
                setView("categories");
              }}
              className="flex items-center gap-2 px-10 py-4 bg-white text-black font-bold rounded-2xl hover:bg-neutral-200 transition-all mx-auto"
            >
              <RotateCcw className="w-5 h-5" />
              Reset & Try Again
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CategoryCard({ title, description, onClick }: { title: string; description: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group bg-neutral-900 border border-neutral-800 p-6 rounded-2xl text-left hover:border-amber-500/50 transition-all hover:shadow-[0_0_30px_rgba(245,158,11,0.1)]"
    >
      <h3 className="text-lg font-bold text-white group-hover:text-amber-500 transition-colors mb-2">{title}</h3>
      <p className="text-neutral-500 text-xs leading-relaxed">{description}</p>
    </button>
  );
}
