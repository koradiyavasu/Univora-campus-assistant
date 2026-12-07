import React, { useState } from 'react';
import api from '../../services/api';

interface FeedbackButtonsProps {
  messageId: string;
}

export const FeedbackButtons: React.FC<FeedbackButtonsProps> = ({ messageId }) => {
  const [submittedRating, setSubmittedRating] = useState<'Helpful' | 'Not helpful' | null>(null);
  const [showCommentBox, setShowCommentBox] = useState<boolean>(false);
  const [commentText, setCommentText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleVote = async (rating: 'Helpful' | 'Not helpful') => {
    if (rating === 'Not helpful') {
      setShowCommentBox(true);
      setSubmittedRating(rating);
      return;
    }

    try {
      setIsSubmitting(true);
      await api.post('/chat/feedback', {
        message_id: messageId,
        rating: 'Helpful',
      });
      setSubmittedRating('Helpful');
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/chat/feedback', {
        message_id: messageId,
        rating: 'Not helpful',
        comment: commentText.trim() || undefined,
      });
      setShowCommentBox(false);
    } catch (err) {
      console.error('Failed to submit feedback comment:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedRating && !showCommentBox) {
    return (
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
        <span>{submittedRating === 'Helpful' ? '👍' : '👎'}</span>
        <span>Thank you for your feedback!</span>
      </div>
    );
  }

  return (
    <div className="mt-2.5">
      {!showCommentBox ? (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="text-[11px]">Was this answer helpful?</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleVote('Helpful')}
              className="px-2 py-0.5 rounded-md hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-200 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>👍</span>
              <span>Helpful</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleVote('Not helpful')}
              className="px-2 py-0.5 rounded-md hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200/80 hover:border-rose-200 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>👎</span>
              <span>Not helpful</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCommentSubmit} className="space-y-2 max-w-sm mt-1 animate-in fade-in">
          <p className="text-[11px] font-semibold text-slate-700">
            What was missing or could be improved?
          </p>
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="e.g. Needs more details on exam dates..."
            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-teal-600 focus:bg-white text-slate-800 placeholder:text-slate-400"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-2.5 py-1 bg-teal-700 text-white rounded-md text-[11px] font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Sending...' : 'Send Feedback'}
            </button>
            <button
              type="button"
              onClick={() => setShowCommentBox(false)}
              className="px-2 py-1 text-slate-500 hover:text-slate-700 text-[11px] cursor-pointer"
            >
              Skip
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
