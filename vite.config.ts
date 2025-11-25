import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";
import vueDevTools from "vite-plugin-vue-devtools";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: "dist",

    // Enable source maps for production debugging (optional)
    sourcemap: false,

    // Optimize chunk size warnings threshold
    chunkSizeWarningLimit: 1000,

    // Advanced rollup options for optimal code splitting
    rollupOptions: {
      output: {
        // Manual chunk splitting strategy
        manualChunks: {
          // Vendor chunk: Core Vue and routing libraries
          "vendor-vue": ["vue", "vue-router", "pinia"],

          // Deck.gl chunk: Large visualization library
          "vendor-deck": [
            "@deck.gl/core",
            "@deck.gl/layers",
            "@deck.gl/geo-layers",
            "@deck.gl/mesh-layers",
          ],

          // Mapbox chunk
          "vendor-mapbox": ["mapbox-gl"],

          // Composables chunk: All composable logic
          composables: [
            "/src/composables/useAnimationController",
            "/src/composables/useBoxSelection",
            "/src/composables/useDeviations",
            "/src/composables/useFileOperations",
            "/src/composables/useNetworkLoader",
            "/src/composables/useSimulation",
            "/src/composables/useTripData",
            "/src/composables/useVisualizationLayers",
          ].map((path) =>
            fileURLToPath(new URL(`.${path}.ts`, import.meta.url)),
          ),

          // Utils chunk: Utility functions
          utils: ["/src/utils/networkUtils", "/src/utils/createFCDFilter"].map(
            (path) => fileURLToPath(new URL(`.${path}.ts`, import.meta.url)),
          ),
        },

        // Naming pattern for chunks
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId;

          // Name visualization components clearly
          if (facadeModuleId?.includes("Visualization2D"))
            return "chunks/viz-2d.[hash].js";
          if (facadeModuleId?.includes("Visualization3D"))
            return "chunks/viz-3d.[hash].js";
          if (facadeModuleId?.includes("UnifiedVisualization"))
            return "chunks/viz-unified.[hash].js";
          if (facadeModuleId?.includes("MetricsDashboard"))
            return "chunks/metrics.[hash].js";
          if (facadeModuleId?.includes("TrafficMap"))
            return "chunks/traffic-map.[hash].js";

          return "chunks/[name].[hash].js";
        },

        // Entry file names
        entryFileNames: "assets/[name].[hash].js",

        // Asset file names (CSS, images, etc.)
        assetFileNames: "assets/[name].[hash].[ext]",
      },
    },

    // Minification options
    minify: "terser",
    terserOptions: {
      compress: {
        // Remove console.log in production
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ["console.log", "console.info", "console.debug"],
      },
      format: {
        // Remove comments
        comments: false,
      },
    },

    // CSS code splitting
    cssCodeSplit: true,

    // Optimize dependencies
    target: "esnext",

    // Enable CSS minification
    cssMinify: true,
  },

  // Optimize dependencies during development
  optimizeDeps: {
    include: [
      "vue",
      "vue-router",
      "pinia",
      "@deck.gl/core",
      "@deck.gl/layers",
      "@deck.gl/geo-layers",
      "@deck.gl/mesh-layers",
      "mapbox-gl",
    ],
    exclude: [],
  },
});
