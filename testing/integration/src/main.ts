import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
	buildPackages,
	createPackageTarballs,
	createStarterVitePackage,
	installStyleframeUsingCLI,
	cleanup,
	addStyleframeConfig,
	buildVite,
	runPlaywright,
} from "./commands";
import { buildStarters } from "./starters";

const __dirname = import.meta.filename;

const packageDir = path.join(__dirname, "..", "..");
const workspaceDir = path.join(packageDir, "..", "..");

/**
 * 1. Build styleframe packages
 */

buildPackages(workspaceDir);

/**
 * 2. Generate .tgz package files
 */

const packageToTarballMap = createPackageTarballs(workspaceDir, {
	filter: ["./engine/*", "./tooling/*", "./theme"],
});

/**
 * 3. Build each framework's starter after `styleframe init`
 */

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "styleframe-"));
const failedStarters = buildStarters(tempDir, workspaceDir, packageToTarballMap);

/**
 * 4. Create starter vite package
 */

const viteStyleframeCLIOutputDir = createStarterVitePackage(tempDir);

console.log("Starter Vite package created at:", viteStyleframeCLIOutputDir);

/**
 * 5. Install styleframe using the CLI
 */

installStyleframeUsingCLI(viteStyleframeCLIOutputDir, packageToTarballMap);

/**
 * 6. Add styleframe config
 */

addStyleframeConfig(packageDir, viteStyleframeCLIOutputDir);

/**
 * 7. Build application
 */

buildVite(viteStyleframeCLIOutputDir);

/**
 * 8. Run playwright tests
 */

runPlaywright(packageDir, viteStyleframeCLIOutputDir);

/**
 * Cleanup
 */
cleanup([tempDir]);

if (failedStarters.length > 0) {
	console.error(`These starters fail after \`styleframe init\`: ${failedStarters.join(", ")}`);
	process.exit(1);
}
