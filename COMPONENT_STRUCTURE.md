# Quiz Master - Component Structure

## 📁 Project Structure

```
client/src/
├── components/                 # Reusable components
│   ├── BuzzerButton.jsx       # Buzz-style button (circle/rectangle)
│   ├── PlayerCard.jsx         # Player display card
│   ├── QuestionDisplay.jsx    # Question with answers (TV)
│   ├── AnswerOption.jsx       # Single answer option
│   ├── Leaderboard.jsx        # Leaderboard (list/podium)
│   ├── GameHeader.jsx         # Player screen header
│   └── QRCodeCard.jsx         # QR code display
│
├── hooks/
│   └── useSocket.js           # Socket.IO connection hook
│
├── pages/                      # Main pages
│   ├── Join.jsx               # Player join screen
│   ├── Play.jsx               # Player buzzer interface
│   ├── Display.jsx            # TV display screen
│   └── Admin.jsx              # Admin control panel
│
├── utils/
│   └── constants.js           # Buzzer config & shared constants
│
└── App.jsx                     # Router setup
```

## 🎮 Three Main Interfaces

### 1. Player Screen (`/play`)
- **Purpose**: Mobile buzzer controller
- **Components Used**:
  - `BuzzerButton` (circle variant for red, rectangle for others)
  - `GameHeader` (shows name, score, status)
- **Features**:
  - Big red circular button
  - 4 rectangular colored buttons (orange, yellow, blue, green)
  - Real-time feedback (correct/wrong)
  - Score tracking

### 2. TV Display (`/display`)
- **Purpose**: Large screen for audience
- **Components Used**:
  - `QuestionDisplay` (TV variant)
  - `Leaderboard` (list/podium variants)
  - `AnswerOption` (TV variant)
- **Features**:
  - Large, readable fonts
  - Question with colored answer options
  - Reveal answer animation
  - Leaderboard with podium
  - Game over celebration

### 3. Admin Dashboard (`/admin`)
- **Purpose**: Desktop control panel
- **Components Used**:
  - `QRCodeCard`
  - `AnswerOption` (admin variant)
  - `PlayerCard` (default/podium variants)
- **Features**:
  - QR code for player joining
  - Game controls (start, next, reveal, leaderboard)
  - Live player answer tracking
  - See who chose each answer
  - Statistics (player count, answer count)

## 🎨 Buzzer Configuration

All buzzer colors and styles are centralized in `utils/constants.js`:

```javascript
BUZZER_CONFIG = [
  { id: 0, emoji: '🔴', label: 'Red', bg: 'bg-red-600', ... },
  { id: 1, emoji: '🟠', label: 'Orange', ... },
  { id: 2, emoji: '🟡', label: 'Yellow', ... },
  { id: 3, emoji: '🔵', label: 'Blue', ... },
  { id: 4, emoji: '🟢', label: 'Green', ... }
]
```

To change buzzer colors/styles, just edit this file!

## 🔌 Socket Events

### Client → Server
- `player:join` - Player connects with name
- `player:answer` - Player submits answer
- `admin:nextQuestion` - Admin advances game
- `display:reveal` - Admin reveals answer on TV
- `display:leaderboard` - Admin shows leaderboard on TV

### Server → Client
- `game:joined` - Confirm player joined
- `question:new` - Broadcast new question
- `answer:received` - Confirm answer + correctness
- `players:update` - Updated player list
- `display:reveal` - Trigger answer reveal on TV
- `display:leaderboard` - Switch TV to leaderboard
- `game:over` - Game finished with final scores

## 🚀 How to Run

**Terminal 1 - Backend:**
```bash
cd server
npm start
```

**Terminal 2 - Frontend:**
```bash
cd client
npm run dev
```

## 🌐 Access URLs

- **Admin Panel**: http://localhost:5173/admin
- **TV Display**: http://localhost:5173/display
- **Player Join**: http://localhost:5173/join (scan QR code)
- **Backend API**: http://localhost:3000

## 🎯 Game Flow

1. Open `/admin` on desktop
2. Open `/display` on TV/projector (fullscreen)
3. Players scan QR code → `/join` → enter name → `/play`
4. Admin clicks "Start Game"
5. Question appears on TV and player phones
6. Players tap buzzer buttons
7. Admin sees who answered what
8. Admin can "Reveal Answer" on TV
9. Admin clicks "Next Question"
10. Repeat until all questions done
11. Final leaderboard with podium

## 🔧 Customization

### Change Number of Questions
Edit `server/gameQuestions.js` - add/remove questions

### Change Scoring
Edit `server/server.js` line 78:
```javascript
player.score += 10; // Change point value
```

### Change Colors/Styles
Edit `client/src/utils/constants.js` - modify `BUZZER_CONFIG`

### Add Timer
Add countdown in `QuestionDisplay.jsx` component

## ✨ Key Features

- ✅ No database needed (in-memory)
- ✅ Real-time with Socket.IO
- ✅ Mobile-optimized player interface
- ✅ TV-optimized display screen
- ✅ QR code for easy joining
- ✅ Modular component architecture
- ✅ Buzz-style controller layout
- ✅ Live answer tracking
- ✅ Reveal answer control
- ✅ Leaderboard with podium

Enjoy your Christmas quiz! 🎄🎮

