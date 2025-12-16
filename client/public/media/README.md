# Media Files for Quiz Questions

This folder contains media assets (images and videos) that can be used with quiz questions.

## Folder Structure

```
media/
├── images/        # Image files (jpg, png, gif, webp)
└── videos/        # Video files (mp4, webm)
```

## How to Use Media in Questions

### Adding Media to Questions

In your question files (e.g., `server/questions/warmup.js`), add a `media` field:

```javascript
{
  id: 1,
  type: 'text',
  question: "What animal is this?",
  media: {
    type: 'image',  // 'image' or 'video'
    url: '/media/images/elephant.jpg'  // Path relative to public folder
  },
  answers: ["Elephant", "Rhino", "Hippo", "Buffalo"],
  correctAnswer: 0,
  timeLimit: 10
}
```

### For Video Questions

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

### For Memory Round

The memory round can show a video first, then ask questions:

```javascript
{
  question: "What was the order of the items?",
  media: {
    type: 'video',
    url: '/media/videos/sequence.mp4',
    autoplay: true
  },
  sequence: [1, 2, 3, 4],
  // ... rest of the question
}
```

## Supported Formats

- **Images**: JPG, PNG, GIF, WEBP
- **Videos**: MP4, WEBM (MP4 recommended for best compatibility)

## File Naming Convention

Use descriptive names without spaces:
- ✅ `elephant_closeup.jpg`
- ✅ `christmas_movie_scene.mp4`
- ❌ `IMG_1234.jpg`
- ❌ `video with spaces.mp4`

