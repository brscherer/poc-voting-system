import { motion } from 'framer-motion';
import type { Candidate } from '../../lib/types';
import { formatVoteCount, calculatePercentage } from '../../lib/api';

interface CandidateCardProps {
  candidate: Candidate;
  rank: number;
  totalVotes: number;
}

export default function CandidateCard({ 
  candidate, 
  rank, 
  totalVotes 
}: CandidateCardProps) {
  const percentage = calculatePercentage(candidate.votes, totalVotes);
  const isLeading = rank === 1;

  const getRankColor = () => {
    switch (rank) {
      case 1:
        return 'bg-yellow-500 text-white';
      case 2:
        return 'bg-gray-400 text-white';
      case 3:
        return 'bg-orange-600 text-white';
      default:
        return 'bg-gray-200 text-gray-700';
    }
  };

  const getRankIcon = () => {
    if (rank <= 3) {
      return (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      );
    }
    return null;
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ 
        layout: { duration: 0.3, ease: 'easeInOut' },
        opacity: { duration: 0.2 }
      }}
      className={`
        bg-white rounded-lg shadow-md overflow-hidden
        ${isLeading ? 'ring-2 ring-blue-500' : ''}
      `}
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            {/* Rank Badge */}
            <div className={`
              flex items-center justify-center w-10 h-10 rounded-full font-bold
              ${getRankColor()}
            `}>
              {getRankIcon() || `#${rank}`}
            </div>

            {/* Candidate Info */}
            <div>
              <h3 className="text-xl font-bold text-gray-900">
                {candidate.name}
              </h3>
              {candidate.party && (
                <p className="text-sm text-gray-600">
                  {candidate.party}
                </p>
              )}
            </div>
          </div>

          {/* Vote Stats */}
          <div className="text-right">
            <div className="text-2xl font-bold text-gray-900">
              {formatVoteCount(candidate.votes)}
            </div>
            <div className="text-sm text-gray-600">
              votes
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="relative">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">
              Vote Share
            </span>
            <span className="text-sm font-bold text-blue-600">
              {percentage}%
            </span>
          </div>
          
          <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className={`
                h-full rounded-full
                ${isLeading 
                  ? 'bg-gradient-to-r from-blue-500 to-blue-600' 
                  : 'bg-gradient-to-r from-gray-400 to-gray-500'
                }
              `}
            />
          </div>
        </div>

        {/* Leading Indicator */}
        {isLeading && totalVotes > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M12 7a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0V8.414l-4.293 4.293a1 1 0 01-1.414 0L8 10.414l-4.293 4.293a1 1 0 01-1.414-1.414l5-5a1 1 0 011.414 0L11 10.586 14.586 7H12z" clipRule="evenodd" />
            </svg>
            Leading
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
