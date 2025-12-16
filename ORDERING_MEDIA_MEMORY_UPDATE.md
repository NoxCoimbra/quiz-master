# Ordering Round, Media Support & Memory Round Update

## Summary of Changes

This document outlines the major updates to the quiz game system:
1. **Ordering Round**: Partial scoring system
2. **Media Support**: Video and image support for all questions
3. **Memory Round**: Video support with multiple-choice questions

---

## 1. Ordering Round Updates

### Problem
- Ordering round already had button-based UI (not drag-and-drop)
- Needed partial scoring (points per correct position, not all-or-nothing)

### Solution

#### Server-Side Changes (`server/rounds/OrderingRound.js`)

**New Partial Scoring Algorithm:**
4 = 3.75 per position

let points = Math.round(correctPositions * pointsPerPosition);

// Add time bonus only if ALL correct
if (correctPositions === totalPositions) {
  const timeElapsed = gameState.getTimeSinceQuestionStart();
  const timeRemaining = Math.max(0, this.config.timeLimit - timeElapsed);
  const timeBonus = Math.round(this.config.maxTimeBonus * (timeRemaining / this.config.timeLimit));
  points += timeBonus;
}
```

**New Helper Method:**
```javascript
countCorrectPositions(playerOrder, correctOrder) {
  if (!playerOrder || !correctOrder) return 0;
  
  let correct = 0;
  const minLength = Math.min(playerOrder.length, correctOrder.length);
  
  for (let i = 0; i < minLength; i++) {
    if (playerOrder[i] === correctOrder[i]) {
      correct++;
    }
  }
  
  return correct;
}
```

**Updated Return Value:**
```javascript
return {
  success: true,
  isCorrect: correctPositions === totalPositions,
  points,
  correctPositions, // NEW
  totalPositions,   // NEW
  correctOrder: currentQuestion.correctOrder,
  correctOrderLabels: currentQuestion.correctOrder.map(idx => currentQuestion.items[idx])
};
```

#### Client-Side Changes

**State Management (`client/src/pages/Play.jsx`):**
```javascript
const [correctPositions, setCorrectPositions] = useState(null);
const [totalPositions, setTotalPositions] = useState(null);
```

**Feedback Display (`client/src/components/FeedbackScreen.jsx`):**
- Shows "X/4 correct positions" for partial scoring
- Different messages for fully correct vs partially correct
- Points displayed even when not 100% correct

**Example Feedback:**
- 4/4 correct: "🎯 Perfect Order! +15 pts"
- 2/4 correct: "📊 2/4 correct positions +8 pts"
- 0/4 correct: "❌ Wrong! 0 pts"

---

## 2. Media Support (Videos & Images)

### Overview
Questions can now include videos or images that display alongside or instead of text.

### Folder Structure

Created media folders:
```
client/public/media/
├── images/        # JPG, PNG, GIF, WEBP
├── videos/        # MP4, WEBM
└── README.md      # Usage instructions
```

### Question Structure

**Example with Image:**
```javascript
{
  id: 1,
  type: 'text',
  question: "What animal is this?",
  media: {
    type: 'image',
    url: '/media/images/elephant.jpg'
  },
  answers: ["Elephant", "Rhino", "Hippo", "Buffalo"],
  correctAnswer: 0,
  timeLimit: 10              
}
```

**Example with Video:**
```javascript
{
  id: 2,
  type: 'text',
  question: "What movie is this scene from?",
  media: {
    type: 'video',
    url: '/media/videos/movie_scene.mp4'
  },
  answers: ["Movie A", "Movie B", "Movie C", "Movie D"],
  correctAnswer: 1,
  timeLimit: 15
}
```

### New Component: `MediaDisplay.jsx`

**Features:**
- Displays images or videos
- Loading state with spinner
- Error handling with fallback UI
- Different sizing for TV vs mobile (`variant` prop)
- Video controls on mobile, hidden on TV
- Auto-play support for videos
- `onVideoEnd` callback for video completion

**Usage:**
```jsx
<MediaDisplay 
  media={{ type: 'video', url: '/media/videos/example.mp4' }}
  variant="tv"
  onVideoEnd={() => console.log('Video finished!')}
