import { useState, useOptimistic, useTransition } from 'react';
import type { Candidate, VoteSubmission } from '../../lib/types';
import { apiClient, generateIdempotencyKey, getVoterId } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';

interface VotingPanelProps {
  electionId: string;
  candidates: Candidate[];
  hasVoted: boolean;
  onVoteSuccess: (candidateId: string) => void;
}

export default function VotingPanel({ 
  electionId, 
  candidates: initialCandidates,
  hasVoted: initialHasVoted,
  onVoteSuccess 
}: VotingPanelProps) {
  const [hasVoted, setHasVoted] = useState(initialHasVoted);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // React 19 useOptimistic for immediate UI feedback
  const [optimisticCandidates, addOptimisticVote] = useOptimistic(
    initialCandidates,
    (state, candidateId: string) => {
      return state.map(c => 
        c.id === candidateId 
          ? { ...c, votes: c.votes + 1 }
          : c
      );
    }
  );

  const handleVote = async (candidateId: string) => {
    if (hasVoted || isPending) return;

    setSelectedCandidate(candidateId);
    setError(null);

    // Optimistically update the UI
    addOptimisticVote(candidateId);

    // Submit vote to backend
    startTransition(async () => {
      try {
        const vote: VoteSubmission = {
          electionId,
          candidateId,
          voterId: getVoterId(),
          idempotencyKey: generateIdempotencyKey()
        };

        const response = await apiClient.submitVote(vote);

        if (response.success) {
          setHasVoted(true);
          onVoteSuccess(candidateId);
        } else if (response.alreadyVoted) {
          setError('You have already voted in this election');
          setHasVoted(true);
        } else {
          throw new Error(response.message || 'Vote submission failed');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to submit vote');
        setSelectedCandidate(null);
        // Optimistic update will be automatically reverted by React
      }
    });
  };

  const handleConfirmVote = async () => {
    if (!selectedCandidate) return;
    await handleVote(selectedCandidate);
  };

  if (hasVoted) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-green-50 border-2 border-green-500 rounded-lg p-6 text-center"
      >
        <div className="flex items-center justify-center mb-4">
          <svg 
            className="w-16 h-16 text-green-500" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" 
            />
          </svg>
        </div>
        <h3 className="text-2xl font-bold text-green-700 mb-2">
          Vote Recorded!
        </h3>
        <p className="text-green-600">
          Thank you for participating in this election.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
        <p className="text-blue-700 font-medium">
          Select a candidate to cast your vote
        </p>
      </div>

      {error && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-50 border-l-4 border-red-500 p-4 rounded"
        >
          <p className="text-red-700">{error}</p>
        </motion.div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {optimisticCandidates.map((candidate, index) => (
            <motion.button
              key={candidate.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => !isPending && handleVote(candidate.id)}
              disabled={isPending}
              className={`
                relative p-6 rounded-lg border-2 transition-all duration-200
                ${selectedCandidate === candidate.id
                  ? 'border-blue-500 bg-blue-50 shadow-lg scale-105'
                  : 'border-gray-300 bg-white hover:border-blue-300 hover:shadow-md'
                }
                ${isPending ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              {candidate.photoUrl && (
                <img
                  src={candidate.photoUrl}
                  alt={candidate.name}
                  className="w-20 h-20 rounded-full mx-auto mb-3 object-cover"
                />
              )}
              
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                {candidate.name}
              </h3>
              
              {candidate.party && (
                <p className="text-sm text-gray-600 mb-3">
                  {candidate.party}
                </p>
              )}

              {selectedCandidate === candidate.id && isPending && (
                <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 rounded-lg">
                  <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-2"></div>
                    <p className="text-sm text-blue-600 font-medium">Submitting vote...</p>
                  </div>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-gray-200">
                <span className="text-2xl font-bold text-blue-600">
                  Vote
                </span>
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      <div className="text-center text-sm text-gray-600">
        <p>
          <strong>Note:</strong> You can only vote once. Your vote is final and cannot be changed.
        </p>
      </div>
    </div>
  );
}