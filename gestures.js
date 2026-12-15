// Gesture detection engine for MediaPipe Face Landmarker results

export class GestureDetector {
  constructor() {
    this.mode = 'eyebrows'; // 'eyebrows' | 'headTilt' | 'wink'
    this.threshold = 0.42;  // 0.20 .. 0.80
    this.cooldownMs = 1200; // ms between triggers
    this.holdMs = 140;      // ms gesture must stay above threshold

    this.lastTriggerAt = 0;
    this.holdStartAt = null;
    this.holdDirection = null;
    this.armed = true;
  }

  configure({ mode, threshold, cooldownMs }) {
    if (mode !== undefined && mode !== this.mode) {
      this.mode = mode;
      this.reset();
    }
    if (threshold !== undefined) this.threshold = Number(threshold);
    if (cooldownMs !== undefined) this.cooldownMs = Number(cooldownMs);
  }

  reset() {
    this.holdStartAt = null;
    this.holdDirection = null;
    this.armed = true;
  }

  /**
   * Processes one MediaPipe FaceLandmarker result frame.
   * Returns { level, direction, triggered, label }
   *   - level: 0..1 normalized intensity for UI meter
   *   - direction: 'down' | 'up' | null (active gesture direction)
   *   - triggered: 'down' | 'up' | null (non-null only on the exact trigger frame)
   */
  update(result, nowMs) {
    const categories = result?.faceBlendshapes?.[0]?.categories || [];
    const landmarks = result?.faceLandmarks?.[0] || null;

    if (!landmarks && categories.length === 0) {
      this.holdStartAt = null;
      this.holdDirection = null;
      return { level: 0, direction: null, triggered: null, faceFound: false };
    }

    const { level, candidateDirection } = this._evaluateFrame(categories, landmarks);
    const releaseThreshold = this.threshold * 0.65;

    // Re-arm once the user relaxes the gesture
    if (!this.armed && level < releaseThreshold) {
      this.armed = true;
    }

    let triggered = null;

    if (this.armed && candidateDirection && level >= this.threshold) {
      if (this.holdDirection !== candidateDirection) {
        this.holdDirection = candidateDirection;
        this.holdStartAt = nowMs;
      } else if (
        nowMs - this.holdStartAt >= this.holdMs &&
        nowMs - this.lastTriggerAt >= this.cooldownMs
      ) {
        triggered = candidateDirection;
        this.lastTriggerAt = nowMs;
        this.armed = false;
        this.holdStartAt = null;
        this.holdDirection = null;
      }
    } else {
      this.holdStartAt = null;
      this.holdDirection = null;
    }

    return {
      level: Math.max(0, Math.min(1, level)),
      direction: candidateDirection,
      triggered,
      faceFound: true,
    };
  }

  _getScore(categories, name) {
    for (let i = 0; i < categories.length; i++) {
      if (categories[i].categoryName === name) return categories[i].score;
    }
    return 0;
  }

  _evaluateFrame(categories, landmarks) {
    if (this.mode === 'eyebrows') {
      const inner = this._getScore(categories, 'browInnerUp');
      const left = this._getScore(categories, 'browOuterUpLeft');
      const right = this._getScore(categories, 'browOuterUpRight');
      const level = inner * 0.4 + left * 0.3 + right * 0.3;
      return {
        level,
        candidateDirection: level >= this.threshold ? 'down' : null,
      };
    }

    if (this.mode === 'headTilt') {
      if (!landmarks || landmarks.length < 264) {
        return { level: 0, candidateDirection: null };
      }
      // 33 = subject's right eye outer corner, 263 = subject's left eye outer corner
      const rightEye = landmarks[33];
      const leftEye = landmarks[263];
      const dx = leftEye.x - rightEye.x;
      const dy = leftEye.y - rightEye.y;
      // Positive angle = head tilted toward user's right shoulder
      const tiltRightDeg = (-Math.atan2(dy, dx) * 180) / Math.PI;
      // Normalize 35 degrees -> 1.0
      const level = Math.min(1, Math.abs(tiltRightDeg) / 35);
      let candidateDirection = null;
      if (level >= this.threshold) {
        candidateDirection = tiltRightDeg > 0 ? 'down' : 'up';
      }
      return { level, candidateDirection };
    }

    if (this.mode === 'wink') {
      const blinkRight = this._getScore(categories, 'eyeBlinkRight');
      const blinkLeft = this._getScore(categories, 'eyeBlinkLeft');
      const otherEyeMaxOpen = 0.28;

      // Ignore normal two-eye blinks
      const rightWink = blinkLeft < otherEyeMaxOpen ? blinkRight : 0;
      const leftWink = blinkRight < otherEyeMaxOpen ? blinkLeft : 0;

      if (rightWink >= leftWink) {
        return {
          level: rightWink,
          candidateDirection: rightWink >= this.threshold ? 'down' : null,
        };
      }
      return {
        level: leftWink,
        candidateDirection: leftWink >= this.threshold ? 'up' : null,
      };
    }

    return { level: 0, candidateDirection: null };
  }
}
