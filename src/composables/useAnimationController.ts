import { ref, watch } from "vue";

export function useAnimationController(
  minTime: number,
  maxTime: number,
  onUpdate: () => void,
) {
  const currentTime = ref(minTime);
  const playing = ref(true);
  const speed = ref(1);

  let animationFrameId: number | null = null;
  let lastTimestamp: number | null = null;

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

    if (currentTime.value > maxTime) {
      currentTime.value = minTime;
    }

    onUpdate();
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
    currentTime.value = minTime;
  }

  function setTime(time: number) {
    currentTime.value = Math.max(minTime, Math.min(maxTime, time));
  }

  // Watch for manual time changes (slider)
  watch(currentTime, () => {
    if (!playing.value) {
      onUpdate();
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
