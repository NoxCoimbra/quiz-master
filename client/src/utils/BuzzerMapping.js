/**
 * Logitech Buzz Button Mapping
 * 
 * Buzzer 1: Red=0, Yellow=1, Green=2, Orange=3, Blue=4
 * Buzzer 2: Red=5, Yellow=6, Green=7, Orange=8, Blue=9
 * Buzzer 3: Red=10, Yellow=11, Green=12, Orange=13, Blue=14
 * Buzzer 4: Red=15, Yellow=16, Green=17, Orange=18, Blue=19
 */

/**
 * Get buzzer number from button index (1-4)
 */
export const getBuzzerNumber = (buttonIndex) => {
  return Math.floor(buttonIndex / 5) + 1;
};

/**
 * Get button color from button index
 */
export const getButtonColor = (buttonIndex) => {
  const colorMap = {
    0: 'RED',      // Buzzer 1 Red
    1: 'YELLOW',   // Buzzer 1 Yellow
    2: 'GREEN',    // Buzzer 1 Green
    3: 'ORANGE',   // Buzzer 1 Orange
    4: 'BLUE',     // Buzzer 1 Blue
  };
  return colorMap[buttonIndex % 5] || 'UNKNOWN';
};

/**
 * Check if button is a red button (buzz button)
 */
export const isRedButton = (buttonIndex) => {
  return buttonIndex % 5 === 0;
};

/**
 * Convert color button to answer index for ALL rounds
 * Display order: A (Blue), B (Orange), C (Green), D (Yellow)
 * Buzzer values: Yellow=1, Green=2, Orange=3, Blue=4
 * 
 * Mapping:
 * - Blue (4) -> A (index 0)
 * - Orange (3) -> B (index 1)
 * - Green (2) -> C (index 2)
 * - Yellow (1) -> D (index 3)
 */
export const colorButtonToAnswerIndex = (buttonIndex) => {
  const colorIndex = buttonIndex % 5;
  // Map buzzer colors to display answer indices
  if (colorIndex === 4) return 0; // Blue -> A (index 0)
  if (colorIndex === 3) return 1; // Orange -> B (index 1)
  if (colorIndex === 2) return 2; // Green -> C (index 2)
  if (colorIndex === 1) return 3; // Yellow -> D (index 3)
  return null; // Red button (0) or invalid
};

/**
 * Get answer label from button index
 */
export const getAnswerLabel = (buttonIndex) => {
  const colorIndex = buttonIndex % 5;
  const labels = {
    1: 'Yellow (A)',
    2: 'Green (B)',
    3: 'Orange (C)',
    4: 'Blue (D)'
  };
  return labels[colorIndex] || null;
};