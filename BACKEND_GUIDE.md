# Quiz Master - Backend Architecture Guide

## 📚 Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Game Flow](#game-flow)
4. [Adding a New Round](#adding-a-new-round)
5. [Server Structure](#server-structure)
6. [Round Types](#round-types)
7. [Troubleshooting](#troubleshooting)
8. [Common Modifications](#common-modifications)

---

## Overview

Quiz Master is a real-time multiplayer quiz game built with:
- **Backend**: Node.js + Socket.IO
- **Frontend**: React + Vite
- **Real-time Communication**: WebSocket (Socket.IO)

The game supports multiple round types, each with unique mechanics and scoring systems.

---

## Architecture

### High-Level Structure

```
Client (React)           Server (Node.js)
     │                        │
     │   Socket.IO Events     │
     ├────────────────────────┤
     │                        │
     │  player:join           │──> playerHandlers.js
     │  player:answer         │──> Round Classes
     │  admin:startRound      │──> adminHandlers.js
     │  admin:nextQuestion    │──> RoundManager
     │                        │
     └────────────────────────┘
```

### Key Components

#### 1. **server.js**
- Entry point for the server
- Sets up Socket.IO connection
- Registers all handlers

#### 2. **gameState.js**
- Central state management
- Tracks teams, scores, current round
- Provides getters/setters for game data

#### 3. **RoundManager (services/RoundManager.js)**
- Factory pattern for creating round instances
- Routes questions to appropriate round classes
- Handles round lifecycle (start, next question, complete)

#### 4. **Round Classes (rounds/)**
- Each round type has its own class
- Contains round-specific logic
- Methods: `start()`, `getNextQuestion()`, `processAnswer()`, `getRoundSummary()`

#### 5. **Handlers (handlers/)**
- Socket event handlers
- One file per feature area (player, admin, category, etc.)
- Registered in `handlers/index.js`

#### 6. **Questions (questions/)**
- Question data for each round
- Exported as JavaScript arrays/objects

---

## Game Flow

### 1. Game Initialization

```
Admin clicks "Start Round" (e.g., "Warmup")
    ↓
admin:startRound event → adminHandlers.js
    ↓
RoundManager.startRound(roundType)
    ↓
Creates round instance (e.g., new WarmupRound(config))
    ↓
round.start() → initializes round state
    ↓
Emits round:started to all clients
```

### 2. Question Flow

```
Admin clicks "Next Question"
    ↓
admin:nextQuestion event → adminHandlers.js
    ↓
RoundManager.getNextQuestion()
    ↓
round.getNextQuestion() → returns question data
    ↓
Emits question:new to all clients
    ↓
Starts timer (if round has time limit)
```

### 3. Answer Flow

```
Player clicks answer button
    ↓
player:answer event → playerHandlers.js
    ↓
RoundManager.processAnswer(teamId, answer)
    ↓
round.processAnswer(teamId, answer)
    ↓
Updates team score in gameState
    ↓
Emits answer:received back to player
    ↓
Updates teams:update to all clients
```

### 4. Timer Expiration

```
Timer runs out (adminHandlers.js setTimeout)
    ↓
Processes unanswered players (round-specific)
    ↓
Emits answer:reveal with correct answer
    ↓
For streak round: auto-advances to next question
For others: admin manually advances
```

---

## Adding a New Round

Follow these steps to add a new round type:

### Step 1: Create Question File

**File**: `server/questions/yourround.js`

```javascript
const yourRoundQuestions = [
  {
    question: "What is 2+2?",
    options: ["3", "4", "5", "6"],
    correctAnswer: 1  // Index of correct option
  },
  // ... more questions
];

module.exports = yourRoundQuestions;
```

### Step 2: Create Round Class

**File**: `server/rounds/YourRound.js`

```javascript
const gameState = require('../gameState');

class YourRound {
  constructor(config) {
    this.config = config;
    this.questions = []; // Will be set by RoundManager
    this.currentQuestionIndex = -1;
    // Add round-specific state here
  }

  setQuestions(questions) {
    this.questions = this.shuffleArray([...questions]);
  }

  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  start() {
    // Initialize round state
    this.currentQuestionIndex = -1;
    console.log('🎮 Your Round Started!');
  }

  getNextQuestion() {
    this.currentQuestionIndex++;
    
    if (this.currentQuestionIndex >= this.config.questionCount) {
      return null; // Round complete
    }

    const questionIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionIndex];

    return {
      roundType: 'yourround',
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.config.questionCount,
      question: question,
      timeLimit: this.config.timeLimit
    };
  }

  processAnswer(teamId, answerIndex) {
    const team = gameState.getTeam(teamId);
    
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    // Get current question
    const questionIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionIndex];
    
    const isCorrect = answerIndex === question.correctAnswer;
    const points = isCorrect ? this.config.correctPoints : 0;

    if (isCorrect) {
      gameState.updateTeamScore(teamId, points);
    }

    return {
      success: true,
      isCorrect,
      points,
      correctAnswer: question.correctAnswer
    };
  }

  isComplete() {
    return this.currentQuestionIndex >= this.config.questionCount - 1;
  }

  getRoundSummary() {
    const teams = gameState.getActiveTeams();
    return {
      leaderboard: teams.map(team => ({
        id: team.id,
        name: team.name,
        score: team.score
      })).sort((a, b) => b.score - a.score)
    };
  }

  reset() {
    this.currentQuestionIndex = -1;
  }
}

module.exports = YourRound;
```

### Step 3: Register in RoundManager

**File**: `server/services/RoundManager.js`

1. Import your round class:
```javascript
const YourRound = require('../rounds/YourRound');
const yourRoundQuestions = require('../questions/yourround');
```

2. Add to factory pattern:
```javascript
_createRoundInstance(roundType, config) {
  const roundMap = {
    'warmup': WarmupRound,
    'yourround': YourRound,  // Add here
    // ... other rounds
  };
  // ...
}
```

3. Add special setup if needed:
```javascript
startRound(roundType) {
  // ... existing code ...
  
  if (roundType === 'yourround') {
    this.currentRound.setQuestions(yourRoundQuestions);
  }
  
  // ... rest of method
}
```

### Step 4: Add Config

**File**: `server/gameConfig.js`

```javascript
{
  type: 'yourround',
  name: 'Your Round Name',
  description: 'Round description',
  correctPoints: 10,
  wrongPenalty: 5,
  timeLimit: 15,
  questionCount: 10
}
```

### Step 5: Create Handlers (Optional)

If your round needs special socket events:

**File**: `server/handlers/yourroundHandlers.js`

```javascript
const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  socket.on('yourround:specialAction', (data) => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'yourround') {
      socket.emit('error', { message: 'Not in your round' });
      return;
    }

    // Handle special action
    // Emit results
  });
};
```

**Register in**: `server/handlers/index.js`

```javascript
const yourroundHandlers = require('./yourroundHandlers');

module.exports = (socket, io) => {
  // ... other handlers
  yourroundHandlers(socket, io);
};
```

### Step 6: Update Client

Add UI components in `client/src/pages/Play.jsx` and `client/src/components/RoundControls.jsx` to handle your round type.

---

## Server Structure

```
server/
├── server.js                 # Main entry point
├── gameState.js              # Central state management
├── gameConfig.js             # Round configurations
│
├── services/
│   └── RoundManager.js       # Factory for round instances
│
├── rounds/
│   ├── WarmupRound.js        # Standard multiple choice
│   ├── CategoryRound.js      # Category selection + time bonus
│   ├── RedButtonRound.js     # Buzz-in mechanics
│   ├── OrderingRound.js      # Drag and drop ordering
│   ├── MemoryRound.js        # Sequence memorization
│   ├── LifeStealerRound.js   # Point stealing
│   ├── StreakRound.js        # True/False rapid fire
│   └── DecreasingRound.js    # Survival with decreasing points
│
├── questions/
│   ├── warmup.js
│   ├── categories.js
│   ├── redButton.js
│   ├── ordering.js
│   ├── memory.js
│   ├── lifestealer.js
│   ├── streak.js
│   └── decreasing.js
│
└── handlers/
    ├── index.js              # Handler registry
    ├── playerHandlers.js     # Player actions
    ├── adminHandlers.js      # Admin controls
    ├── categoryHandlers.js   # Category selection
    ├── redButtonHandlers.js  # Buzz-in logic
    ├── orderingHandlers.js   # Ordering submissions
    ├── streakHandlers.js     # Streak mechanics
    ├── lifestealerHandlers.js # Point stealing
    └── decreasingHandlers.js  # Survival round
```

---

## Round Types

### 1. Warmup Round
- **Type**: `warmup`
- **Mechanics**: Standard multiple choice (A/B/C/D)
- **Scoring**: Fixed points per correct answer
- **File**: `rounds/WarmupRound.js`

### 2. Category Round
- **Type**: `category`
- **Mechanics**: Last place player chooses category, time bonus for speed
- **Scoring**: Base points + time bonus (faster = more points)
- **File**: `rounds/CategoryRound.js`

### 3. Red Button Round
- **Type**: `redButton`
- **Mechanics**: Buzz-in first to answer
- **Scoring**: Correct = points, Wrong = penalty
- **File**: `rounds/RedButtonRound.js`
- **Special**: Uses text input instead of multiple choice

### 4. Ordering Round
- **Type**: `ordering`
- **Mechanics**: Put items in correct order
- **Scoring**: All correct = full points, fastest gets bonus
- **File**: `rounds/OrderingRound.js`

### 5. Memory Round
- **Type**: `memory`
- **Mechanics**: Remember a sequence, then answer questions
- **Scoring**: Fixed points per correct answer
- **File**: `rounds/MemoryRound.js`
- **Special**: Shows sequence first, then asks questions

### 6. Life-Stealer Round
- **Type**: `lifestealer`
- **Mechanics**: First correct answer can steal points from another player
- **Scoring**: Correct = points + steal opportunity
- **File**: `rounds/LifeStealerRound.js`

### 7. Streak Round
- **Type**: `streak`
- **Mechanics**: True/False rapid-fire questions
- **Scoring**: Streak multipliers (2x, 3x, etc.)
- **File**: `rounds/StreakRound.js`
- **Special**: Auto-advances, independent progress per player

### 8. Decreasing Round (Final Countdown)
- **Type**: `decreasing`
- **Mechanics**: Points decrease over time, survival mode
- **Scoring**: Start with current score as life points
  - Points decrease while thinking
  - Correct answer: gain life points
  - Wrong answer: lose extra penalty
  - No answer: only lose time-based points
- **Elimination**: Players with ≤0 life are eliminated
- **Win Condition**: Last player standing
- **File**: `rounds/DecreasingRound.js`

---

## Troubleshooting

### Issue: Players not receiving questions

**Cause**: Socket event not properly emitted

**Solution**: Check `adminHandlers.js` in `admin:nextQuestion`:
```javascript
io.emit('question:new', questionData); // Emits to ALL clients
```

### Issue: Scores not updating

**Cause 1**: `gameState.updateTeamScore()` not called

**Solution**: In your round's `processAnswer()`:
```javascript
if (isCorrect) {
  gameState.updateTeamScore(teamId, points);
}
```

**Cause 2**: Not emitting teams:update

**Solution**: After score update:
```javascript
io.emit('teams:update', gameState.getAllTeams());
```

### Issue: Timer not working

**Cause**: Round type excluded from timer logic

**Solution**: Check `adminHandlers.js`:
```javascript
if (questionData.timeLimit && questionData.roundType !== 'redButton') {
  // Timer is set up here
  // Make sure your round type isn't excluded
}
```

### Issue: Round not appearing in admin panel

**Cause**: Not added to `gameConfig.js`

**Solution**: Add round config to `gameConfig.rounds` array

### Issue: "Round type not implemented"

**Cause**: Round not registered in RoundManager

**Solution**: Add to `_createRoundInstance()` in `RoundManager.js`

---

## Common Modifications

### Change Question Count

**File**: `server/gameConfig.js`

```javascript
{
  type: 'warmup',
  questionCount: 15  // Change from 10 to 15
}
```

### Change Time Limit

**File**: `server/gameConfig.js`

```javascript
{
  type: 'warmup',
  timeLimit: 20  // Change from 15 to 20 seconds
}
```

### Change Points Values

**File**: `server/gameConfig.js`

```javascript
{
  type: 'warmup',
  pointsPerCorrect: 15  // Change from 10 to 15
}
```

### Add New Questions

**File**: `server/questions/warmup.js` (or appropriate question file)

```javascript
const warmupQuestions = [
  // Existing questions...
  {
    question: "Your new question?",
    options: ["A", "B", "C", "D"],
    correctAnswer: 2
  }
];
```

### Disable Auto-Advance for a Round

**File**: `server/handlers/adminHandlers.js`

Find the timer setup section and add your round to the exclusion list:
```javascript
if (questionData.timeLimit && 
    questionData.roundType !== 'redButton' && 
    questionData.roundType !== 'yourround') {  // Add here
  // Timer setup
}
```

### Change Streak Multipliers

**File**: `server/rounds/StreakRound.js`

```javascript
calculateStreakMultiplier(streak) {
  if (streak >= 10) return 5;  // Change multipliers
  if (streak >= 7) return 4;
  if (streak >= 5) return 3;
  if (streak >= 3) return 2;
  return 1;
}
```

### Change Decreasing Round Parameters

**File**: `server/gameConfig.js`

```javascript
{
  type: 'decreasing',
  minimumStartingLife: 50,  // Min life if player has low score
  decreaseRate: 10,         // Points lost per second
  correctReward: 20,        // Points gained for correct answer
  wrongPenalty: 20,         // Extra penalty for wrong answer
  timeLimit: 15             // Seconds per question
}
```

---

## Socket Events Reference

### Admin Events (emit from client)
- `admin:startRound` - Start a new round
- `admin:nextQuestion` - Show next question
- `admin:revealAnswer` - Reveal correct answer
- `admin:resetGame` - Reset entire game
- `admin:removeTeam` - Remove a team

### Player Events (emit from client)
- `player:join` - Join game with team name
- `player:answer` - Submit answer (warmup, category, lifestealer)
- `player:buzzIn` - Buzz in (red button round)
- `player:buzzAnswer` - Answer after buzzing
- `player:orderingAnswer` - Submit ordering
- `player:memoryAnswer` - Submit memory answer
- `player:streakAnswer` - Submit streak answer
- `player:stealPoints` - Steal points (lifestealer)
- `player:answerDecreasing` - Submit answer (decreasing round)

### Server Events (emit to clients)
- `round:started` - Round has started
- `question:new` - New question available
- `answer:received` - Answer recorded
- `answer:reveal` - Show correct answer
- `round:complete` - Round finished
- `teams:update` - Team scores updated
- `timer:expired` - Time ran out
- `error` - Error message

### Decreasing Round Events
- `decreasing:lifePoints` - Life points update
- `decreasing:results` - Question results with life changes
- `decreasing:winner` - Round complete, winner determined
- `decreasing:answerUpdate` - Answer count update

---

## Best Practices

### 1. Always Validate Input
```javascript
processAnswer(teamId, answerIndex) {
  const team = gameState.getTeam(teamId);
  
  if (!team) {
    return { success: false, reason: 'Team not found' };
  }
  
  // Process answer...
}
```

### 2. Use Consistent Return Format
```javascript
return {
  success: true,
  isCorrect: true,
  points: 10,
  // ... other data
};
```

### 3. Log Important Events
```javascript
console.log(`✅ ${team.name} answered correctly! +${points} pts`);
```

### 4. Clean Up State
```javascript
reset() {
  this.currentQuestionIndex = -1;
  this.playerAnswers.clear();
  // Clear all round-specific state
}
```

### 5. Handle Edge Cases
```javascript
// What if player disconnects mid-round?
// What if timer expires with no answers?
// What if all players are eliminated?
```

---

## Testing Checklist

When implementing a new round:

- [ ] Round starts correctly
- [ ] Questions display properly
- [ ] Answers are recorded
- [ ] Scores update correctly
- [ ] Timer works as expected
- [ ] Round completes properly
- [ ] Edge cases handled (no answers, timeouts, etc.)
- [ ] Client UI matches server state
- [ ] Multiple players can play simultaneously
- [ ] Reconnection works

---

## Contact & Support

For questions or issues:
1. Check this guide first
2. Review existing round implementations
3. Check console logs for errors
4. Verify socket events are being emitted/received

---

**Last Updated**: December 2025
**Version**: 1.0.0

