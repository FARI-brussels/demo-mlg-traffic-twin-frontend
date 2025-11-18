<!-- src/components/AnimationControls.vue -->
<template>
  <div class="animation-controls bg-color-white p-sm rounded-sm" style="margin-top: 1rem">
    <!-- Play / Pause -->
    <div class="row" style="display: flex; gap: 8px; margin: 6px 0">
      <button @click="animationSettings.isPlaying = true" class="bg-color-primary color-white p-xs rounded-sm control-button">▸ </button>
      <button @click="animationSettings.isPlaying = false" class="bg-color-secondary color-white p-xs rounded-sm control-button"> ⏸ </button>
    </div>

    <!-- Speed -->
    <div
      class="row"
      style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
    >
      <label for="speed">Speed</label>
      <select id="speed" v-model.number="animationSettings.speed">
        <option :value="0.5">0.5x</option>
        <option :value="1">1x</option>
        <option :value="2">2x</option>
        <option :value="5">5x</option>
        <option :value="10">10x</option>
        <option :value="30">30x</option>
        <option :value="60">60x</option>
      </select>
    </div>

    <!-- Time Slider -->
    <div
      class="row"
      style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
    >
      <label for="time">Time</label>
      <input
        id="time"
        type="range"
        :min="timeRange.min"
        :max="timeRange.max"
        step="0.1"
        v-model.number="animationSettings.currentTime"
      />
      <div style="min-width: 64px; text-align: right">
        {{ animationSettings.currentTime.toFixed(1) }} s
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">

const animationSettings = defineModel<{
  isPlaying: boolean;
  speed: 0.5 | 1 | 2 | 5 | 10 | 30 | 60;
  currentTime: number;
}>("animationSettings", { required: true });

defineProps<{
  timeRange: { min: number; max: number };
}>();
</script>

<style scoped lang="scss">

.animation-controls {
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
}

.control-button {
  font-size: 1.5rem;
  height: 40px;
  width: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 9999px;
}
</style>
