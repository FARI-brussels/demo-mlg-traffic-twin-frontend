<template>
  <div class="wrapper rounded-sm">
    <div class="bg-color-white p-sm rounded-sm mb-sm">
      <div class="container">
        <label for="start-time">Start Time:</label>
        <input
          type="time"
          id="start-time"
          step="1"
          v-model="startTime"
          class="time-input bg-color-primary color-white rounded-sm"
        />
      </div>

      <div class="mt-xs container">
        <label for="stop-time">Stop Time:</label>
        <input
          type="time"
          id="stop-time"
          step="1"
          v-model="stopTime"
          class="time-input bg-color-primary color-white rounded-sm"
        />
      </div>

      <div v-if="!store.routes" class="mt-xs container">
        <label for="insertion-rate">Insertion rate (veh/hr):</label>
        <input
          type="number"
          id="insertion-rate"
          min="100"
          step="100"
          class="number-input bg-color-primary rounded-sm color-white"
          v-model.number="insertionRate"
        />
      </div>

      <div class="checkbox-group">
        <label class="checkbox-label">
          <input
            type="checkbox"
            v-model="computeAllFcd"
            class="checkbox-input"
          />
          <span>Compute all FCD</span>
        </label>
      </div>

      <div class="button-group">
        <button
          @click="handleSimulate"
          :disabled="simulation.loading.value"
          class="bg-color-primary color-white p-xs rounded-md btn-full"
        >
          {{ simulation.loading.value ? "Simulating…" : "Simulate" }}
        </button>
      </div>
    </div>
    <h3 class="form-title">Precomputed simulations</h3>
    <div class="precomputed-simulations p-sm rounded-sm mt-xs">
      <button
        @click="handleLoadPrecomputedSimulation('simulation1')"
        :disabled="simulation.loading.value"
        class="bg-color-primary color-white p-xs rounded-md btn-full"
      >
        Tulipe flagey blocked, synthetic
      </button>
      <button
        @click="handleLoadPrecomputedSimulation('simulation2')"
        :disabled="simulation.loading.value"
        class="bg-color-primary color-white p-xs rounded-md btn-full"
      >
        Load simulation 2
      </button>
      <button
        @click="handleLoadPrecomputedSimulation('simulation3')"
        :disabled="simulation.loading.value"
        class="bg-color-primary color-white p-xs rounded-md btn-full"
      >
        Load simulation 3
      </button>
    </div>
    <div
      v-if="simulation.loading.value"
      class="status-message status-processing"
    >
      Processing… Please wait.
    </div>
    <div v-if="simulation.error.value" class="status-message status-error">
      {{ simulation.error.value }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useAppStore } from "@/stores";
import { useSimulation } from "@/composables/useSimulation";
import type { ClosedRoad } from "@/types";
import { useRouter } from "vue-router";

const props = defineProps<{
  closedRoads: ClosedRoad[];
}>();

const store = useAppStore();
const simulation = useSimulation();

const startTime = ref("00:00:00");
const stopTime = ref("01:00:00");
const insertionRate = ref(store.insertionRate || 3000);
const computeAllFcd = ref(false);

const router = useRouter();

async function handleSimulate() {
  // Build scenario payloads from global store state (multi-scenario support)
  const scenarios =
    store.closedRoadScenarios.length > 0
      ? store.closedRoadScenarios
      : [
          {
            id: "scenario-1",
            name: "Scenario 1",
            closedRoads: props.closedRoads.map((c) => ({
              id: c.id,
              label: c.label,
            })),
          },
        ];

  const scenarioPayloads = scenarios.map((s) => {
    const closedEdges = [
      ...new Set(s.closedRoads.map((x) => x.id.replace(/_\d+$/, ""))),
    ];
    return {
      id: s.id,
      name: s.name,
      closedEdges,
    };
  });

  await simulation.runMultiScenarioSimulation({
    startTime: startTime.value,
    stopTime: stopTime.value,
    insertionRate: insertionRate.value,
    computeAllFcd: computeAllFcd.value,
    scenarios: scenarioPayloads,
  });
}

async function handleLoadPrecomputedSimulation(
  simulationType: "simulation1" | "simulation2" | "simulation3",
) {
  await simulation.loadPrecomputedSimulation(simulationType)
    router.push("/results")
}

defineExpose({ simulation });
</script>

<style scoped lang="scss">
.wrapper {
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
}
.checkbox-group {
  margin-top: 10px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.checkbox-input {
  cursor: pointer;
}

.button-group {
  margin-top: 10px;
}

.precomputed-simulations {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.status-message {
  margin-top: 8px;
}

.status-processing {
  color: #666;
}

.status-error {
  color: #a00;
}

.container {
  display: flex;
  flex-direction: column;
  width: 100%;
}

.time-input,
.number-input {
  // width: 100%;
  padding: 0.65rem 0.75rem;
  border: none;
  font-size: 0.9rem;
  transition: all 0.2s;

  &:focus {
    outline: none;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.2);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

input[type="time"]::-webkit-calendar-picker-indicator {
  filter: invert(1); /* makes it white */
  opacity: 0.8;
}

input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
</style>
