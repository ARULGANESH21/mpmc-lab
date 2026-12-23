import { useCallback, useEffect, useState } from 'react';
import {
  ActivityEntry,
  DownloadedRecordEntry,
  ExperimentRecordMeta,
  LabProgressState,
  ModuleId,
  StudentDetails
} from '../types/lab';
import { ALL_EXPERIMENTS } from '../data/experiments';
import { getExperimentCoverage, getGlobalNextTask, getModuleCoverage, getOverallCoverage } from '../utils/taskCoverage';

const STORAGE_KEY = 'virtual_mpmc_lab_progress_v1';

const DEFAULT_STATE: LabProgressState = {
  profile: {
    studentName: '',
    registerNumber: '',
    department: 'Mechatronics Engineering',
    yearSemester: 'II Year / IV Semester',
    collegeName: 'Department of Mechatronics Engineering · MPMC Laboratory (II/IV Sem)'
  },
  learnedExperiments: {},
  completedExperiments: {},
  executedExperiments: {},
  vivaScores: {},
  assessmentScores: {},
  recordMeta: {},
  savedCode: {},
  downloadedRecords: [],
  recentActivities: [
    {
      id: 'init-1',
      timestamp: new Date().toLocaleDateString(),
      moduleId: 'general',
      label: 'Lab Environment Initialized',
      detail: '45 experiments loaded across 8051, 8086, and Arduino Uno R3.'
    }
  ]
};

