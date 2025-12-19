
const API_BASE_URL = import.meta.env.PUBLIC_API_URL || 'https://api.voting.example.com';

export class APIClient {
  private baseUrl: string;
  private authToken: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    this.loadAuthToken();
  }

  private loadAuthToken(): void {
    if (typeof window !== 'undefined') {
      this.authToken = localStorage.getItem('auth_token');
    }
  }

  setAuthToken(token: string): void {
    this.authToken = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
    }
  }

  clearAuthToken(): void {
    this.authToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ 
        message: response.statusText 
      }));
      throw new Error(error.message || 'API request failed');
    }

    return response.json();
  }

  // Election endpoints
  async getElection(electionId: string): Promise<Election> {
    return this.request<Election>(`/elections/${electionId}`);
  }

  async getActiveElections(): Promise<Election[]> {
    return this.request<Election[]>('/elections?status=active');
  }

  // Vote endpoints
  async submitVote(vote: VoteSubmission): Promise<VoteResponse> {
    return this.request<VoteResponse>('/votes', {
      method: 'POST',
      body: JSON.stringify(vote)
    });
  }

  async checkIfVoted(electionId: string, voterId: string): Promise<boolean> {
    try {
      const response = await this.request<{ hasVoted: boolean }>(
        `/elections/${electionId}/voters/${voterId}/status`
      );
      return response.hasVoted;
    } catch {
      return false;
    }
  }

  // Real-time endpoints
  getSSEUrl(electionId: string): string {
    return `${this.baseUrl}/stream/election/${electionId}`;
  }

  getWebSocketUrl(electionId: string): string {
    const wsProtocol = this.baseUrl.startsWith('https') ? 'wss' : 'ws';
    const url = this.baseUrl.replace(/^https?:\/\//, '');
    return `${wsProtocol}://${url}/realtime/election/${electionId}`;
  }

  // Authentication endpoints
  async login(email: string, password: string): Promise<{ token: string; userId: string }> {
    const response = await this.request<{ token: string; userId: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setAuthToken(response.token);
    return response;
  }

  async logout(): Promise<void> {
    await this.request('/auth/logout', { method: 'POST' });
    this.clearAuthToken();
  }

  async getCurrentUser(): Promise<{ id: string; email: string; name: string }> {
    return this.request('/auth/me');
  }
}

// Singleton instance
export const apiClient = new APIClient();

// ============================================
// Utility Functions
// ============================================

export function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

export function formatVoteCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}K`;
  }
  return count.toString();
}

export function calculatePercentage(votes: number, total: number): string {
  if (total === 0) return '0.00';
  return ((votes / total) * 100).toFixed(2);
}

export function getVoterId(): string {
  if (typeof window === 'undefined') return '';
  
  let voterId = localStorage.getItem('voter_id');
  if (!voterId) {
    voterId = `voter_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    localStorage.setItem('voter_id', voterId);
  }
  return voterId;
}