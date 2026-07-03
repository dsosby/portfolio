import { defineConfig } from "npm:vite";
import { fresh } from "jsr:@fresh/plugin-vite";
import tailwindcss from "npm:@tailwindcss/vite";

export default defineConfig({
  plugins: [fresh(), tailwindcss()],
});
