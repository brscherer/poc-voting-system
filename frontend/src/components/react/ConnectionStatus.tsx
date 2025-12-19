import { motion } from 'framer-motion';

interface ConnectionStatusProps {
  isConnected: boolean;
  connectionType: string | null;
}

export default function ConnectionStatus({ 
  isConnected, 
  connectionType 
}: ConnectionStatusProps) {
  const getConnectionIcon = () => {
    if (!isConnected) {
      return (
        <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></div>
      );
    }

    return (
      <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
    );
  };

  const getConnectionLabel = () => {
    if (!isConnected) return 'Reconnecting...';
    
    switch (connectionType) {
      case 'sse':
        return 'Live updates (SSE)';
      case 'websocket':
        return 'Live updates (WebSocket)';
      case 'polling':
        return 'Live updates (Polling)';
      default:
        return 'Connected';
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`
        inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium
        ${isConnected 
          ? 'bg-green-50 text-green-700 border border-green-200' 
          : 'bg-red-50 text-red-700 border border-red-200'
        }
      `}
    >
      {getConnectionIcon()}
      <span>{getConnectionLabel()}</span>
    </motion.div>
  );
}
