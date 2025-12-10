<template>
  <div
    class="sidebar"
    :class="{ 
      expanded: activePanel !== null,
      collapsed: collapsed
    }"
  >
    <!-- Nav buttons on the left -->
    <div class="nav-button-group">
      <button
        class="sidebar-toggle-btn"
        @click="toggleCollapsed"
        :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      >
        <font-awesome-icon :icon="['fas', collapsed ? 'angles-right' : 'angles-left']" />
      </button>

      <button
        v-for="item in items"
        :key="item.id"
        class="nav-button"
        :class="{ selected: activePanel === item.id }"
        @click="togglePanel(item.id)"
      >
        <span class="nav-icon">
          <font-awesome-icon :icon="item.icon" />
        </span>
        <span class="nav-label" v-show="!collapsed">{{ item.label }}</span>
        
        <!-- Optional badge for counts -->
        <span 
          v-if="item.badge !== undefined && item.badge !== null"
          class="nav-badge"
          v-show="!collapsed"
        >
          {{ item.badge }}
        </span>
      </button>
    </div>

    <!-- Panel wrapper for expanded content -->
    <div class="panel-wrapper" :class="{ open: activePanel !== null }">
      <Transition name="card-swipe">
        <div v-show="activePanel" class="panel-container" key="panel">
          <button 
            @click="activePanel = null" 
            class="panel-close-btn" 
            aria-label="Close panel"
          >
            <font-awesome-icon :icon="['fas', 'xmark']" />
          </button>

          <div class="panel-content">
            <slot :active-panel="activePanel" />
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

export interface SidebarItem {
  id: string
  label: string
  icon: string[]
  badge?: number | string
}

const props = defineProps<{
  items: SidebarItem[]
  defaultCollapsed?: boolean
}>()

const collapsed = ref(props.defaultCollapsed ?? false)
const activePanel = ref<string | null>(null)

const toggleCollapsed = () => {
  collapsed.value = !collapsed.value
}

const togglePanel = (panelId: string) => {
  activePanel.value = activePanel.value === panelId ? null : panelId
}

defineExpose({
  activePanel,
  collapsed,
  closePanel: () => activePanel.value = null,
  openPanel: (id: string) => activePanel.value = id
})
</script>

<style scoped>
.sidebar {
  position: absolute;
  height: 85%;
  left: 2%;
  top: 2%;
  width: 15rem;
  background: rgba(255, 255, 255, 0.3);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.1);
  z-index: 100;
}

.sidebar.collapsed {
  width: 5rem;
}

.sidebar.expanded {
  width: 32%;
  min-width: 24rem;
  max-width: 38rem;
}

.nav-button-group {
  width: 15rem;
  padding: 1.5rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  border-right: 1px solid rgba(255, 255, 255, 0.3);
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 2;
}

.sidebar.collapsed .nav-button-group {
  width: 5rem;
}

.sidebar-toggle-btn {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 12px;
  background: rgba(25, 118, 210, 0.1);
  border: 1px solid rgba(25, 118, 210, 0.2);
  color: #1976d2;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 1rem 0 1rem;
  transition: all 0.2s ease;
}

.sidebar-toggle-btn:hover {
  background: rgba(25, 118, 210, 0.2);
  transform: scale(1.05);
}

.sidebar-toggle-btn:active {
  transform: scale(0.95);
}

.nav-button {
  position: relative;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 0.95rem;
  margin: 0 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  cursor: pointer;
  transition: all 0.2s ease;
  color: #333;
  font-weight: 500;
  white-space: nowrap;
}

.sidebar.collapsed .nav-button {
  justify-content: center;
  padding: 0.85rem;
}

.nav-button:hover {
  background: rgba(0, 0, 0, 0.06);
}

.nav-button.selected {
  background: rgba(25, 118, 210, 0.12);
  color: #1976d2;
}

.nav-button.selected:hover {
  background: rgba(25, 118, 210, 0.18);
}

.nav-icon {
  font-size: 1.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: opacity 0.3s ease;
}

.sidebar.collapsed .nav-label {
  opacity: 0;
  width: 0;
}

.nav-badge {
  background: rgba(25, 118, 210, 0.15);
  color: #1976d2;
  padding: 0.15rem 0.5rem;
  border-radius: 10px;
  font-size: 0.8rem;
  font-weight: 600;
  min-width: 1.5rem;
  text-align: center;
}

.panel-wrapper {
  position: absolute;
  left: 15rem;
  top: 0;
  width: calc(100% - 15rem);
  height: 100%;
  pointer-events: none;
  transition: left 0.4s cubic-bezier(0.4, 0, 0.2, 1), 
              width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.sidebar.collapsed .panel-wrapper {
  left: 5rem;
  width: calc(100% - 5rem);
}

.panel-wrapper.open {
  pointer-events: auto;
}

.panel-container {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(20px);
  border-radius: 0 20px 20px 0;
  box-shadow: -10px 0 35px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  transform-origin: left center;
}

.card-swipe-enter-active,
.card-swipe-leave-active {
  transition: transform 0.45s cubic-bezier(0.32, 0, 0.1, 1), 
              opacity 0.35s ease;
}

.card-swipe-enter-from {
  transform: translateX(-110%) scale(0.94);
  opacity: 0;
}

.card-swipe-leave-to {
  transform: translateX(-110%) scale(0.94);
  opacity: 0;
}

.panel-close-btn {
  position: absolute;
  top: 1.25rem;
  right: 1.25rem;
  z-index: 10;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.08);
  border: none;
  font-size: 1.3rem;
  color: #666;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  backdrop-filter: blur(8px);
}

.panel-close-btn:hover {
  background: rgba(0, 0, 0, 0.12);
  color: #1976d2;
  transform: scale(1.08);
}

.panel-close-btn:active {
  transform: scale(0.92);
}

.panel-content {
  padding: 2.5rem 2rem;
  height: 100%;
  overflow-y: auto;
  position: relative;
}

.panel-content::-webkit-scrollbar {
  width: 8px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.04);
  border-radius: 10px;
}

.panel-content::-webkit-scrollbar-thumb {
  background: rgba(25, 118, 210, 0.3);
  border-radius: 10px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: rgba(25, 118, 210, 0.5);
}

@media (max-width: 768px) {
  .sidebar.expanded {
    width: 85%;
    max-width: none;
  }
}
</style>