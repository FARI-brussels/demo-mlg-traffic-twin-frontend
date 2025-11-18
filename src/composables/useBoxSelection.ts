import { ref } from "vue";
import type { DeckGLInstance, ViewState } from "@/types";

export function useBoxSelection(
  currentViewState: { value: ViewState | null },
  onComplete: (bbox: [number, number, number, number]) => void,
) {
  const boxSelectMode = ref(false);
  const boxSelectStart = ref<{ x: number; y: number } | null>(null);
  const boxSelectEnd = ref<{ x: number; y: number } | null>(null);
  const isDragging = ref(false);

  function toggleBoxSelect(deckgl: DeckGLInstance | null) {
    boxSelectMode.value = !boxSelectMode.value;
    boxSelectStart.value = null;
    boxSelectEnd.value = null;
    isDragging.value = false;

    if (deckgl) deckgl.setProps({ controller: !boxSelectMode.value });
  }

  function handleBoxSelectStart(event: MouseEvent) {
    boxSelectStart.value = { x: event.offsetX, y: event.offsetY };
    boxSelectEnd.value = { x: event.offsetX, y: event.offsetY };
    isDragging.value = true;
  }

  function handleBoxSelectMove(event: MouseEvent) {
    if (isDragging.value && boxSelectStart.value) {
      boxSelectEnd.value = { x: event.offsetX, y: event.offsetY };
    }
  }

  function handleBoxSelectEnd(
    _event: MouseEvent,
    deckgl: DeckGLInstance | null,
  ) {
    if (!boxSelectStart.value || !boxSelectEnd.value || !isDragging.value)
      return;

    isDragging.value = false;

    const mapContainer = document.getElementById("map");
    if (!mapContainer || !deckgl) return;

    const viewState = currentViewState.value;
    if (!viewState) return;

    const x1 = boxSelectStart.value.x;
    const y1 = boxSelectStart.value.y;
    const x2 = boxSelectEnd.value.x;
    const y2 = boxSelectEnd.value.y;

    const viewport = new window.deck.WebMercatorViewport({
      ...viewState,
      width: mapContainer.clientWidth,
      height: mapContainer.clientHeight,
    });

    const [lon1, lat1] = viewport.unproject([x1, y1]);
    const [lon2, lat2] = viewport.unproject([x2, y2]);

    const bbox: [number, number, number, number] = [
      Math.min(lon1, lon2),
      Math.min(lat1, lat2),
      Math.max(lon1, lon2),
      Math.max(lat1, lat2),
    ];

    onComplete(bbox);

    boxSelectMode.value = false;
    boxSelectStart.value = null;
    boxSelectEnd.value = null;

    if (deckgl) deckgl.setProps({ controller: true });
  }

  return {
    boxSelectMode,
    boxSelectStart,
    boxSelectEnd,
    isDragging,
    toggleBoxSelect,
    handleBoxSelectStart,
    handleBoxSelectMove,
    handleBoxSelectEnd,
  };
}
