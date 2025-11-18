<template>
  <div class="legend bg-color-white p-xs rounded-md">
    <h4 class="legend-title">Legend</h4>
    <div class="legend-items">
      <div class="legend-item">
        <span class="legend-color legend-color-bus"></span>
        <span>Bus/taxi lane</span>
      </div>
      <div class="legend-item">
        <span class="legend-color legend-color-tunnel"></span>
        <span>Tunnel lane</span>
      </div>
      <div class="legend-item">
        <span class="legend-color legend-color-closed"></span>
        <span>Closed lane</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.legend {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  opacity: 0.95;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  z-index: 5;
}

.legend-title {
  margin: 0 0 8px 0;
  font-size: 14px;
  font-weight: 600;
}

.legend-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-color {
  display: inline-block;
  width: 18px;
  height: 12px;
  border: 1px solid #ccc;
}

.legend-color-bus {
  background: #fff000;
}

.legend-color-tunnel {
  background: #0068ff;
}

.legend-color-closed {
  background: #ff0000;
}
</style>
