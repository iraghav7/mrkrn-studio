import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

function resolveCliPath(pkgSubpath, nodeModulesFallback) {
	try {
		return require.resolve(pkgSubpath);
	} catch {
		return resolve(process.cwd(), nodeModulesFallback);
	}
}

function getWranglerBin() {
	try {
		const mainPath = require.resolve("wrangler");
		return resolve(dirname(mainPath), "../bin/wrangler.js");
	} catch {
		return resolve(process.cwd(), "node_modules/wrangler/bin/wrangler.js");
	}
}

function getEmdashCli() {
	return resolveCliPath("emdash/cli", "node_modules/emdash/dist/cli/index.mjs");
}

/** Strip JSONC line/block comments outside quoted strings and trailing commas. */
export function stripJsoncComments(raw) {
	let out = "";
	let inString = false;
	let quote = "";
	let escaped = false;
	for (let i = 0; i < raw.length; i++) {
		const ch = raw[i];
		const next = raw[i + 1];
		if (inString) {
			out += ch;
			if (escaped) {
				escaped = false;
			} else if (ch === "\\") {
				escaped = true;
			} else if (ch === quote) {
				inString = false;
			}
			continue;
		}
		if (ch === '"' || ch === "'") {
			inString = true;
			quote = ch;
			out += ch;
			continue;
		}
		if (ch === "/" && next === "/") {
			while (i < raw.length && raw[i] !== "\n") i++;
			out += "\n";
			continue;
		}
		if (ch === "/" && next === "*") {
			i += 2;
			while (i < raw.length && !(raw[i] === "*" && raw[i + 1] === "/")) i++;
			i++;
			continue;
		}
		out += ch;
	}
	return out.replace(/,\s*([}\]])/g, "$1");
}

/** Parse Worker name and primary D1 database metadata from wrangler.jsonc. */
export function parseWranglerSummary(configText, envName = "") {
	const parsed = JSON.parse(stripJsoncComments(configText));
	const envSection = envName && parsed?.env?.[envName] ? parsed.env[envName] : null;
	const d1List = Array.isArray(envSection?.d1_databases)
		? envSection.d1_databases
		: Array.isArray(parsed?.d1_databases)
			? parsed.d1_databases
			: [];
	const primaryD1 = d1List.find((item) => item?.binding === "DB") ?? d1List[0] ?? null;
	return {
		workerName: String(envSection?.name || parsed?.name || "mrkrn-studio"),
		d1Binding: String(primaryD1?.binding || "DB"),
		d1Name: String(primaryD1?.database_name || "mrkrn-studio"),
		d1Id: typeof primaryD1?.database_id === "string" ? primaryD1.database_id.trim() : "",
	};
}

/** Parse CLI flags cleanly for one-click deploy execution. */
export function parseDeployArgs(argv) {
	const opts = {
		dryRun: false,
		configPath: "wrangler.jsonc",
		envName: "",
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--dry-run") opts.dryRun = true;
		else if (arg === "--config" && argv[i + 1]) opts.configPath = argv[++i];
		else if (arg.startsWith("--config=")) opts.configPath = arg.slice("--config=".length);
		else if (arg === "--env" && argv[i + 1]) opts.envName = argv[++i];
		else if (arg.startsWith("--env=")) opts.envName = arg.slice("--env=".length);
	}
	return opts;
}

function runNodeCli(scriptPath, args, { input, capture = false, allowFail = false } = {}) {
	const res = spawnSync(process.execPath, [scriptPath, ...args], {
		cwd: process.cwd(),
		input,
		encoding: "utf8",
		shell: false,
		stdio: capture ? ["pipe", "pipe", "pipe"] : ["pipe", "inherit", "inherit"],
	});
	if (!allowFail && res.status !== 0) {
		const detail = capture ? (res.stderr || res.stdout || "").trim() : "";
		throw new Error(`Command failed (${scriptPath} ${args.join(" ")}) with exit code ${res.status}${detail ? `: ${detail}` : ""}`);
	}
	return res;
}

