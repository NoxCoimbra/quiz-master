# Quiz Master - Game Flow Documentation

## 🎮 Round 1: Warm-up Round

### Description
Standard multiple-choice questions to get everyone started.

### Flow
1. Admin clicks "Start Warm-up Round"
2. TV Display shows "Warm-up Round Starting..."
3. Admin clicks "First Question"
4. Question appears on TV and player phones
5. Players tap buzzer buttons (0-4)
6. Admin can reveal answer
7. Admin clicks "Next Question" (repeat for 10 questions)
8. After last question, round automatically completes
9. Leaderboard shows on TV Display

### Scoring
- **Correct Answer**: +10 points
- **Wrong Answer**: 0 points

---

## 🎮 Round 2: Category Choice Round

### Description
Last-place team chooses category, then all teams race to answer. Fastest correct answer gets bonus points.

### Flow

#### Phase 1: Category Selection
1. Admin clicks "Start Category Round"
2. System identifies last-place team
3. TV Display shows 4 random categories
4. **Last-place team's phone shows category choice screen**
5. They tap a category to select it
6. TV Display shows "Category Selected!" animation

#### Phase 2: Fast-Finger Question
7. Admin clicks "Next Question" (or automatic after 2s)
8. Question from chosen category appears
9. **All teams tap answers as fast as possible**
10. System tracks who answered first
11. Players see feedback:
    - Correct → "✅ Correct!"
    - Correct + Fastest → "✅ Correct! ⚡ FASTEST! +Bonus Points!"
    - Wrong → "❌ Wrong!"

#### Repeat
12. After each question, back to Phase 1 (new last-place team chooses)
13. Continues for 7 questions total
14. Round complete → Leaderboard

### Scoring
- **Correct Answer**: +10 points
- **Fastest Correct Answer**: +15 points (10 base + 5 bonus)
- **Wrong Answer**: 0 points

### Key Mechanics
- **Dynamic Last Place**: After each question, the team with lowest score chooses next category
- **Category Removal**: Once a category is chosen, it's removed from future choices
- **Speed Tracking**: Server timestamps all answers, first correct answer gets bonus
- **Fair Play**: Only the first correct answer gets bonus, others get base points

---

## 📱 Player Experience

### Warm-up Round
```
┌─────────────────────┐
│  Team Name    Score │
│  ⏸ Waiting          │
├─────────────────────┤
│                     │
│      ⏳             │
│   Get Ready!        │
│  Next question...   │
│                     │
└─────────────────────┘
```

When question appears:
```
┌─────────────────────┐
│  Team Name    Score │
│  🔴 LIVE            │
├─────────────────────┤
│                     │
│       ⚪ 🔴        │  ← Big red button
│                     │
│    🟠  🟡           │  ← 4 rectangles
│    🔵  🟢           │
│                     │
└─────────────────────┘
```

### Category Round (Last Place)
```
┌─────────────────────┐
│  Team Name    Score │
├─────────────────────┤
│ 📁 Choose Category  │
│  You're in last     │
│  place - pick!      │
├─────────────────────┤
│  ┌───────────────┐  │
│  │    Movies     │  │
│  └───────────────┘  │
│  ┌───────────────┐  │
│  │    Music      │  │
│  └───────────────┘  │
│  ┌───────────────┐  │
│  │    Sports     │  │
│  └───────────────┘  │
│  ┌───────────────┐  │
│  │   Geography   │  │
│  └───────────────┘  │
└─────────────────────┘
```

### Category Round (Question)
```
┌─────────────────────┐
│  Team Name    Score │
│  🔴 LIVE            │
├─────────────────────┤
│ ⚡ Speed matters!   │
│ Fastest = bonus!    │
├─────────────────────┤
│       ⚪ 🔴        │
│    🟠  🟡           │
│    🔵  🟢           │
└─────────────────────┘
```

### Feedback (Fastest)
```
┌─────────────────────┐
│  ✅ Correct!        │
│  ⚡ FASTEST!        │
│  +Bonus Points!     │
└─────────────────────┘
```

---

## 📺 TV Display Screens

