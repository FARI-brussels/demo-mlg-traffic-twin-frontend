<template>
  <div class="legend p-sm rounded-sm">
    <div class="legend-items">
      <div class="legend-item">
        <span class="legend-color  legend-color-bus"></span>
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
  z-index: 5;
  background: rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.3)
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
  height: 18px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  
  &-bus {
    background: #fff000;
  }
  &-tunnel {
    background: #0068ff;
  }
  &-closed {
    background: #ff0000;
  }
}

</style>
