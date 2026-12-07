import React from 'react';
import { MetricCard } from '../common/MetricCard';

export interface DailyVolumePoint {
  date: string;
  total_questions: number;
  unanswered_count: number;
}

export interface ConversationAnalyticsSummary {
  total_questions_7d: number;
  answered_with_sources_pct: number;
  helpful_rating_pct: number;
  no_source_count_7d: number;
  daily_volume?: {
    date: string;
    total_questions: number;
    unanswered_count: number;
  }[];
}

interface ConversationMetricsProps {
  analytics: ConversationAnalyticsSummary | null;
  isLoading: boolean;
}

export const ConversationMetrics: React.FC<ConversationMetricsProps> = ({
  analytics,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs animate-pulse flex flex-col justify-between"
          >
            <div className="h-4 bg-slate-200 rounded w-1/2"></div>
            <div className="h-7 bg-slate-200 rounded w-1/3"></div>
            <div className="h-3 bg-slate-100 rounded w-3/4"></div>
          </div>
        ))}
      </div>
    );
  }

  const totalQuestions = analytics?.total_questions_7d ?? 0;
  const answeredPct = analytics?.answered_with_sources_pct ?? 100.0;
  const helpfulPct = analytics?.helpful_rating_pct ?? 0.0;
  const noSourceCount = analytics?.no_source_count_7d ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Questions Asked */}
      <MetricCard
        title="Total Inquiries (7d)"
        value={totalQuestions}
        subtitle="Last 7 calendar days"
        trendText="+12% from last week"
        isPositiveTrend={true}
        icon={
          <svg className="w-5 h-5 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
            />
          </svg>
        }
      />

      {/* 2. Answered with Sources % */}
      <MetricCard
        title="Grounded with Sources"
        value={`${answeredPct}%`}
        subtitle="Zero-hallucination rate"
        trendText={answeredPct >= 90 ? "Optimal grounding" : "Needs attention"}
        isPositiveTrend={answeredPct >= 80}
        icon={
          <svg className="w-5 h-5 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
            />
          </svg>
        }
      />

      {/* 3. Helpful Rating % */}
      <MetricCard
        title="Helpful Feedback"
        value={helpfulPct > 0 ? `${helpfulPct}%` : 'N/A'}
        subtitle={helpfulPct > 0 ? "Positive student rating" : "No ratings yet"}
        trendText={helpfulPct >= 85 ? "High satisfaction" : "Collecting reviews"}
        isPositiveTrend={helpfulPct >= 75}
        icon={
          <svg className="w-5 h-5 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"
            />
          </svg>
        }
      />

      {/* 4. Missing Source Knowledge Gaps */}
      <MetricCard
        title="Knowledge Gaps"
        value={noSourceCount}
        subtitle="Unanswered student queries"
        trendText={noSourceCount === 0 ? "No circular gaps" : "Needs notice upload"}
        isPositiveTrend={noSourceCount === 0}
        icon={
          <svg className="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        }
      />
    </div>
  );
};