/>
```

### Integration

**Display Page (`QuestionDisplay.jsx`):**
- Shows media above question text and answers
- Automatically displayed when `question.media` exists

**Play Page (`Play.jsx`):**
- Stores media in state: `const [questionMedia, setQuestionMedia] = useState(null);`
- Can be displayed on mobile if needed (currently Play page only shows controls)

---

## 3. Memory Round Overhaul

### Previous Behavior
- Show emoji/text sequence
- Ask user to replicate the sequence order
- Used `SequenceButtons` component

### New Behavior
- Show video/image OR text sequence
- Ask multiple-choice question about what they saw
- Uses standard `StandardOptions` buttons (A/B/C/D)

### Question Structure

**Old Format (Still Supported):**
```javascript
{
  question: "What was the 3rd color shown?",
  sequence: [
    { type: 'text', value: '🔴 Red' },
    { type: 'text', value: '🟢 Green' },
    { type: 'text', value: '🟡 Yellow' }
  ],
  correctAnswer: 2,
  options: ["Red", "Green", "Yellow", "Blue"],
  correctOption: 2
}
```

**New Format with Video:**
```javascript
{
  question: "What did you see in the video?",
  media: {
    type: 'video',
    url: '/media/videos/example.mp4',
    autoplay: true
  },
  correctAnswer: 0,
  options: ["Example A", "Example B", "Example C", "Example D"],
  correctOption: 0
}
```

### Server-Side Changes (`server/rounds/MemoryRound.js`)

**Updated Question Return:**
```javascript
return {
  success: true,
  question: {
    roundType: 'memory',
    category: question.category,
    questionNumber: this.currentQuestionIndex + 1,
    totalQuestions: this.config.questionCount,
    sequence: question.sequence, // Text/emoji sequence (optional)
    media: question.media,       // Video/image (optional, NEW)
    sequenceDisplayTime: this.config.sequenceDisplayTime,
    question: question.question,
    options: question.options,   // Multiple choice options
    answers: question.options,   // Alias for compatibility
    correctAnswer: question.correctOption,
    timeLimit: this.config.timeLimit
  }
};
```

### Client-Side Changes

**State Management (`Play.jsx`):**
```javascript
const [memoryMedia, setMemoryMedia] = useState(null);

