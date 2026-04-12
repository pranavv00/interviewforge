"use client";

import { useState, useEffect, useCallback } from "react";
import { Zap, Timer, Trophy, RotateCcw, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Question {
  id: number;
  question: string;
  options: string[];
  answer: number;
  category: string;
}

const QUESTIONS: Question[] = [
  {
    id: 1,
    question: "What is the time complexity of searching an element in a balanced BST?",
    options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
    answer: 1,
    category: "DSA"
  },
  {
    id: 2,
    question: "Which data structure is used for BFS of a graph?",
    options: ["Stack", "Queue", "Priority Queue", "Linked List"],
    answer: 1,
    category: "DSA"
  },
  {
    id: 3,
    question: "What does 'use strict' do in JavaScript?",
    options: ["Ignores errors", "Enforces stricter parsing and error handling", "Speeds up code", "Allows global variables"],
    answer: 1,
    category: "JavaScript"
  },
  {
    id: 4,
    question: "Which of the following is not a primitive type in Java?",
    options: ["int", "boolean", "String", "double"],
    answer: 2,
    category: "Java"
  },
  {
    id: 5,
    question: "What is the space complexity of a recursive DFS?",
    options: ["O(1)", "O(n)", "O(log n)", "O(h) where h is height"],
    answer: 3,
    category: "DSA"
  },
  {
    id: 6,
    question: "In CSS, what does 'flex-shrink: 0' do?",
    options: ["Prevents item from growing", "Prevents item from shrinking", "Sets item width to 0", "Makes item invisible"],
    answer: 1,
    category: "Frontend"
  },
  {
    id: 7,
    question: "What is the time complexity of Merge Sort?",
    options: ["O(n)", "O(n^2)", "O(log n)", "O(n log n)"],
    answer: 3,
    category: "DSA"
  },
  {
    id: 8,
    question: "Which keyword is used to prevent method overriding in Java?",
    options: ["static", "final", "private", "protected"],
    answer: 1,
    category: "Java"
  }
];

export default function ArenaPage() {
  const [gameState, setGameState] = useState<"idle" | "playing" | "finished">("idle");
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const startGame = () => {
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
    const correct = idx === QUESTIONS[currentQuestionIdx].answer;
    setIsCorrect(correct);
    if (correct) setScore(score + 10);

    setTimeout(() => {
      if (currentQuestionIdx < QUESTIONS.length - 1) {
        setCurrentQuestionIdx(currentQuestionIdx + 1);
        setSelectedOption(null);
        setIsCorrect(null);
      } else {
        finishGame();
      }
    }, 1000);
  };

  return (
    <div className="max-w-3xl mx-auto pt-10">
      <AnimatePresence mode="wait">
        {gameState === "idle" && (
          <motion.div
            key="idle"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center space-y-8"
          >
            <div className="w-20 h-20 bg-amber-500/10 text-amber-500 rounded-3xl flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(245,158,11,0.2)]">
              <Zap className="w-10 h-10 fill-amber-500" />
            </div>
            <div className="space-y-4">
              <h1 className="text-5xl font-extrabold text-white">The Arena</h1>
              <p className="text-neutral-400 text-lg max-w-md mx-auto">
                Test your knowledge in the high-speed MCQ round. You have 60 seconds to solve as many as you can.
              </p>
            </div>
            <button
              onClick={startGame}
              className="px-12 py-4 bg-white text-black font-bold rounded-2xl hover:bg-neutral-200 transition-all shadow-xl"
            >
              Start Speed Round
            </button>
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
            <div className="flex items-center justify-between bg-neutral-900 p-4 rounded-2xl border border-neutral-800">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "flex items-center gap-2 px-3 py-1 rounded-full text-sm font-bold",
                  timeLeft < 10 ? "bg-red-500/20 text-red-400" : "bg-neutral-800 text-neutral-300"
                )}>
                  <Timer className={cn("w-4 h-4", timeLeft < 10 && "animate-pulse")} />
                  {timeLeft}s
                </div>
                <div className="text-sm font-medium text-neutral-500">
                  Question <span className="text-white">{currentQuestionIdx + 1}</span> / {QUESTIONS.length}
                </div>
              </div>
              <div className="text-xl font-bold text-amber-500">
                Score: {score}
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-3xl shadow-2xl relative overflow-hidden">
               <div className="absolute top-0 left-0 h-1 bg-amber-500/50 transition-all duration-300" style={{ width: `${(currentQuestionIdx / QUESTIONS.length) * 100}%` }} />
               
               <span className="inline-block px-2 py-1 rounded-md bg-neutral-800 text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-4">
                 {QUESTIONS[currentQuestionIdx].category}
               </span>
               <h2 className="text-2xl font-bold text-white mb-8 leading-snug">
                 {QUESTIONS[currentQuestionIdx].question}
               </h2>

               <div className="grid grid-cols-1 gap-3">
                 {QUESTIONS[currentQuestionIdx].options.map((option, idx) => (
                   <button
                    key={idx}
                    disabled={selectedOption !== null}
                    onClick={() => handleOptionSelect(idx)}
                    className={cn(
                      "group flex items-center justify-between p-5 rounded-xl border text-left transition-all",
                      selectedOption === null 
                        ? "bg-neutral-800 border-neutral-700 hover:border-neutral-500 hover:bg-neutral-700" 
                        : selectedOption === idx
                          ? isCorrect 
                            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400" 
                            : "bg-red-500/20 border-red-500/50 text-red-400"
                          : idx === QUESTIONS[currentQuestionIdx].answer && selectedOption !== null
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                            : "bg-neutral-900 border-neutral-800 text-neutral-600"
                    )}
                   >
                     <span className="font-medium">{option}</span>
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
            className="text-center space-y-10"
          >
            <div className="space-y-4">
              <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 to-amber-600 rounded-full flex items-center justify-center mx-auto shadow-[0_0_50px_rgba(251,191,36,0.3)]">
                <Trophy className="w-12 h-12 text-black" />
              </div>
              <h1 className="text-5xl font-black text-white">Challenger Finished!</h1>
              <p className="text-neutral-400 text-xl font-medium">You scored <span className="text-amber-500 text-2xl font-black">{score}</span> points.</p>
            </div>

            <div className="max-w-md mx-auto p-6 rounded-3xl bg-neutral-900 border border-neutral-800">
              <h3 className="font-bold text-white mb-4">Performance Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-black/50 border border-neutral-800">
                  <div className="text-neutral-500 text-xs uppercase font-bold tracking-widest mb-1">Accuracy</div>
                  <div className="text-2xl font-bold text-white">{Math.round((score / (QUESTIONS.length * 10)) * 100)}%</div>
                </div>
                <div className="p-4 rounded-2xl bg-black/50 border border-neutral-800">
                  <div className="text-neutral-500 text-xs uppercase font-bold tracking-widest mb-1">Time Used</div>
                  <div className="text-2xl font-bold text-white">{60 - timeLeft}s</div>
                </div>
              </div>
            </div>

            <button
              onClick={startGame}
              className="flex items-center gap-2 px-10 py-4 bg-white text-black font-bold rounded-2xl hover:bg-neutral-200 transition-all mx-auto"
            >
              <RotateCcw className="w-5 h-5" />
              Try Again
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
