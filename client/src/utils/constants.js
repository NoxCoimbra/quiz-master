export const BUZZER_CONFIG = [
  { 
    id:1,
    label: 'A',
    backgroundColor: 'bg-blue-600',
    borderColor: 'border-blue-600'
  },
  { 
    id: 2,
    label: 'B',
    backgroundColor: 'bg-orange-600',
    borderColor: 'border-orange-600'
  },
  { 
    id: 3,
    label: 'C',
    backgroundColor: 'bg-green-600',
    borderColor: 'border-green-600'
  },
  { 
    id: 4,
    label: 'D',
    backgroundColor: 'bg-yellow-600',
    borderColor: 'border-yellow-600'
  }
];

// Automatically detect the correct socket URL
// If accessing from network (e.g., 192.168.x.x), use that host
// Otherwise use localhost for development
export const SOCKET_URL = window.location.hostname === 'localhost' 
  ? 'http://localhost:3000'
  : `http://${window.location.hostname}:3000`;