function parseTrailingJsonObject(text) {
	const trimmed = String(text || "").trim();
	if (!trimmed) return null;
	try {
		return JSON.parse(trimmed);
	} catch {
		const start = trimmed.indexOf("{");
		const end = trimmed.lastIndexOf("}");
		if (start >= 0 && end > start) {
			try {
				return JSON.parse(trimmed.slice(start, end + 1));
			} catch {
				return null;
			}
		}
		return null;
	}
}

function resolveD1Selector(summary, configArgs) {
	if (summary.d1Id) return summary.d1Id;
	const listRes = runNodeCli(getWranglerBin(), ["d1", "list", "--json", ...configArgs], {
		capture: true,
		allowFail: true,
	});
	if (listRes.status === 0 && listRes.stdout) {
		try {
			const parsed = JSON.parse(listRes.stdout.trim());
			const entries = Array.isArray(parsed) ? parsed : [];
			const match = entries.find((db) => db?.name === summary.d1Name);
			if (match?.uuid) return String(match.uuid);
		} catch {
			/* fall back to database_name */
		}
	}
	return summary.d1Name;
}

/** Assess EmDash `--check --json` output and refuse unsafe apply states. */
export function assessMigrationReport(report) {
	if (!report || !report.target?.fingerprint) {
		throw new Error("EmDash migration check did not return a valid JSON target fingerprint.");
	}
	const unknownApplied = Array.isArray(report.unknownApplied) ? report.unknownApplied : [];
	if (unknownApplied.length > 0) {
		throw new Error(
			`Unsafe D1 migration state: unknown/diverged migrations detected (${unknownApplied.join(", ")}). Automated update aborted to protect existing data.`,
		);
	}
	if (report.lock?.id) {
		throw new Error(
			`EmDash migration lock is currently held (id ${report.lock.id} since ${report.lock.heldSince || "unknown"}). Automated update aborted.`,
		);
	}
	const pendingCount = Array.isArray(report.pending) ? report.pending.length : 0;
	const knownAppliedCount = Array.isArray(report.knownApplied) ? report.knownApplied.length : 0;
	return {
		fingerprint: report.target.fingerprint,
		pendingCount,
		knownAppliedCount,
		hasExistingSchema: knownAppliedCount > 0,
	};
}

function createPreMigrationD1Snapshot(summary, configArgs, envArgs) {
	const stamp = new Date().toISOString().replace(/[:.]/g, "-");
	const snapshotPath = join(tmpdir(), `mrkrn-pre-update-d1-${stamp}.sql`);
	console.log(`[oneclick-deploy] Existing schema detected with pending updates. Exporting safety D1 snapshot to ${snapshotPath}...`);
	const res = runNodeCli(
		getWranglerBin(),
		["d1", "export", summary.d1Name, "--remote", "--output", snapshotPath, ...configArgs, ...envArgs],
		{ capture: true, allowFail: true },
	);
	if (res.status !== 0) {
		const detail = (res.stderr || res.stdout || "").trim();
		throw new Error(`Pre-migration safety D1 backup failed; aborting schema update${detail ? `: ${detail}` : ""}`);
	}
	console.log(`[oneclick-deploy] Pre-migration safety snapshot saved (${snapshotPath}).`);
	return snapshotPath;
}

function applyEmDashCoreMigrations(summary, d1Selector, configArgs, envArgs) {
	if (!process.env.CLOUDFLARE_API_TOKEN) {
		console.warn(
			`[oneclick-deploy] CLOUDFLARE_API_TOKEN is not set in this shell; skipping automated EmDash core D1 migration check. Set CLOUDFLARE_API_TOKEN and run: pnpm exec emdash migrate --d1 ${d1Selector} --check`,
		);
		return;
	}
	const manifestArgs = existsSync(resolve(process.cwd(), ".emdash/migrations.json")) ? [] : ["--from-config"];
	// Note: `emdash migrate --check --json` returns non-zero when pending migrations exist while writing JSON to stdout.
	const checkRes = runNodeCli(getEmdashCli(), ["migrate", ...manifestArgs, "--d1", d1Selector, "--check", "--json"], {
		capture: true,
		allowFail: true,
	});
	const report = parseTrailingJsonObject(checkRes.stdout);
	const assessment = assessMigrationReport(report);
	if (assessment.pendingCount > 0) {
		if (assessment.hasExistingSchema) {
			createPreMigrationD1Snapshot(summary, configArgs, envArgs);
		}
		console.log(`[oneclick-deploy] Applying ${assessment.pendingCount} pending EmDash core D1 migrations...`);
		runNodeCli(getEmdashCli(), [
			"migrate",
			...manifestArgs,
			"--d1",
			d1Selector,
			"--expected-target-fingerprint",
			assessment.fingerprint,
		]);
	} else {
		console.log("[oneclick-deploy] EmDash core D1 migrations are already up to date.");
	}
}

