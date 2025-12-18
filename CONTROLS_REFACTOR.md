# Controls Refactor - Component Structure

## Overview

The RoundControls component has been refactored into smaller, specialized components for better maintainability and clearer logic. Each round type now uses dedicated UI components.

---

## Component Hierarchy

```
RoundControls (Main Router)
├── BuzzButton (Red Button Round only)
├── StandardOptions (Most rounds - A, B, C, D)
├── TrueFalseButtons (Streak Round)
├── SequenceButtons (Memory Round - ordering)
├── TeamSelectButtons (Life Stealer Round - victim selection)
├── OrderingQuestion (Ordering Round - drag & drop)
└── MemorySequence (Memory Round - show sequence)
```

---

## New Components

### 1. StandardOptions
**File:** `/client/src/components/PlayPage/StandardOptions.jsx`

**Usage:** Default answer buttons for most rounds
- Warmup Round
- Category Round  
- Life Stealer Round (before stealing)
- Decreasing Round
- Red Button Round (after buzzing in)

**Display:**
- 4 buttons (A, B, C, D)
- Full width vertical column
- Each button takes full mobile screen width
- Stacked vertically with spacing

**Props:**
```javascript
{
  hasAnswered: boolean,
  selectedAnswer: number | null,
  onAnswer: (index) => void,
  isEliminated: boolean = false
}
```

---

### 2. TrueFalseButtons
**File:** `/client/src/components/PlayPage/TrueFalseButtons.jsx`

**Usage:** Streak Round only

**Display:**
- 2 large buttons: TRUE (green) and FALSE (red)
- Full width vertical layout
- Shows feedback when answered

**Props:**
```javascript
{
  hasAnswered: boolean,
  selectedAnswer: boolean | 'skip' | null,
  onAnswer: (answer: boolean) => void
}
```

---

### 3. SequenceButtons
**File:** `/client/src/components/PlayPage/SequenceButtons.jsx`

**Usage:** Memory Round - after sequence is shown

**Display:**
- 4 buttons (A, B, C, D)
- Click in order (1st → 2nd → 3rd → 4th)
- Shows numbering (1, 2, 3, 4) as you click
- Reset button to start over
- Auto-submits when all 4 selected

**Interaction:**
1. Player clicks button A → Shows "1" on button A
2. Player clicks button C → Shows "2" on button C
3. Player clicks button B → Shows "3" on button B
4. Player clicks button D → Shows "4" on button D → Auto-submits [0,2,1,3]

**Props:**
```javascript
{
  hasAnswered: boolean,
  onSubmit: (sequence: number[]) => void,
  isEliminated: boolean = false
}
```

---

### 4. TeamSelectButtons
**File:** `/client/src/components/PlayPage/TeamSelectButtons.jsx`

**Usage:** Life Stealer Round - after answering correctly

