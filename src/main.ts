import { createApp } from "vue";
import { createPinia } from "pinia";
import { createRouter, createWebHashHistory } from "vue-router";

import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { fas } from '@fortawesome/free-solid-svg-icons'
import { far } from '@fortawesome/free-regular-svg-icons'
import { fab } from '@fortawesome/free-brands-svg-icons'

import App from "./App.vue";

import "./styles/main.scss";
import "fari-component-library/style";
import "./utils/deckgl";

const GenerateSimulation = () => import("./views/GenerateSimulation.vue");
const ResultView = () => import("./views/ResultView.vue");

library.add(fas, far, fab)

const pinia = createPinia();

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: GenerateSimulation },
    { path: "/results", component: ResultView },
  ],
});

createApp(App)
  .use(pinia)
  .use(router)
  .component('FontAwesomeIcon', FontAwesomeIcon)
  .mount("#app");
