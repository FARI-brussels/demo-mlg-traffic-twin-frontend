import { createApp } from "vue";
import { createPinia } from "pinia";
import { createRouter, createWebHashHistory } from "vue-router";
import App from "./App.vue";
import "./styles/main.scss";
import "fari-component-library/style";

// Lazy load route components for better initial load performance
const GenerateSimulation = () => import("./views/GenerateSimulation.vue");
const ResultView = () => import("./views/ResultView.vue");

const pinia = createPinia();

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: GenerateSimulation },
    { path: "/results", component: ResultView },
  ],
});

createApp(App).use(pinia).use(router).mount("#app");