**Display:**
- List of all other teams (excluding player's team)
- Each button shows: Team Name + Score
- Purple/Red gradient styling
- Full width buttons

**Props:**
```javascript
{
  teams: Array<{id, name, score}>,
  onSelectTeam: (teamId) => void,
  hasSelected: boolean
}
```

---

### 5. BuzzButton
**File:** `/client/src/components/PlayPage/BuzzButton.jsx`

**Usage:** Red Button Round ONLY

**Display:**
- Large circular red button
- Says "BUZZ" when active
- Says "Adios" when disabled
- Center of screen

**Props:**
```javascript
{
  onClick: () => void,
  isDisabled: boolean
}
```

---

## Round-Specific Logic

### Red Button Round
**Flow:**
1. Show BuzzButton (circular red button)
2. Player clicks → Emits buzz event
3. If fastest → Show StandardOptions (A, B, C, D)
4. If not fastest → Show "waiting" message

**Only round that uses BuzzButton!**

---

### Warmup Round
**Flow:**
1. Show StandardOptions (A, B, C, D in column)
2. Player selects → Emits answer

**Simple multiple choice**

---

### Category Round
**Flow:**
1. Show StandardOptions with speed bonus message
2. Player selects → Emits answer with timestamp
3. Faster = More points

**Multiple choice with time bonus**

---

### Streak Round
**Flow:**
1. Show TrueFalseButtons
2. Show streak progress (streak count, correct, remaining)
3. Player answers TRUE or FALSE
4. Auto-advances to next question

**True/False rapid fire**

---

### Memory Round
**Flow:**
1. Show MemorySequence component (displays items for X seconds)
2. After sequence completes → Show SequenceButtons
3. Player clicks buttons in order (1, 2, 3, 4)
4. Auto-submits when 4th button clicked

**Memorize sequence, then arrange**

---

### Ordering Round
**Flow:**
1. Show OrderingQuestion component (drag & drop)
2. Player drags items to arrange them
3. Player clicks submit

**Drag and drop to arrange**

---

### Life Stealer Round
**Flow:**
1. Show StandardOptions (answer question)
2. If correct → Change screen to 'steal'
3. Show TeamSelectButtons (choose victim)
4. Player selects team → Steal points

**Answer question, then steal points**

---

### Decreasing Round
**Flow:**
1. Show StandardOptions
2. Points decrease while thinking
3. Player answers quickly to lock in points
4. If eliminated → Show elimination message

**Race against decreasing points**

---

## Visual Layout

### Mobile Phone (Play Page)

All components use **full-width vertical column** layout:

```
┌─────────────────────┐
│  [Info Bar/Timer]   │
├─────────────────────┤
│                     │
│   ┌─────────────┐   │
│   │   Button A  │   │  ← Full width
│   └─────────────┘   │
│                     │
│   ┌─────────────┐   │
│   │   Button B  │   │  ← Full width
│   └─────────────┘   │
│                     │
│   ┌─────────────┐   │
│   │   Button C  │   │  ← Full width
│   └─────────────┘   │
│                     │
│   ┌─────────────┐   │
│   │   Button D  │   │  ← Full width
│   └─────────────┘   │
│                     │
└─────────────────────┘
```

**Exception:** Red Button Round shows circular button in center

---

## Button Configuration

All buttons use `BUZZER_CONFIG` from `/client/src/utils/constants.js`:

```javascript
export const BUZZER_CONFIG = [
  { 
    id: 1,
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
```

**Colors:**
- A = Blue
- B = Orange
- C = Green
- D = Yellow

---

## Files Modified

### New Components Created
1. `/client/src/components/PlayPage/StandardOptions.jsx` ✅
2. `/client/src/components/PlayPage/TrueFalseButtons.jsx` ✅
3. `/client/src/components/PlayPage/SequenceButtons.jsx` ✅
4. `/client/src/components/PlayPage/TeamSelectButtons.jsx` ✅

### Refactored
5. `/client/src/components/RoundControls.jsx` - Simplified router
6. `/client/src/pages/Play.jsx` - Uses TeamSelectButtons

### Existing (Reused)
- `/client/src/components/PlayPage/BuzzButton.jsx` (Red Button only)
- `/client/src/components/PlayPage/OptionButton.jsx` (Base component)
- `/client/src/components/OrderingQuestion.jsx` (Ordering Round)
- `/client/src/components/MemorySequence.jsx` (Memory Round)

---

## Testing Checklist

### General
- [ ] All buttons are full width on mobile
- [ ] Buttons stack vertically with proper spacing
- [ ] Colors are correct (Blue, Orange, Green, Yellow)
- [ ] Disabled state works (opacity/cursor)
- [ ] Selected state shows ring/highlight

### Red Button Round
- [ ] Shows circular red BUZZ button
- [ ] After buzzing, shows standard A-D options
- [ ] Only this round uses circular button

### Warmup/Category Rounds
- [ ] Shows 4 options (A, B, C, D) in column
- [ ] Each button full width
- [ ] Click registers answer

### Streak Round
- [ ] Shows TRUE/FALSE buttons only
- [ ] Shows streak progress (fire emoji + count)
- [ ] Shows remaining questions
- [ ] Auto-advances after answer

### Memory Round
- [ ] Shows sequence first
- [ ] After memorizing, shows 4 buttons
- [ ] Clicking shows order numbers (1, 2, 3, 4)
- [ ] Can reset before submitting
- [ ] Auto-submits after 4th selection

### Life Stealer Round
- [ ] Shows standard A-D options first
- [ ] After correct answer, shows team list
- [ ] Teams show name + score
- [ ] Can select victim team

### Decreasing Round
- [ ] Shows standard A-D options
- [ ] Life points visible at top
- [ ] If eliminated, shows elimination message

### Ordering Round
- [ ] Shows drag & drop interface
- [ ] Can rearrange items
- [ ] Submit button works

---

## Future Improvements

### Styling
You mentioned wanting to change CSS later. Current structure makes this easy:
- Each component is self-contained
- Styling is in the component file
- Easy to find and modify specific button types

### Add New Round Types
To add a new round:
1. Create new component in `/components/PlayPage/`
2. Add case in `RoundControls.jsx`
3. Pass necessary props

### Button Variants
Could add more button styles:
- Larger buttons
- Different shapes
- Animations
- Icons/emojis

---

## Key Benefits

✅ **Separation of Concerns**: Each component handles one specific UI pattern
✅ **Reusability**: StandardOptions used in multiple rounds
✅ **Maintainability**: Easy to find and fix issues
✅ **Testability**: Small components are easier to test
✅ **Clarity**: Clear which component is used where
✅ **BuzzButton Isolation**: Red button only appears in Red Button Round

---

## Migration Notes

### Before
All logic was in one massive RoundControls component with complex conditionals

### After
- RoundControls is now a **router** that decides which component to show
- Each round type has dedicated UI components
- Much clearer code structure
- Easier to modify specific rounds without affecting others

### Breaking Changes
None! The external API (props passed to RoundControls) remains the same. This is a pure refactor.





