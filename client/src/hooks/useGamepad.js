import { useEffect, useRef } from 'react';
import { getBuzzerNumber, isRedButton, colorButtonToAnswerIndex } from '../utils/buzzerMapping';

/**
 * Custom hook to detect gamepad button presses
 * @param {Function} onButtonPress - Callback when button is pressed (buttonIndex, buzzerNumber)
 */
export const useGamepad = (onButtonPress) => {
  const pressedButtons = useRef(new Set());
  const animationFrameId = useRef(null);

  useEffect(() => {
    const checkGamepads = () => {
      try {
        const gamepads = navigator.getGamepads();
        if (!gamepads) {
          animationFrameId.current = requestAnimationFrame(checkGamepads);
          return;
        }

        for (let i = 0; i < gamepads.length; i++) {
          const gamepad = gamepads[i];
          if (!gamepad || !gamepad.connected) continue;

          // Check all buttons (B0-B19 for Logitech Buzz)
          gamepad.buttons.forEach((button, index) => {
            const isPressed = button.pressed;
            const buttonKey = `B${index}`;

            // Detect button press (not release)
            if (isPressed && !pressedButtons.current.has(buttonKey)) {
              pressedButtons.current.add(buttonKey);
              
              const buzzerNumber = getBuzzerNumber(index);
              
              // Call callback with button info
              if (onButtonPress) {
                onButtonPress({
                  buttonIndex: index,
                  buzzerNumber: buzzerNumber,
                  isRedButton: isRedButton(index),
                  answerIndex: colorButtonToAnswerIndex(index)
                });
              }
            } else if (!isPressed && pressedButtons.current.has(buttonKey)) {
              // Button released
              pressedButtons.current.delete(buttonKey);
            }
          });
        }
      } catch (error) {
        console.error('Error checking gamepads:', error);
      }

      animationFrameId.current = requestAnimationFrame(checkGamepads);
    };

    // Start checking for gamepads
    checkGamepads();

    // Listen for gamepad connected/disconnected events
    const handleGamepadConnected = (e) => {
      console.log('🎮 Gamepad connected:', e.gamepad.id);
    };

    const handleGamepadDisconnected = (e) => {
      console.log('🎮 Gamepad disconnected:', e.gamepad.id);
      pressedButtons.current.clear();
    };

    window.addEventListener('gamepadconnected', handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', handleGamepadDisconnected);

    // Cleanup
    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      window.removeEventListener('gamepadconnected', handleGamepadConnected);
      window.removeEventListener('gamepaddisconnected', handleGamepadDisconnected);
    };
  }, [onButtonPress]);
};