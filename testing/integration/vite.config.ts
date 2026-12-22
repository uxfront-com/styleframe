import { createViteConfig } from "@styleframe/config-vite";

const __dirname = new URL(".", import.meta.url).pathname;

const config: ReturnType<typeof createViteConfig> = createViteConfig(
	"testing-integration",
	__dirname,
);

export default config;
