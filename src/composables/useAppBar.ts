import { ref, computed } from "vue";

export interface TabNotification {
  type: "loading" | "success" | "error" | "info";
  pulse?: boolean;
}

export interface AppBarTab {
  id: string;
  label: string;
  icon?: string;
  route: string;
  notification?: TabNotification;
}

const tabs = ref<AppBarTab[] | null>(null);
const showAppBar = ref(true);

const DEFAULT_TABS = [
  {
    id: "generate",
    label: "Generate",
    route: "/",
    icon: `<svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>`,
  },
  {
    id: "results",
    label: "Results",
    route: "/results",
    icon: `<svg viewBox="0 0 24 24"><path d="M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/></svg>`,
  },
];

export function useAppBar() {
  const setTabs = (newTabs: AppBarTab[]) => {
    tabs.value = newTabs;
  };

  // const updateTabNotification = (tabId: string, notification?: TabNotification) => {
  //   const tab = tabs.value.find(t => t.id === tabId);
  //   if (tab) {
  //     tab.notification = notification;
  //   }
  // };

  const setAppBarVisibility = (visible: boolean) => {
    showAppBar.value = visible;
  };

  return {
    tabs: computed(() => tabs.value || DEFAULT_TABS),
    showAppBar: computed(() => showAppBar.value),
    setTabs,
    // updateTabNotification,
    setAppBarVisibility,
  };
}
