<template>
  <div class="wrapper">
    <h4 class="form-title">Network</h4>
    <div class="form-group bg-color-white p-sm rounded-sm mt-xs mb-sm">
      <div class="form-field">
        <label for="network-select" class="form-label">Select Network:</label>

        <select
          id="network-select"
          v-model="networkLoader.selectedNetwork.value"
          @change="handleLoadNetwork"
          :disabled="networkLoader.loading.value"
          class="sr-only"
        >
          <option value="">-- Choose a network --</option>
          <option
            v-for="net in networkLoader.availableNetworks.value"
            :key="net"
            :value="net"
          >
            {{ net }}
          </option>
        </select>

        <div
          class="custom-select mb-sm"
          ref="wrapperNetwork"
          :class="{ disabled: networkLoader.loading.value }"
        >
          <button
            type="button"
            class="custom-select__trigger rounded-sm"
            :aria-expanded="networkOpen"
            :aria-controls="networkId"
            @click="toggleNetwork"
            :disabled="networkLoader.loading.value"
          >
            <span class="custom-select__value">
              {{ networkDisplay }}
            </span>
            <svg
              class="custom-select__icon"
              :class="{ rotated: networkOpen }"
              viewBox="0 0 12 12"
              fill="none"
            >
              <path
                d="M2 4.5L6 8.5L10 4.5"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </button>

          <transition name="fade">
            <ul
              v-if="networkOpen"
              :id="networkId"
              class="custom-select__menu bg-color-white p-xs"
            >
              <li
                v-for="net in networkLoader.availableNetworks.value"
                :key="net"
                class="custom-select__item rounded-sm"
                :class="{
                  'bg-color-secondary': net === networkLoader.selectedNetwork.value,
                }"
                @click="selectNetwork(net)"
              >
                {{ net }}
              </li>
            </ul>
          </transition>
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">Upload Network (.net.xml):</label>

        <label
          class="file-upload"
          :class="{ disabled: networkLoader.loading.value }"
        >
          <input
            type="file"
            accept=".xml,.net.xml"
            @change="handleNetworkFileUpload"
            :disabled="networkLoader.loading.value"
            class="file-upload__input"
          />

          <div class="file-upload__button bg-color-primary rounded mx-auto">
            <!-- <svg class="file-upload__icon" viewBox="0 0 20 20" fill="none">
              <path
                d="M14 13L10 9L6 13M10 9V17M4 16H16C17.1046 16 18 15.1046 18 14V6C18 4.89543 17.1046 4 16 4H4C2.89543 4 2 4.89543 2 6V14C2 15.1046 2.89543 16 4 16Z"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg> -->
            <span class="file-upload__text color-white">
              {{ networkFileName || "Choose file" }}
            </span>
          </div>
        </label>
      </div>

      <div class="form-field">
        <button
          @click="$emit('toggle-box-select')"
          :disabled="networkLoader.loading.value"
          class="bg-color-primary color-white p-xs rounded-md btn-full mt-md"
        >
          {{ boxSelectMode ? "Cancel Box Select" : "Draw Bounding Box" }}
        </button>
      </div>
    </div>

    <h4 class="form-title">Calibrated Routes</h4>
    <div class="form-group bg-color-white p-sm rounded-sm mt-xs">
      <div class="form-field">
        <label for="route-select" class="form-label">Select Route:</label>

        <select
          id="route-select"
          v-model="networkLoader.selectedRoute.value"
          @change="networkLoader.loadSelectedRoute()"
          :disabled="networkLoader.loading.value || !networkLoader.availableRoutes.value.length"
          class="sr-only"
        >
          {{
            networkLoader.availableRoutes.value
          }}
          <option value="">-- No route (generate random) --</option>
          <option
            v-for="route in networkLoader.availableRoutes.value"
            :key="route"
            :value="route"
          >
            {{ route }}
          </option>
        </select>

        <div
          class="custom-select"
          :class="{
            disabled:
              networkLoader.loading.value ||
              networkLoader.availableRoutes.value.length === 0,
          }"
        >
          <button
            type="button"
            class="custom-select__trigger rounded-sm"
            :aria-expanded="routeOpen"
            :aria-controls="routeId"
            @click="toggleRoute"
            :disabled="networkLoader.loading.value || !networkLoader.availableRoutes.value.length"
          >
            <span class="custom-select__value">
              {{ routeDisplay }}
            </span>
            <svg class="custom-select__icon" viewBox="0 0 12 12" fill="none">
              <path
                d="M2 4.5L6 8.5L10 4.5"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </button>

          <transition name="fade">
            <ul
              v-if="routeOpen"
              :id="routeId"
              class="custom-select__menu bg-color-blue-light p-xs"
            >
              <li
                v-for="route in networkLoader.availableRoutes.value"
                :key="route"
                class="custom-select__item rounded-sm"
                :class="{
                  selected: route === networkLoader.selectedRoute.value,
                }"
                @click="selectRoute(route)"
              >
                {{ route }}
              </li>
            </ul>
          </transition>
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">Upload Custom Routes (.xml):</label>

        <label
          class="file-upload"
          :class="{ disabled: networkLoader.loading.value }"
        >
          <input
            type="file"
            accept=".xml"
            @change="handleRouteFileUpload"
            :disabled="networkLoader.loading.value"
            class="file-upload__input"
          />

          <div class="file-upload__button bg-color-primary rounded">
            <!-- <svg class="file-upload__icon" viewBox="0 0 20 20" fill="none">
              <path
                d="M14 13L10 9L6 13M10 9V17M4 16H16C17.1046 16 18 15.1046 18 14V6C18 4.89543 17.1046 4 16 4H4C2.89543 4 2 4.89543 2 6V14C2 15.1046 2.89543 16 4 16Z"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-l  inejoin="round"
              />
            </svg> -->
            <span class="file-upload__text color-white">
              {{ routeFileName || "Choose file" }}
            </span>
          </div>
        </label>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, computed } from "vue";
