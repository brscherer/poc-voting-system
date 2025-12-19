export interface Candidate {
  id: string;
  name: string;
  party?: string;
  photoUrl?: string;
  votes: number;
}

export interface Election {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: 'upcoming' | 'active' | 'closed';
  candidates: Candidate[];
  totalVotes: number;
  allowedVoters?: number;
}

export interface VoteUpdateMessage {
  type: 'VOTE_UPDATE';
  data: {
    electionId: string;
    candidates: Array<{ id: string; votes: number }>;
    totalVotes: number;
    timestamp: string;
  };
}

export interface InitialStateMessage {
  type: 'INITIAL_STATE';
  data: {
    electionId: string;
    candidates: Candidate[];
    totalVotes: number;
    timestamp: string;
  };
}

export interface ElectionClosedMessage {
  type: 'ELECTION_CLOSED';
  data: {
    electionId: string;
    finalResults: Candidate[];
    timestamp: string;
  };
}

export type RealtimeMessage = 
  | VoteUpdateMessage 
  | InitialStateMessage 
  | ElectionClosedMessage;

export interface VoteSubmission {
  electionId: string;
  candidateId: string;
  voterId: string;
  idempotencyKey: string;
}

export interface VoteResponse {
  success: boolean;
  message: string;
  alreadyVoted?: boolean;
  election?: Election;
}

export interface ConnectionState {
  isConnected: boolean;
  connectionType: 'websocket' | 'sse' | 'polling' | null;
  reconnectAttempts: number;
  lastError?: string;
}