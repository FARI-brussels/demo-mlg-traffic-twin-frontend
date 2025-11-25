<template>
  <div
    v-if="showBadge"
    class="animated-count-badge"
    :class="{ loading: loading, collapsed: collapsed }"
  >
    <div v-if="loading" class="badge-spinner"></div>

    <transition v-else name="count" mode="out-in">
      <span :key="displayedCount" class="count-number">
        {{ displayedCount }}
      </span>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { whenever } from '@vueuse/core'

const props = defineProps<{
  count: number 
  loading?: boolean
  collapsed?: boolean 
}>()

const displayedCount = ref(0)
const targetCount = computed(() => props.count)
const showBadge = computed(() => props.loading || targetCount.value > 0)

whenever(targetCount, (newVal) => {
  if (props.loading) {
    displayedCount.value = newVal
    return
  }

  const start = displayedCount.value
  const end = newVal
  const duration = 420
  const startTime = performance.now()

  const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

  const step = (now: number) => {
    const progress = Math.min((now - startTime) / duration, 1)
    displayedCount.value = Math.round(start + (end - start) * easeOutCubic(progress))

    if (progress < 1) {
      requestAnimationFrame(step)
    }
  }

  requestAnimationFrame(step)
}, { immediate: true })

onMounted(() => {
  displayedCount.value = props.count
})
</script>

<style scoped>
.animated-count-badge {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  background: linear-gradient(135deg, #e91e63, #d81b60);
  color: white;
  font-size: 0.7rem;
  font-weight: 700;
  min-width: 20px;
  height: 20px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.35rem;
  box-shadow: 0 2px 8px rgba(233, 30, 99, 0.4);
  overflow: hidden;
  transition: all 0.2s ease;
  z-index: 1;
}

.animated-count-badge.collapsed {
  right: -0.25rem;
  top: -0.25rem;
}

.animated-count-badge.loading {
  animation: pulse 1.6s ease-in-out infinite;
}

.badge-spinner {
  width: 12px;
  height: 12px;
  border: 2px solid transparent;
  border-top: 2px solid white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.count-number {
  min-width: 12px;
  text-align: center;
}

/* Transitions */
.count-enter-active,
.count-leave-active {
  transition: all 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}

.count-enter-from,
.count-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.8);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.14); }
}
</style>