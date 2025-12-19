import { useState, useEffect, useRef } from 'react';
import { RealtimeConnection } from '../../lib/RealtimeConnection';
import { apiClient, formatVoteCount, calculatePercentage } from '../../lib/api';
import type { Candidate } from '../../lib/types';
import { motion, AnimatePresence } from 'framer-motion';
import ConnectionStatus from './ConnectionStatus';
import CandidateCard from './CandidateCard';

interface RealtimeResultsProps {
  electionId: string;
  initialCandidates?: Candidate[];
}

export default function RealtimeResults({ 
  electionId,
  initialCandidates = []
}: RealtimeResultsProps) {
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [totalVotes, setTotalVotes] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionType, setConnectionType] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState(true);
  
  const connectionRef = useRef<RealtimeConnection | null>(null);
  const updateQueueRef = useRef<any[]>([]);
  const processingRef = useRef(false);

  useEffect(() => {
    const sseUrl = apiClient.getSSEUrl(electionId);
    const wsUrl = apiClient.getWebSocketUrl(electionId);
    
    const connection = new RealtimeConnection(electionId, sseUrl, wsUrl);
    connectionRef.current = connection;

    // Connection events
    connection.on('connected', ({ type }) => {
      console.log('Connected via:', type);
      setIsConnected(true);
      setConnectionType(type);
    });

    connection.on('disconnected', () => {
      console.log('Disconnected');
      setIsConnected(false);
    });

    connection.on('error', ({ message }) => {
      console.error('Connection error:', message);
    });

    connection.on('reconnecting', ({ attempt, maxAttempts }) => {
      console.log(`Reconnecting... (${attempt}/${maxAttempts})`);
    });

    // Data events
    connection.on('initialState', (data) => {
      console.log('Received initial state:', data);
      setCandidates(data.candidates);
      setTotalVotes(data.totalVotes);
      setLastUpdated(new Date(data.timestamp));
      setIsLoading(false);
    });

    connection.on('voteUpdate', (data) => {
      // Queue updates to avoid overwhelming React
      updateQueueRef.current.push(data);
      processUpdateQueue();
    });

    connection.on('electionClosed', (data) => {
      console.log('Election closed:', data);
      setCandidates(data.finalResults);
      // Could show a modal or notification here
    });

    // Cleanup
    return () => {
      connection.disconnect();
    };
  }, [electionId]);

  // Process queued updates with throttling
  const processUpdateQueue = () => {
    if (processingRef.current || updateQueueRef.current.length === 0) {
      return;
    }

    processingRef.current = true;

    // Use requestAnimationFrame for smooth 60fps updates
    requestAnimationFrame(() => {
      const updates = updateQueueRef.current;
      updateQueueRef.current = [];

      if (updates.length > 0) {
        // Use the most recent update
        const latestUpdate = updates[updates.length - 1];
        
        setCandidates(prevCandidates => {
          const updatedCandidates = prevCandidates.map(candidate => {
            const update = latestUpdate.candidates.find(
              (c: any) => c.id === candidate.id
            );
            return update ? { ...candidate, votes: update.votes } : candidate;
          });
          return updatedCandidates;
        });

        setTotalVotes(latestUpdate.totalVotes);
        setLastUpdated(new Date(latestUpdate.timestamp));
      }

      processingRef.current = false;

      // Process remaining updates
      if (updateQueueRef.current.length > 0) {
        setTimeout(processUpdateQueue, 16); // ~60fps
      }
    });
  };

  // Sort candidates by votes (descending)
  const sortedCandidates = [...candidates].sort((a, b) => b.votes - a.votes);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading results...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      <ConnectionStatus 
        isConnected={isConnected}
        connectionType={connectionType}
      />

      {/* Results Header */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-3xl font-bold text-gray-900">
            Live Results
          </h2>
          <div className="text-right">
            <div className="text-4xl font-bold text-blue-600">
              {formatVoteCount(totalVotes)}
            </div>
            <div className="text-sm text-gray-600">
              Total Votes
            </div>
          </div>
        </div>

        <div className="flex items-center text-sm text-gray-600">
          <svg 
            className="w-4 h-4 mr-2 animate-pulse text-green-500" 
            fill="currentColor" 
            viewBox="0 0 20 20"
          >
            <circle cx="10" cy="10" r="8" />
          </svg>
          <span>
            Last updated: {lastUpdated.toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Candidate Results */}
      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {sortedCandidates.map((candidate, index) => (
            <CandidateCard
              key={candidate.id}
              candidate={candidate}
              rank={index + 1}
              totalVotes={totalVotes}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Refresh Notice */}
      {!isConnected && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded"
        >
          <div className="flex items-center">
            <svg 
              className="w-5 h-5 text-yellow-500 mr-3" 
              fill="currentColor" 
              viewBox="0 0 20 20"
            >
              <path 
                fillRule="evenodd" 
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" 
                clipRule="evenodd" 
              />
            </svg>
            <p className="text-yellow-700 font-medium">
              Connection lost. Attempting to reconnect...
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}