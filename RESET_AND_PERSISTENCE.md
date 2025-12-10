# Reset & Persistence Features

## ✅ Features Implemented

### 1. Game Reset Button

**Location**: Admin panel header (top right)

**Functionality**:
- Red "🔄 Reset Game" button
- Confirms before resetting (prevents accidental clicks)
- Clears all game state:
  - All team scores
  - Current round
  - Current question
  - Game progress
- Broadcasts reset to all connected clients
- Clears localStorage on all devices

**Usage**:
1. Click "🔄 Reset Game" in admin panel
2. Confirm the reset prompt
3. All players, TV display, and admin reset to initial state

---

### 2. State Persistence (Refresh Protection)

#### Admin Panel
**Persisted Data**:
- Current round type
- Game started status
- Current question number

**Behavior**:
- Refreshing admin page preserves round state
- Can continue managing game after refresh
- localStorage key: `adminGameState`

#### Player/Team
**Persisted Data**:
- Team ID
- Current score

**Behavior**:
- Refreshing player page preserves score
- Player remains in game with same ID
- Can continue answering after refresh
- localStorage key: `playerGameState`

#### TV Display
**Behavior**:
- Receives all updates via Socket.IO
- Refreshing returns to waiting screen
- Reconnects automatically to receive next update

---

## 🔧 Technical Implementation

### Backend (`server/`)

**New Socket Events**:
```javascript
// Client → Server
socket.emit('admin:resetGame')  // Admin triggers reset

// Server → All Clients
socket.emit('game:reset')       // Broadcast reset to everyone
```

**New GameState Methods**:
```javascript
gameState.reset()               // Clear all game data
gameState.getState()            // Get current state for backup
gameState.restoreState(state)   // Restore from backup
```

### Frontend (`client/src/pages/`)

**Admin.jsx**:
- Reset button in header
- Saves state to localStorage on changes
- Restores state on mount
- Confirms before reset

**Play.jsx**:
- Saves team ID and score to localStorage
- Restores on mount
- Clears on reset event

**Display.jsx**:
- Resets to waiting screen on reset event
- No persistence needed (receives updates)

---

## 📋 localStorage Keys

| Key | Stored By | Data |
|-----|-----------|------|
| `adminGameState` | Admin panel | `{ currentRound, gameStarted, questionNumber }` |
| `playerGameState` | Player screen | `{ teamId, score }` |
| `playerName` | Join screen | `"Team Name"` |

---

## 🎮 User Flows

### Normal Refresh (No Reset)

**Admin refreshes**:
1. Admin reloads page
2. State restored from localStorage
3. Can continue managing game
4. Teams unaffected

**Player refreshes**:
1. Player reloads page
2. Score restored from localStorage
3. Team ID preserved
4. Rejoins with same identity
5. Can continue playing

### Reset Flow

**Admin clicks reset**:
1. Confirmation dialog appears
2. Admin confirms
3. Server clears all game state
4. Server broadcasts `game:reset` event
5. All clients receive event:
   - Admin: Clears state, returns to round selection
   - Players: Scores reset to 0, returns to waiting
   - Display: Returns to welcome screen
6. All localStorage cleared
7. Fresh game ready to start

---

## 🛡️ Edge Cases Handled

1. **Player disconnects and reconnects**:
   - Rejoins with same team name
   - Server recognizes existing team
   - Score preserved on server

2. **Admin closes browser during game**:
   - Other admin can open admin panel
   - State recovered from localStorage
   - Can continue game

3. **Power loss/crash**:
   - Server state lost (in-memory)
   - Clients have partial state in localStorage
   - Use reset button to sync everyone

4. **Multiple browser tabs**:
   - Each tab shares localStorage
   - Last update wins
   - Better to use single admin tab

---

## 🚀 Future Enhancements

**Could add**:
- Server-side persistence (database/file)
- Automatic state backups every N seconds
- Game history/replay
- Export scores to CSV
- Undo last action
- Pause/resume game

---

## 🧪 Testing Reset & Persistence

### Test Reset:
1. Start a game with multiple teams
2. Play a few questions
3. Click "🔄 Reset Game" in admin
4. Confirm
5. Verify all scores = 0
6. Verify all screens reset
7. Verify can start new game

### Test Persistence:
1. Start a game
2. Play a few questions
3. **Admin**: Refresh page → Should show current round
4. **Player**: Refresh page → Should keep score
5. **Display**: Refresh page → Returns to waiting (OK)
6. Continue game normally

### Test Combined:
1. Play game with refreshes
2. Use reset button
3. Verify localStorage cleared
4. Start fresh game
5. Verify no old state remains

---

## 📝 Notes

- **In-memory only**: Server state is lost on server restart
- **localStorage limits**: ~5-10MB per domain (plenty for this app)
- **No authentication**: Anyone can access admin panel
- **Single game instance**: Only one game can run at a time
- **LAN only**: Designed for local network use

For production use, consider:
- Authentication/passwords
- Database persistence
- Multiple concurrent games
- Cloud deployment

