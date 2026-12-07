/**
 * Core TypeScript definitions for Univora Smart Campus Assistant.
 */

export type UserRole = 'System Admin' | 'Knowledge Admin';

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: string;
}

export type DocumentStatus = 'Ready' | 'Processing' | 'Deactivated' | 'Failed';

export interface CircularDocument {
  id: string;
  title: string;
  category: string;
  effective_from: string;
  status: DocumentStatus;
  chunks_count: number;
  file_format: string;
  error_message?: string | null;
}

export interface OverviewMetrics {
  active_documents: number;
  searchable_chunks: number;
  questions_this_week: number;
  unanswered_rate_percentage: number;
}

export interface RecentProcessingItem {
  document_name: string;
  status: 'Ready' | 'Processing' | 'No text found';
  when: string;
}

export interface NeedsAttentionSummary {
  failed_extractions_count: number;
  expiring_soon_count: number;
  unanswered_questions_count: number;
}

