import express from 'express';
import cors from 'cors';
import Redis from 'ioredis';

const app = express();
app.use(cors());

const redis = new Redis(process.env.REDIS_URL || 'redis://redis:6379');

app.get('/stream/election/:electionId', async (req, res) => {
  const { electionId } = req.params;
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.write(': connected\n\n');
  
  try {
    const response = await fetch(`http://api:3000/elections/${electionId}`);
    const data = await response.json();
    
    res.write(`event: initialState\n`);
    res.write(`data: ${JSON.stringify({
      electionId,
      candidates: data.candidates,
      totalVotes: data.totalVotes,
      timestamp: new Date().toISOString()
    })}\n\n`);
  } catch (err) {
    console.error('Error fetching initial state:', err);
  }
  
  const subscriber = redis.duplicate();
  await subscriber.subscribe(`election:${electionId}`);
  
  subscriber.on('message', (ch, msg) => {
    const data = JSON.parse(msg);
    res.write(`event: voteUpdate\n`);
    res.write(`data: ${JSON.stringify(data.data)}\n\n`);
  });
  
  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);
  
  req.on('close', () => {
    clearInterval(heartbeat);
    subscriber.unsubscribe();
    subscriber.quit();
  });
});

app.listen(8080, () => console.log('✅ SSE Server on http://localhost:8080'));
