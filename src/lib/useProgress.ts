"use client";

import { useState, useEffect } from 'react';

export interface ProgressData {
  completedTopics: string[];
  activity: Record<string, number>; // date string "YYYY-MM-DD" -> count
  lastActivityDate: string | null;
  currentStreak: number;
  maxStreak: number;
}

const STORAGE_KEY = 'interview-forge-progress';

const getEmptyProgress = (): ProgressData => ({
  completedTopics: [],
  activity: {},
  lastActivityDate: null,
  currentStreak: 0,
  maxStreak: 0,
});

export function useProgress() {
  const [progress, setProgress] = useState<ProgressData>(getEmptyProgress());

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setProgress(parsed);
      } catch (e) {
        console.error("Failed to parse progress data", e);
      }
    }
  }, []);

  // Save to localStorage whenever progress changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [progress]);

  const toggleTopicCompletion = (topicPath: string) => {
    setProgress(prev => {
      const isCompleted = prev.completedTopics.includes(topicPath);
      let newCompletedTopics = [...prev.completedTopics];
      
      if (isCompleted) {
        newCompletedTopics = newCompletedTopics.filter(t => t !== topicPath);
      } else {
        newCompletedTopics.push(topicPath);
        // If completing, update activity and streak
        updateActivityAndStreak(prev);
      }

      return {
        ...prev,
        completedTopics: newCompletedTopics,
      };
    });
  };

  const updateActivityAndStreak = (prev: ProgressData) => {
    const today = new Date().toISOString().split('T')[0];
    const newActivity = { ...prev.activity };
    newActivity[today] = (newActivity[today] || 0) + 1;

    let newStreak = prev.currentStreak;
    const lastDate = prev.lastActivityDate;

    if (!lastDate) {
      newStreak = 1;
    } else {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      if (lastDate === today) {
        // Already active today, streak remains same
      } else if (lastDate === yesterdayStr) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }
    }

    return {
      ...prev,
      activity: newActivity,
      lastActivityDate: today,
      currentStreak: newStreak,
      maxStreak: Math.max(newStreak, prev.maxStreak),
    };
  };

  const isCompleted = (topicPath: string) => progress.completedTopics.includes(topicPath);

  return {
    progress,
    toggleTopicCompletion,
    isCompleted,
    updateActivity: () => setProgress(prev => updateActivityAndStreak(prev))
  };
}