function loadState(): LabProgressState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<LabProgressState>;
    const rawProfile: Partial<StudentDetails> = parsed.profile ?? {};
    const migratedProfile: StudentDetails = {
      ...DEFAULT_STATE.profile,
      ...rawProfile,
      department:
        !rawProfile.department || rawProfile.department === 'Electronics and Communication Engineering'
          ? DEFAULT_STATE.profile.department
          : rawProfile.department,
      yearSemester:
        !rawProfile.yearSemester || rawProfile.yearSemester === 'III Year / V Semester'
          ? DEFAULT_STATE.profile.yearSemester
          : rawProfile.yearSemester,
      collegeName:
        !rawProfile.collegeName ||
        rawProfile.collegeName === 'Department of ECE · Microprocessor & Microcontroller Laboratory'
          ? DEFAULT_STATE.profile.collegeName
          : rawProfile.collegeName
    };
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: migratedProfile,
      learnedExperiments: parsed.learnedExperiments ?? {},
      completedExperiments: parsed.completedExperiments ?? {},
      executedExperiments: parsed.executedExperiments ?? {},
      vivaScores: parsed.vivaScores ?? {},
      assessmentScores: parsed.assessmentScores ?? {},
      recordMeta: parsed.recordMeta ?? {},
      savedCode: parsed.savedCode ?? {},
      downloadedRecords: parsed.downloadedRecords ?? [],
      recentActivities: parsed.recentActivities ?? DEFAULT_STATE.recentActivities
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useLabProgress() {
  const [state, setState] = useState<LabProgressState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota fallback
    }
  }, [state]);

  const logActivity = useCallback((moduleId: ModuleId | 'general', label: string, detail: string) => {
    const entry: ActivityEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
      moduleId,
      label,
      detail
    };
    setState((prev) => ({
      ...prev,
      recentActivities: [entry, ...prev.recentActivities].slice(0, 20)
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<StudentDetails>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch }
    }));
  }, []);

  const updateRecordMeta = useCallback((expId: string, patch: Partial<ExperimentRecordMeta>) => {
    setState((prev) => ({
      ...prev,
      recordMeta: {
        ...prev.recordMeta,
        [expId]: {
          experimentNumber: prev.recordMeta[expId]?.experimentNumber ?? expId,
          experimentDate: prev.recordMeta[expId]?.experimentDate ?? new Date().toISOString().slice(0, 10),
          ...patch
        }
      }
    }));
  }, []);

  const saveCode = useCallback((expId: string, code: string) => {
    setState((prev) => ({
      ...prev,
      savedCode: { ...prev.savedCode, [expId]: code }
    }));
  }, []);

  const markLearned = useCallback((expId: string, moduleId: ModuleId, title: string) => {
    setState((prev) => {
      if (prev.learnedExperiments?.[expId]) return prev;
      return {
        ...prev,
        learnedExperiments: { ...(prev.learnedExperiments ?? {}), [expId]: true },
        recentActivities: [
          {
            id: `${Date.now()}-learn`,
            timestamp: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
            moduleId,
            label: `Completed Guide: ${title}`,
            detail: `Learning guide marked complete — ${moduleId.toUpperCase()} trainer unlocked (+20% task coverage).`
          },
          ...prev.recentActivities
        ].slice(0, 20)
      };
    });
  }, []);

  const markExecuted = useCallback((expId: string, moduleId: ModuleId, title: string) => {
    setState((prev) => {
      const already = prev.executedExperiments[expId];
      const nextActivities = already
        ? prev.recentActivities
        : [
            {
              id: `${Date.now()}-exec`,
              timestamp: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
              moduleId,
              label: `Executed ${title}`,
              detail: `${moduleId.toUpperCase()} simulation completed.`
            },
            ...prev.recentActivities
          ].slice(0, 20);
      return {
        ...prev,
        executedExperiments: { ...prev.executedExperiments, [expId]: true },
        completedExperiments: { ...prev.completedExperiments, [expId]: true },
        recentActivities: nextActivities
      };
    });
  }, []);

  const recordVivaScore = useCallback((expId: string, moduleId: ModuleId, title: string, score: number) => {
    setState((prev) => {
      const best = Math.max(prev.vivaScores[expId] ?? -1, score);
      return {
        ...prev,
        vivaScores: { ...prev.vivaScores, [expId]: best },
        recentActivities: [
          {
            id: `${Date.now()}-viva`,
            timestamp: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
            moduleId,
            label: `Viva: ${title}`,
            detail: `Scored ${score}/15 (Best: ${best}/15).`
          },
          ...prev.recentActivities
        ].slice(0, 20)
      };
    });
  }, []);

  const recordAssessmentScore = useCallback((expId: string, moduleId: ModuleId, title: string, score: number) => {
    setState((prev) => {
      const best = Math.max(prev.assessmentScores[expId] ?? -1, score);
      return {
        ...prev,
        assessmentScores: { ...prev.assessmentScores, [expId]: best },
        completedExperiments: { ...prev.completedExperiments, [expId]: true },
        recentActivities: [
          {
            id: `${Date.now()}-quiz`,
            timestamp: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
            moduleId,
            label: `Assessment: ${title}`,
            detail: `Scored ${score}/10 (Best: ${best}/10).`
          },
          ...prev.recentActivities
        ].slice(0, 20)
      };
    });
  }, []);

  const addDownloadedRecord = useCallback((expId: string, moduleId: ModuleId, title: string) => {
    const entry: DownloadedRecordEntry = {
      id: `${Date.now()}-pdf`,
      experimentId: expId,
      experimentTitle: title,
      moduleId,
      downloadedAt: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
      format: 'PDF'
    };
    setState((prev) => ({
      ...prev,
      downloadedRecords: [entry, ...prev.downloadedRecords].slice(0, 40),
      recentActivities: [
        {
          id: `${Date.now()}-rec`,
          timestamp: entry.downloadedAt,
          moduleId,
          label: `PDF Record Downloaded`,
          detail: `${title} exported as academic PDF.`
        },
        ...prev.recentActivities
      ].slice(0, 20)
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setState(DEFAULT_STATE);
  }, []);

  const totalExperiments = ALL_EXPERIMENTS.length;
  const completedCount = ALL_EXPERIMENTS.filter((e) => state.completedExperiments[e.id]).length;
  const pendingCount = totalExperiments - completedCount;
  const overallPercent = Math.round((completedCount / Math.max(totalExperiments, 1)) * 100);

  const assessmentEntries = Object.values(state.assessmentScores);
  const avgAssessmentPct =
    assessmentEntries.length > 0
      ? Math.round((assessmentEntries.reduce((a, b) => a + b, 0) / (assessmentEntries.length * 10)) * 100)
      : 0;

  const vivaEntries = Object.values(state.vivaScores);
  const avgVivaPct =
    vivaEntries.length > 0
      ? Math.round((vivaEntries.reduce((a, b) => a + b, 0) / (vivaEntries.length * 15)) * 100)
      : 0;

  const getModuleStats = useCallback(
    (moduleId: ModuleId) => {
      const exps = ALL_EXPERIMENTS.filter((e) => e.moduleId === moduleId);
      const done = exps.filter((e) => state.completedExperiments[e.id]).length;
      return { total: exps.length, completed: done, percent: Math.round((done / Math.max(exps.length, 1)) * 100) };
    },
    [state.completedExperiments]
  );

  const overallCoverage = getOverallCoverage(state);
  const globalNextTask = getGlobalNextTask(state);
  const getModuleCoverageStats = useCallback(
    (moduleId: ModuleId) => getModuleCoverage(moduleId, state),
    [state]
  );
  const getExpCoverage = useCallback(
    (expId: string) => getExperimentCoverage(expId, state),
    [state]
  );

  return {
    state,
    totalExperiments,
    completedCount,
    pendingCount,
    overallPercent,
    overallCoverage,
    globalNextTask,
    avgAssessmentPct,
    avgVivaPct,
    getModuleStats,
    getModuleCoverageStats,
    getExpCoverage,
    updateProfile,
    updateRecordMeta,
    saveCode,
    markLearned,
    markExecuted,
    recordVivaScore,
    recordAssessmentScore,
    addDownloadedRecord,
    logActivity,
    resetProgress
  };
}
