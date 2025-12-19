import express from 'express';
import cors from 'cors';
import Redis from 'ioredis';

const app = express();
app.use(cors());
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL || 'redis://redis:6379');

const election = {
  id: '1',
  title: '2024 Presidential Election',
  description: 'Vote for the next President of the United States',
  startDate: new Date(Date.now() - 86400000).toISOString(),
  endDate: new Date(Date.now() + 86400000 * 7).toISOString(),
  status: 'active',
  candidates: [
    { id: '1', name: 'Alice Johnson', party: 'Progressive Party', votes: 1247, photoUrl: null },
    { id: '2', name: 'Bob Smith', party: 'Conservative Alliance', votes: 1189, photoUrl: null },
    { id: '3', name: 'Carol Williams', party: 'Green Future', votes: 892, photoUrl: null },
    { id: '4', name: 'David Brown', party: 'Independent', votes: 654, photoUrl: null }
  ],
  totalVotes: 3982
};

const votes = new Map();

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/elections', (req, res) => res.json([election]));

app.get('/elections/:id', async (req, res) => {
  const cached = await redis.get(`election:${req.params.id}`);
  if (cached) return res.json(JSON.parse(cached));
  await redis.setex(`election:${req.params.id}`, 1, JSON.stringify(election));
  res.json(election);
});

app.post('/votes', async (req, res) => {
  const { electionId, candidateId, voterId, idempotencyKey } = req.body;
  
  if (!electionId || !candidateId || !voterId) {
    return res.status(400).json({ success: false, error: 'Missing fields' });
  }
  
  const voteKey = `${voterId}:${electionId}`;
  if (votes.has(voteKey)) {
    return res.status(409).json({ success: false, alreadyVoted: true });
  }
  
  votes.set(voteKey, candidateId);
  
  const candidate = election.candidates.find(c => c.id === candidateId);
  if (candidate) {
    candidate.votes++;
    election.totalVotes++;
    
    await redis.setex(`election:${electionId}`, 1, JSON.stringify(election));
    await redis.publish(`election:${electionId}`, JSON.stringify({
      type: 'VOTE_UPDATE',
      data: {
        electionId,
        candidates: election.candidates.map(c => ({ id: c.id, votes: c.votes })),
        totalVotes: election.totalVotes,
        timestamp: new Date().toISOString()
      }
    }));
  }
  
  res.json({ success: true, message: 'Vote recorded' });
});

app.get('/elections/:electionId/voters/:voterId/status', (req, res) => {
  const { electionId, voterId } = req.params;
  const hasVoted = votes.has(`${voterId}:${electionId}`);
  res.json({ hasVoted });
});

app.listen(3000, () => console.log('✅ API running on http://localhost:3000'));
