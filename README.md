# Voting System

## Running the System

### Start Backend Services:
```bash
docker-compose up -d
```

### Start Frontend:
```bash
cd frontend
npm run dev
```

### Access the Application:
- Frontend: http://localhost:4321
- Backend API: http://localhost:3000
- SSE Server: http://localhost:8080

## Stopping the System

```bash
docker-compose down
```

## Viewing Logs

```bash
docker-compose logs -f
```

## Reset Everything

```bash
docker-compose down -v
docker-compose up --build -d
```