function applyEngagementMigration(summary, configArgs, envArgs) {
	const migrationFile = resolve(process.cwd(), "migrations/001_reader_engagement.sql");
	if (!existsSync(migrationFile)) return;
	console.log(`[oneclick-deploy] Ensuring reader engagement tables on D1 (${summary.d1Name})...`);
	runNodeCli(getWranglerBin(), [
		"d1",
		"execute",
		summary.d1Name,
		"--remote",
		"--file=migrations/001_reader_engagement.sql",
		"--yes",
		...configArgs,
		...envArgs,
	]);
}

function ensureEncryptionSecret(configArgs, envArgs) {
	const secretListRes = runNodeCli(
		getWranglerBin(),
		["secret", "list", "--format", "json", ...configArgs, ...envArgs],
		{
			capture: true,
			allowFail: true,
		},
	);
	if (secretListRes.status !== 0) {
		console.warn("[oneclick-deploy] Could not inspect Worker secrets automatically; ensure EMDASH_ENCRYPTION_KEY is set.");
		return;
	}
	let existing = [];
	try {
		existing = JSON.parse(secretListRes.stdout.trim());
	} catch {
		existing = [];
	}
	const hasKey = Array.isArray(existing) && existing.some((s) => s?.name === "EMDASH_ENCRYPTION_KEY");
	if (hasKey) {
		console.log("[oneclick-deploy] EMDASH_ENCRYPTION_KEY secret is already configured.");
		return;
	}
	const generatedKey = crypto.randomBytes(32).toString("hex");
	console.log("[oneclick-deploy] Provisioning EMDASH_ENCRYPTION_KEY Worker secret...");
	runNodeCli(getWranglerBin(), ["secret", "put", "EMDASH_ENCRYPTION_KEY", ...configArgs, ...envArgs], {
		input: `${generatedKey}\n`,
	});
}

async function main() {
	const opts = parseDeployArgs(process.argv.slice(2));
	const configFullPath = resolve(process.cwd(), opts.configPath);
	const rawConfig = readFileSync(configFullPath, "utf8");
	const summary = parseWranglerSummary(rawConfig, opts.envName);
	const configArgs = opts.configPath !== "wrangler.jsonc" ? ["--config", opts.configPath] : [];
	const envArgs = opts.envName ? ["--env", opts.envName] : [];

	if (opts.dryRun) {
		console.log("[oneclick-deploy] Dry run plan:");
		console.log(JSON.stringify({ summary, configArgs, envArgs }, null, 2));
		runNodeCli(getWranglerBin(), ["deploy", "--dry-run", ...configArgs, ...envArgs]);
		return;
	}

	console.log(`[oneclick-deploy] Deploying Worker (${summary.workerName}) & provisioning bindings...`);
	runNodeCli(getWranglerBin(), ["deploy", ...configArgs, ...envArgs]);

	const updatedSummary = parseWranglerSummary(readFileSync(configFullPath, "utf8"), opts.envName);
	const d1Selector = resolveD1Selector(updatedSummary, configArgs);
	applyEmDashCoreMigrations(updatedSummary, d1Selector, configArgs, envArgs);
	applyEngagementMigration(updatedSummary, configArgs, envArgs);
	ensureEncryptionSecret(configArgs, envArgs);

	console.log(
		`[oneclick-deploy] Deployment & schema bootstrap complete! Visit your Worker URL (and /_emdash/admin to create your admin account).`,
	);
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isCli) {
	main().catch((err) => {
		console.error("[oneclick-deploy] Error:", err instanceof Error ? err.message : String(err));
		process.exit(1);
	});
}