### Round Introduction
```
╔═══════════════════════════════╗
║                               ║
║           🎯                  ║
║                               ║
║      CATEGORY CHOICE          ║
║                               ║
║     Round Starting...         ║
║                               ║
╚═══════════════════════════════╝
```

### Category Selection
```
╔═══════════════════════════════╗
║  📁 Choose Your Category      ║
║                               ║
║     ┌─────────────────┐       ║
║     │  Team Awesome   │       ║
║     └─────────────────┘       ║
║                               ║
║  ┌──────────┐  ┌──────────┐  ║
║  │  Movies  │  │  Music   │  ║
║  └──────────┘  └──────────┘  ║
║  ┌──────────┐  ┌──────────┐  ║
║  │  Sports  │  │ Geography│  ║
║  └──────────┘  └──────────┘  ║
╚═══════════════════════════════╝
```

### Question Display
```
╔═══════════════════════════════╗
║ Question 3/7        🎯 Round 3║
║                               ║
║ ┌───────────────────────────┐ ║
║ │ What year was 'Home Alone'│ ║
║ │ released?                 │ ║
║ └───────────────────────────┘ ║
║                               ║
║ 🔴 Red    1988                ║
║ 🟠 Orange 1990    ✓           ║
║ 🟡 Yellow 1992                ║
║ 🔵 Blue   1994                ║
║ 🟢 Green  1996                ║
╚═══════════════════════════════╝
```

### Leaderboard
```
╔═══════════════════════════════╗
║      🏆 LEADERBOARD 🏆        ║
║                               ║
║  🥇  Team A          150      ║
║  🥈  Team B          120      ║
║  🥉  Team C          100      ║
║  #4  Team D           80      ║
║  #5  Team E           60      ║
╚═══════════════════════════════╝
```

---

## 🎛 Admin Controls

### Before Game Starts
- **Start Warm-up Round** button
- **Start Category Round** button
- QR code visible
- Team list with scores

### During Round
- **Next Question** button (advances to next question)
- **Reveal Answer** button (shows correct answer on TV)
- **Show Leaderboard** button (switches TV to leaderboard)
- Stats: Team count, answers received
- Current question with color-coded answers
- Teams grouped by their answer choice

### After Round
- **Round Complete** message
- Current standings shown
- Option to start next round

---

## 🔧 Technical Details

### Socket Events

**Client → Server:**
- `player:join` - Team joins game
- `player:answer` - Team submits answer
- `category:select` - Last-place team chooses category
- `admin:startRound` - Admin starts a round
- `admin:nextQuestion` - Admin advances question
- `admin:revealAnswer` - Admin reveals answer
- `admin:showLeaderboard` - Admin shows leaderboard

**Server → Client:**
- `game:joined` - Confirmation of join
- `round:started` - Round beginning
- `question:new` - New question broadcast
- `answer:received` - Answer feedback to player
- `teams:update` - Updated team list
- `category:choose` - Category selection phase
- `category:selected` - Category was chosen
- `round:complete` - Round finished
- `display:leaderboard` - Show leaderboard on TV
- `answer:reveal` - Reveal correct answer

### Game State Structure
```javascript
{
  teams: Map {
    socketId: {
      id, name, score, lives, streak,
      eliminated, currentAnswer, answerTime,
      connected
    }
  },
  currentRound: 'warmup' | 'category' | ...,
  currentQuestionIndex: 0,
  roundData: {
    type, config, answers,
    startTime, questionStartTime
  }
}
```

---

## 🎯 Next Steps

This foundation supports:
- ✅ Warmup Round (standard Q&A)
- ✅ Category Round (last place chooses, speed matters)
- 🔲 Red Button Round
- 🔲 Ordering Challenge
- 🔲 Life-Stealer Round
- 🔲 Memory Round
- 🔲 Streak Round
- 🔲 Decreasing Points Round

Each additional round follows the same pattern:
1. Create round class in `server/rounds/`
2. Add questions in `server/questions/`
3. Add round config in `gameConfig.js`
4. Handle round-specific UI in frontend pages
5. Update socket events as needed

