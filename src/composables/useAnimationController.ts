import { ref, watch, type Ref } from "vue";

export function useAnimationController(
  minTimeRef: Ref<number>,
  maxTimeRef: Ref<number>,
  onUpdate: () => void,
) {
  const currentTime = ref(minTimeRef.value);
  const playing = ref(true);
  const speed = ref(1);

  let animationFrameId: number | null = null;
  let lastTimestamp: number | null = null;
  let lastUpdateTime: number = minTimeRef.value;
  const UPDATE_THRESHOLD = 0.016; // ~60fps, only update if time changed significantly

  function animate(timestamp: number) {
    if (!playing.value) {
      animationFrameId = requestAnimationFrame(animate);
      lastTimestamp = timestamp;
      return;
    }

    if (lastTimestamp === null) lastTimestamp = timestamp;

    const deltaTime = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    currentTime.value += deltaTime * speed.value;

    // Use reactive refs for min/max boundaries
    const minT = minTimeRef.value;
    const maxT = maxTimeRef.value;

    if (currentTime.value > maxT) {
      currentTime.value = minT;
      lastUpdateTime = minT;
    }

    // Only trigger onUpdate if time changed enough (throttle updates)
    if (Math.abs(currentTime.value - lastUpdateTime) >= UPDATE_THRESHOLD) {
      onUpdate();
      lastUpdateTime = currentTime.value;
    }
    animationFrameId = requestAnimationFrame(animate);

  }

  function start() {
    if (animationFrameId === null) {
      animationFrameId = requestAnimationFrame(animate);
    }
  }

  function stop() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      lastTimestamp = null;
    }
  }

  function play() {
    playing.value = true;
  }

  function pause() {
    playing.value = false;
  }

  function reset() {
    currentTime.value = minTimeRef.value;
  }

  function setTime(time: number) {
    currentTime.value = Math.max(minTimeRef.value, Math.min(maxTimeRef.value, time));
  }

  // Watch for manual time changes (slider)
  watch(currentTime, () => {
    if (!playing.value) {
      onUpdate();
    }
  });

  // Watch for time range changes and reset if currentTime is out of bounds
  watch([minTimeRef, maxTimeRef], ([minT, maxT]) => {
    if (currentTime.value < minT || currentTime.value > maxT) {
      currentTime.value = minT;
      lastUpdateTime = minT;
    }
  });

  return {
    currentTime,
    playing,
    speed,
    start,
    stop,
    play,
    pause,
    reset,
    setTime,
  };
}
