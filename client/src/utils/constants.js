export const BUZZER_CONFIG = [
  { 
    id: 0,
    emoji: '🔴',
    label: 'Red',
    bg: 'bg-red-600',
    hover: 'hover:bg-red-700',
    ring: 'ring-red-400',
    lightBg: 'bg-red-50'
  },
  { 
    id: 1,
    emoji: '🟠',
    label: 'Orange',
    bg: 'bg-orange-500',
    hover: 'hover:bg-orange-600',
    ring: 'ring-orange-400',
    lightBg: 'bg-orange-50'
  },
  { 
    id: 2,
    emoji: '🟡',
    label: 'Yellow',
    bg: 'bg-yellow-500',
    hover: 'hover:bg-yellow-600',
    ring: 'ring-yellow-400',
    lightBg: 'bg-yellow-50'
  },
  { 
    id: 3,
    emoji: '🔵',
    label: 'Blue',
    bg: 'bg-blue-600',
    hover: 'hover:bg-blue-700',
    ring: 'ring-blue-400',
    lightBg: 'bg-blue-50'
  },
  { 
    id: 4,
    emoji: '🟢',
    label: 'Green',
    bg: 'bg-green-600',
    hover: 'hover:bg-green-700',
    ring: 'ring-green-400',
    lightBg: 'bg-green-50'
  }
];

// Automatically detect the correct socket URL
// If accessing from network (e.g., 192.168.x.x), use that host
// Otherwise use localhost for development
export const SOCKET_URL = window.location.hostname === 'localhost' 
  ? 'http://localhost:3000'
  : `http://${window.location.hostname}:3000`;

