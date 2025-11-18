<template>
  <div
    v-if="showAppBar"
    :class="['app-bar', { 'app-bar--scrolled': isScrolled }]"
  >
    <nav class="app-bar__nav">
      <div class="app-bar__tabs">
        <router-link
          v-for="tab in tabs"
          :key="tab.id"
          :to="tab.route"
          class="app-bar__tab"
          :class="{ 'app-bar__tab--active': isActiveRoute(tab.route) }"
        >
          <span
            v-if="tab.icon"
            class="app-bar__tab-icon"
            v-html="tab.icon"
          ></span>
          <span class="app-bar__tab-label">{{ tab.label }}</span>

          <div v-if="tab.notification" class="app-bar__notification">
            <div
              v-if="tab.notification.type === 'loading'"
              class="spinner"
            ></div>
            <svg
              v-else-if="tab.notification.type === 'success'"
              class="icon-check"
              viewBox="0 0 24 24"
            >
              <path
                d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
              />
            </svg>
            <div
              v-else-if="tab.notification.type === 'info'"
              :class="[
                'notification-dot',
                { 'notification-dot--pulse': tab.notification.pulse },
              ]"
            ></div>
          </div>
        </router-link>
      </div>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import { useAppBar } from "@/composables/useAppBar";

const route = useRoute();
const { tabs, showAppBar } = useAppBar();

const isScrolled = ref(false);

const isActiveRoute = (tabRoute: string) => route.path === tabRoute;

const handleScroll = () => (isScrolled.value = window.scrollY > 20);

onMounted(() => window.addEventListener("scroll", handleScroll));
onUnmounted(() => window.removeEventListener("scroll", handleScroll));
</script>

<style lang="scss" scoped>
.app-bar {
  position: sticky;
  top: 0;
  left: 0;
  right: 0;
  background-color: #2e4fbf;
  padding: 1rem 0;
  z-index: 1000;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

  &--scrolled {
    top: 1%;
    padding: 1rem 0;
    margin: 0.75rem;
    border-radius: 16px;
    backdrop-filter: blur(10px);
    background-color: #2e4fbfe4;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    .app-bar__tabs {
      color: black;
    }
  }
}

.app-bar__nav {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 2rem;
  transition: padding 0.4s cubic-bezier(0.4, 0, 0.2, 1);

  .app-bar--scrolled & {
    padding: 0 1.5rem;
  }
}

.app-bar__tabs {
  display: flex;
  gap: 1rem;
}

.app-bar__tab {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem;
  color: rgba(255, 255, 255, 1);
  text-decoration: none;
  font-weight: 500;
  font-size: 0.95rem;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;

  &::before {
    content: "";
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, #fff, rgba(255, 255, 255, 0.8));
    transform: translateX(-100%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  }

  &:hover {
    border-color: rgba(255, 255, 255, 0.3);
    color: #fff;
    transform: translateY(-2px);
  }

  &--active {
    border-color: rgba(255, 255, 255, 0.4);
    color: #fff;

    &::before {
      transform: translateX(0);
    }
  }
}

.app-bar__tab-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;

  :deep(svg) {
    width: 100%;
    height: 100%;
    fill: currentColor;
  }
}

.app-bar__tab-label {
  white-space: nowrap;
}

.app-bar__notification {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: 0.25rem;
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.icon-check {
  width: 18px;
  height: 18px;
  fill: #4ade80;
  filter: drop-shadow(0 0 4px rgba(74, 222, 128, 0.5));
  animation: checkmark-appear 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes checkmark-appear {
  0% {
    transform: scale(0) rotate(-45deg);
    opacity: 0;
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}

.notification-dot {
  width: 8px;
  height: 8px;
  background: #fbbf24;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.2);

  &--pulse {
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.6;
    transform: scale(1.2);
  }
}

// Responsive
@media (max-width: 768px) {
  .app-bar__tabs {
    gap: 0.375rem;
  }

  .app-bar__tab {
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
  }

  .app-bar__tab-label {
    display: none;
  }

  .app-bar__tab-icon {
    margin: 0;
  }
}
</style>