// In question:new handler:
if (data.roundType === 'memory') {
  setMemorySequence(data.sequence || []);
  setMemoryMedia(data.media || null);  // NEW
  setMemoryOptions(data.options || []);
  setMemoryQuestion(data.question || '');
  setMemorySequenceComplete(false);
  setSequenceDisplayTime(data.sequenceDisplayTime || 5000);
}
```

**UI Flow (`RoundControls.jsx`):**

1. **Phase 1: Show Media/Sequence**
   - If `memoryMedia` exists: Show video/image using `MediaDisplay`
   - Otherwise: Show text sequence using `MemorySequence`
   - Video auto-plays if `autoplay: true`
   - When video ends or sequence completes → trigger `onMemorySequenceComplete()`

2. **Phase 2: Show Question & Answers**
   - Display question text
   - Show 4 multiple-choice buttons (A/B/C/D) using `StandardOptions`
   - User selects answer
   - Normal feedback flow (correct/wrong)

**Code Example:**
```jsx
if (currentRound === 'memory') {
  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-gray-800 p-6 rounded-xl">
        {!memorySequenceComplete ? (
          <>
            <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
              <p className="text-sm font-bold">
                🧠 {memoryMedia ? 'Watch the video!' : 'Memorize the sequence!'}
              </p>
            </div>
            
            {memoryMedia ? (
              <MediaDisplay 
                media={memoryMedia}
                variant="mobile"
                onVideoEnd={onMemorySequenceComplete}
              />
            ) : (
              <MemorySequence
                sequence={memorySequence}
                displayTime={sequenceDisplayTime}
                onSequenceComplete={onMemorySequenceComplete}
              />
            )}
          </>
        ) : (
          <>
            <div className="text-center mb-4">
              <p className="text-xl font-bold text-gray-200 mb-4">
                {memoryQuestion}
              </p>
            </div>
            
            <StandardOptions
              hasAnswered={hasAnswered}
              selectedAnswer={selectedAnswer}
              onAnswer={onMemoryAnswer}
            />
          </>
        )}
      </div>
    </div>
  );
}
```

---

## Files Modified

### Server
- `server/rounds/OrderingRound.js` - Partial scoring
- `server/rounds/MemoryRound.js` - Media support
- `server/questions/memory.js` - Added video example

### Client
- `client/src/pages/Play.jsx` - State for media, ordering feedback
- `client/src/pages/Display.jsx` - (No changes needed, uses QuestionDisplay)
- `client/src/components/MediaDisplay.jsx` - **NEW** component
- `client/src/components/DisplayPage/QuestionDisplay.jsx` - Media integration
- `client/src/components/RoundControls.jsx` - Memory round overhaul
- `client/src/components/FeedbackScreen.jsx` - Partial scoring display

### Documentation
- `client/public/media/README.md` - **NEW** media usage guide
- `ORDERING_MEDIA_MEMORY_UPDATE.md` - **NEW** this document

---

## How to Add Media to Questions

### Step 1: Add Media Files
Place your files in the appropriate folder:
- Images: `client/public/media/images/`
- Videos: `client/public/media/videos/`

### Step 2: Reference in Questions
Add the `media` field to your question:

```javascript
{
  question: "Your question here?",
  media: {
    type: 'video',  // or 'image'
    url: '/media/videos/your-video.mp4',
    autoplay: true  // optional, for videos
  },
  // ... rest of question structure
}
```

### Step 3: Supported Rounds
Media can be added to:
- ✅ Warmup
- ✅ Category
- ✅ Red Button
- ✅ Memory (recommended!)
- ✅ Life Stealer
- ✅ Decreasing
- ⚠️ Ordering (items are text-based)
- ⚠️ Streak (rapid-fire, no time for video)

---

## Testing Checklist

### Ordering Round
- [ ] Test with 0/4 correct → 0 points
- [ ] Test with 1/4 correct → ~4 points
- [ ] Test with 2/4 correct → ~8 points
- [ ] Test with 3/4 correct → ~11 points
- [ ] Test with 4/4 correct → 15 points + time bonus
- [ ] Verify feedback shows "X/4 correct positions"

### Media Support
- [ ] Test image display on Display page
- [ ] Test video display on Display page
- [ ] Test video autoplay
- [ ] Test loading state
- [ ] Test error handling (wrong path)

### Memory Round
- [ ] Test old format (text sequence) still works
- [ ] Test new format (video) displays correctly
- [ ] Test video auto-advances to question after ending
- [ ] Test multiple-choice answers work correctly
- [ ] Test feedback shows correct/wrong
- [ ] Test both on mobile (Play page) and TV (Display page)

---

## Notes for User

1. **Media Files**: You need to add your own video/image files to `client/public/media/`
2. **Video Format**: MP4 is recommended for best browser compatibility
3. **File Size**: Keep videos small (< 10MB) for fast loading
4. **Ordering**: The UI already had buttons! It just needed the scoring fix.
5. **Memory Round**: Changed from "order the sequence" to "watch video, answer question"

---

## Future Enhancements

Potential additions:
- [ ] Audio support for questions
- [ ] GIF support for animated sequences
- [ ] Media preloading for faster display
- [ ] Media upload interface in admin panel
- [ ] Media library browser
- [ ] Video playback controls (pause/rewind) on TV display