import { useNetworkLoader } from "@/composables/useNetworkLoader";
import { onClickOutside } from "@vueuse/core";

defineProps<{
  boxSelectMode: boolean;
}>();

const emit = defineEmits<{
  "toggle-box-select": [];
  "network-loaded": [];
}>();

const networkLoader = useNetworkLoader();
const networkFileName = ref<string>("");

const routeFileName = ref<string>("");

async function handleLoadNetwork() {
  await networkLoader.loadSelectedNetwork();
  emit("network-loaded");
}

async function handleNetworkFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  networkFileName.value = file.name; // ← show name
  await networkLoader.handleNetworkUpload(file);
  emit("network-loaded");
  input.value = "";
  networkFileName.value = "";
}

async function handleRouteFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  routeFileName.value = file.name;
  await networkLoader.handleRouteUpload(file);
  input.value = "";
  routeFileName.value = "";
}

onMounted(async () => {
  await networkLoader.loadAvailableNetworks();
  networkLoader.selectedNetwork.value = "tulipe";
  // networkLoader.selectedNetwork.value = "tulipe";
  await handleLoadNetwork();

  console.log(networkLoader.availableNetworks.value)
});

const networkOpen = ref(false);
const routeOpen = ref(false);

const networkId = "network-menu";
const routeId = "route-menu";

const networkDisplay = computed(() => {
  const val = networkLoader.selectedNetwork.value;
  return val || "-- Choose a network --";
});

const routeDisplay = computed(() => {
  const val = networkLoader.selectedRoute.value;
  return val || "-- No route (generate random) --";
});

function toggleNetwork() {
  networkOpen.value = !networkOpen.value;
  routeOpen.value = false;
}
function toggleRoute() {
  routeOpen.value = !routeOpen.value;
  networkOpen.value = false;
}

function selectNetwork(net: string) {
  networkLoader.selectedNetwork.value = net;
  handleLoadNetwork();
  networkOpen.value = false;
}
function selectRoute(route: string) {
  networkLoader.selectedRoute.value = route;
  networkLoader.loadSelectedRoute();
  routeOpen.value = false;
}

const wrapperNetwork = ref<HTMLElement | null>(null);
onClickOutside(wrapperNetwork, () => (networkOpen.value = false));


defineExpose({ networkLoader });
</script>

<style scoped lang="scss">
.wrapper {
  display: flex;
  flex-direction: column;
  flex: 0 0 100%;
}

.rotated {
  transform: rotate(180deg);
}

/* ---------- SR-ONLY (screen-reader) ---------- */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ---------- CUSTOM SELECT ---------- */
.custom-select {
  position: relative;
  font-family: inherit;
}
.custom-select.disabled .custom-select__trigger {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Trigger (looks like a text input) */
.custom-select__trigger {
  width: 100%;
  // border-radius: 6px;
  padding: 0.75rem;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.2s;
}
.custom-select__trigger:hover:not(:disabled) {
  border-color: var(--primary, #2196f3);
}
.custom-select__trigger:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.2);
}

/* Arrow */
.custom-select__icon {
  width: 1.1rem;
  height: 1.1rem;
  margin-left: 0.5rem;
  pointer-events: none;
  transition: transform 0.2s;
}
.custom-select[aria-expanded="true"] .custom-select__icon {
  transform: rotate(180deg);
}

/* Dropdown menu */
.custom-select__menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  border-radius: 6px;
  overflow-y: auto;
  z-index: 20;
  list-style: none;
  margin: 0;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.3)
}

.custom-select__item {
  padding: 0.5rem 0.75rem;
  cursor: pointer;
  transition: background 0.15s;
}
.custom-select__item:hover {
  background: lightgray;
}
.custom-select__item.selected {
  color: #fff;
  font-weight: 600;
}

/* Fade transition */
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.15s,
    transform 0.15s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.file-upload {
  display: block;
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.2s ease;
}

.file-upload.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

.file-upload__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  overflow: hidden;
  z-index: -1;
}

.file-upload__button {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  justify-content: center;
  // background: var(--bg-color-primary, #1976d2);
  // color: white;
  padding: 0.75rem 1rem;
  // border-radius: 8px;
  font-size: 0.85rem;
  // font-weight: 500;
  transition: all 0.2s ease;
  // width: 100%;
  // box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.file-upload__button:hover:not(.disabled) {
  background: #1565c0;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.file-upload__button:active:not(.disabled) {
  transform: translateY(0);
}

.file-upload__icon {
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
  // margin-right: auto;
}

.file-upload__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

}

/* Optional: Drag-over glow */
.file-upload.drag-over .file-upload__button {
  background: #0d47a1;
  box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.3);
}
</style>
