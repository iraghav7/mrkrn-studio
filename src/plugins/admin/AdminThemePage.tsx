import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { CURATED_FONT_OPTIONS } from "../../utils/brand-svg.mjs";
import {
	APPEARANCE_DEFAULTS,
	AUTHOR_AVATAR_SHAPES,
	DEFAULT_ADMIN_THEME_CONFIG,
	GLOBAL_BUTTON_FILLS,
	GLOBAL_BUTTON_SHAPES,
	NAV_ITEM_SHAPES,
	formatThemeColorWithOpacity,
	type AdminThemeConfig,
	type ThemeAppearanceSettings,
} from "../../utils/theme-settings.mjs";

const ADMIN_SHAPES_WITH_INHERIT = ["inherit", ...AUTHOR_AVATAR_SHAPES] as const;
const BTN_FILLS_WITH_INHERIT = ["inherit", ...GLOBAL_BUTTON_FILLS] as const;
const BTN_SHAPES_WITH_INHERIT = ["inherit", ...GLOBAL_BUTTON_SHAPES] as const;
const NAV_SHAPES_WITH_INHERIT = ["inherit", ...NAV_ITEM_SHAPES.filter((s) => s !== "underline" && s !== "none")] as const;

const cardStyle: React.CSSProperties = {
	border: "1px solid var(--color-kumo-line, #E5E5E5)",
	borderRadius: "14px",
	padding: "16px 18px",
	background: "var(--color-kumo-base, #FFFFFF)",
	marginBottom: "16px",
};

const gridStyle: React.CSSProperties = {
	display: "grid",
	gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
	gap: "12px",
};

const inputStyle: React.CSSProperties = {
	width: "100%",
	padding: "8px 10px",
	borderRadius: "8px",
	border: "1px solid var(--color-kumo-line, #D4D4D4)",
	fontSize: "13px",
	background: "var(--color-kumo-base, #FFFFFF)",
	color: "var(--text-color-kumo-default, #171717)",
};

const labelStyle: React.CSSProperties = {
	display: "block",
	fontSize: "12px",
	fontWeight: 600,
	marginBottom: "5px",
	color: "var(--text-color-kumo-strong, #171717)",
};

function ToggleRow({
	label,
	hint,
	checked,
	onChange,
}: {
	label: string;
	hint: string;
	checked: boolean;
	onChange: (next: boolean) => void;
}) {
	return (
		<label
			style={{
				display: "flex",
				alignItems: "flex-start",
				justifyContent: "space-between",
				gap: "12px",
				padding: "10px 12px",
				borderRadius: "10px",
				border: "1px solid var(--color-kumo-line, #E5E5E5)",
				cursor: "pointer",
			}}
		>
			<span>
				<span style={{ display: "block", fontSize: "13px", fontWeight: 600 }}>{label}</span>
				<span style={{ display: "block", fontSize: "12px", color: "var(--text-color-kumo-subtle, #737373)" }}>{hint}</span>
			</span>
			<input
				type="checkbox"
				checked={checked}
				onChange={(e) => {
					const val = e.currentTarget.checked;
					onChange(val);
				}}
				style={{ width: "18px", height: "18px", marginTop: "2px", cursor: "pointer" }}
			/>
		</label>
	);
}

function ColorOverrideField({
	label,
	value,
	fallbackHex,
	onChange,
}: {
	label: string;
	value: string;
	fallbackHex: string;
	onChange: (next: string) => void;
}) {
	const activeHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallbackHex;
	return (
		<div>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "5px" }}>
				<span style={{ fontSize: "12px", fontWeight: 600 }}>{label}</span>
				{value ? (
					<button
						type="button"
						onClick={() => onChange("")}
						style={{
							fontSize: "11px",
							padding: "1px 6px",
							borderRadius: "999px",
							border: "1px solid var(--color-kumo-line, #D4D4D4)",
							background: "transparent",
							cursor: "pointer",
						}}
					>
						Inherit
					</button>
				) : (
					<span style={{ fontSize: "11px", color: "var(--text-color-kumo-subtle, #737373)" }}>Inherited ({fallbackHex})</span>
				)}
			</div>
			<div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
				<input
					type="color"
					value={activeHex}
					onChange={(e) => {
						const nextHex = e.currentTarget.value.toUpperCase();
						onChange(nextHex);
					}}
					style={{
						width: "40px",
						height: "34px",
						padding: "2px",
						borderRadius: "8px",
						border: "1px solid var(--color-kumo-line, #D4D4D4)",
						background: "transparent",
						cursor: "pointer",
					}}
				/>
				<input
					type="text"
					value={value}
					placeholder={`Inherit (${fallbackHex})`}
					maxLength={7}
					onChange={(e) => {
						const raw = e.currentTarget.value;
						onChange(raw);
					}}
					style={inputStyle}
				/>
			</div>
		</div>
	);
}

function RangeField({
	label,
	value,
	min,
	max,
	unit = "%",
	allowInheritZero = false,
	inheritLabel = "Inherit frontend",
	onChange,
}: {
	label: string;
	value: number;
	min: number;
	max: number;
	unit?: string;
	allowInheritZero?: boolean;
	inheritLabel?: string;
	onChange: (next: number) => void;
}) {
	const isInherit = allowInheritZero && value === 0;
	const displayVal = isInherit ? min : value;
	return (
		<div>
			<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
				<span style={{ fontSize: "12px", fontWeight: 600 }}>{label}</span>
				<span style={{ fontSize: "12px", fontWeight: 700, color: "var(--mrkrn-adm-accent, #FF4500)" }}>
					{isInherit ? inheritLabel : `${value}${unit}`}
				</span>
			</div>
			<div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
				<input
					type="range"
					min={min}
					max={max}
					value={displayVal}
					onChange={(e) => {
						const nextNum = Number(e.currentTarget.value);
						onChange(nextNum);
					}}
					style={{ flex: 1 }}
				/>
				{allowInheritZero && !isInherit && (
					<button
						type="button"
						onClick={() => onChange(0)}
						style={{
							fontSize: "11px",
							padding: "2px 7px",
							borderRadius: "999px",
							border: "1px solid var(--color-kumo-line, #D4D4D4)",
							background: "transparent",
							cursor: "pointer",
						}}
					>
						Inherit
					</button>
				)}
			</div>
		</div>
	);
}

function FontSelectField({
	label,
	value,
	onChange,
}: {
	label: string;
	value: string;
	onChange: (next: string) => void;
}) {
	return (
		<div>
			<label style={labelStyle}>{label}</label>
			<select
				value={value}
				onChange={(e) => {
					const val = e.currentTarget.value;
					onChange(val);
				}}
				style={inputStyle}
			>
				<option value="">Inherit Frontend Font</option>
				{CURATED_FONT_OPTIONS.filter((f) => f.css).map((f) => (
					<option key={f.id} value={f.css}>
						{f.label}
					</option>
				))}
			</select>
		</div>
	);
}

export function AdminThemePage() {
	const [draft, setDraft] = React.useState<AdminThemeConfig>(() => ({ ...DEFAULT_ADMIN_THEME_CONFIG }));
	const [savedConfig, setSavedConfig] = React.useState<AdminThemeConfig>(() => ({ ...DEFAULT_ADMIN_THEME_CONFIG }));
	const [frontendTheme, setFrontendTheme] = React.useState<ThemeAppearanceSettings>(() => ({
		...APPEARANCE_DEFAULTS,
	}));
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [statusMsg, setStatusMsg] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

	React.useEffect(() => {
		let active = true;
		Promise.all([
			apiFetch("/_emdash/api/plugins/mrkrn-studio/adminThemeSettings").then((res) =>
				parseApiResponse<{ config?: AdminThemeConfig }>(res, "Could not load Admin Theme config"),
			),
			apiFetch("/_emdash/api/plugins/mrkrn-studio/appearanceSettings").then((res) =>
				parseApiResponse<{ settings?: Partial<ThemeAppearanceSettings> }>(res, "Could not load frontend theme"),
			),
		])
			.then(([adminPayload, frontPayload]) => {
				if (!active) return;
				const cfg = { ...DEFAULT_ADMIN_THEME_CONFIG, ...(adminPayload?.config || {}) };
				setDraft(cfg);
				setSavedConfig(cfg);
				if (frontPayload?.settings) {
					setFrontendTheme({ ...APPEARANCE_DEFAULTS, ...frontPayload.settings });
				}
			})
			.catch((err) => {
				if (!active) return;
				setStatusMsg({ type: "error", text: err instanceof Error ? err.message : "Failed to load Admin Theme settings" });
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, []);

	function updateField<K extends keyof AdminThemeConfig>(key: K, value: AdminThemeConfig[K]) {
		setDraft((prev) => ({ ...prev, [key]: value }));
	}

	function broadcastLiveUpdate(nextConfig: AdminThemeConfig) {
		window.dispatchEvent(new CustomEvent("mrkrn:studio-admin-theme-updated", { detail: nextConfig }));
	}

	async function saveConfig(targetConfig: AdminThemeConfig, successMessage: string) {
		setSaving(true);
		setStatusMsg(null);
		try {
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAdminThemeSettings", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ config: targetConfig }),
			});
			const data = await parseApiResponse<{ ok?: boolean; config?: AdminThemeConfig; code?: string }>(
				res,
				"Failed to save Admin Theme settings",
			);
			const next = { ...DEFAULT_ADMIN_THEME_CONFIG, ...(data?.config || targetConfig) };
			setDraft(next);
			setSavedConfig(next);
			broadcastLiveUpdate(next);
			setStatusMsg({ type: "ok", text: successMessage });
		} catch (err) {
			setStatusMsg({
				type: "error",
				text: err instanceof Error ? err.message : "Failed to save Admin Theme settings",
			});
		} finally {
			setSaving(false);
		}
	}

	const isDirty = JSON.stringify(draft) !== JSON.stringify(savedConfig);
	const effectiveAccent =
		!draft.syncFrontendColors && draft.accentColor ? draft.accentColor : frontendTheme.brandAccentColor || "#FF4500";
	const effectiveHover =
		!draft.syncFrontendColors && draft.hoverColor ? draft.hoverColor : frontendTheme.brandHoverColor || "#C2410C";
	const effectiveLightSurface =
		!draft.syncFrontendColors && draft.lightSurface ? draft.lightSurface : frontendTheme.lightSurface || "#FFFFFF";
	const effectiveLightText =
		!draft.syncFrontendColors && draft.lightText ? draft.lightText : frontendTheme.lightText || "#171717";
	const effectiveLightBorder =
		!draft.syncFrontendColors && draft.lightBorder ? draft.lightBorder : frontendTheme.lightBorder || "#E5E5E5";
	const previewTabColor = formatThemeColorWithOpacity(
		draft.syncBrowserTabColor
			? frontendTheme.browserTabColor || effectiveAccent
			: draft.tabColor || effectiveAccent,
		draft.syncBrowserTabColor ? frontendTheme.browserTabOpacity ?? 100 : draft.tabOpacity,
	);
	const previewAvatarShape =
		draft.authorAvatarShape !== "inherit" ? draft.authorAvatarShape : frontendTheme.authorAvatarShape || "circle";
	const previewAvatarRadius =
		previewAvatarShape === "square"
			? "4px"
			: previewAvatarShape === "rounded"
				? "8px"
				: previewAvatarShape === "none"
					? "0px"
					: "999px";
	const previewAvatarBg =
		previewAvatarShape === "none"
			? "transparent"
			: draft.authorAvatarBgColor || (draft.syncFrontendColors ? frontendTheme.authorAvatarBgColor : "") || effectiveAccent;
	const previewAvatarText =
		draft.authorAvatarTextColor || (previewAvatarShape === "none" ? effectiveAccent : "#FFFFFF");
	const previewLetterCount =
		draft.authorAvatarLetterCount > 0 ? draft.authorAvatarLetterCount : frontendTheme.authorAvatarLetterCount || 1;
	const previewInitials = previewLetterCount === 1 ? "D" : previewLetterCount === 2 ? "DA" : "DEV";
	const previewBtnRadius =
		(draft.buttonShapeMode !== "inherit" ? draft.buttonShapeMode : frontendTheme.globalButtonShape) === "square"
			? "4px"
			: (draft.buttonShapeMode !== "inherit" ? draft.buttonShapeMode : frontendTheme.globalButtonShape) === "rounded"
				? "10px"
				: "999px";
	const previewProgressVisible =
		draft.scrollProgressMode === "on"
			? true
			: draft.scrollProgressMode === "off"
				? false
				: frontendTheme.readingProgressBarVisible !== false;
	const previewProgressColor =
		draft.scrollProgressColor || frontendTheme.readingProgressColor || effectiveAccent;
	const previewProgressOpacity =
		draft.scrollProgressOpacity > 0 ? draft.scrollProgressOpacity : (frontendTheme.readingProgressOpacity ?? 100);
	const previewProgressHeight =
		draft.scrollProgressHeight > 0 ? draft.scrollProgressHeight : (frontendTheme.readingProgressHeight ?? 3);

	if (loading) {
		return <div style={{ padding: "24px", fontSize: "14px" }}>Loading Admin Backend UI Studio...</div>;
	}

	return (
		<div>
			<div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
				<div>
					<h2 style={{ margin: "0 0 4px", fontSize: "20px", fontWeight: 800 }}>Admin Backend UI Control</h2>
					<p style={{ margin: 0, fontSize: "13px", color: "var(--text-color-kumo-subtle, #525252)" }}>
						Control EmDash Admin colors, sidebar logo, browser favicon, Dev Admin / Bylines author styling, Kumo switches, badges, glass, buttons, nav, fonts, and scrollbars from one place.
					</p>
				</div>
				<div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
					<button
						type="button"
						disabled={saving}
						onClick={() => broadcastLiveUpdate(draft)}
						style={{
							padding: "8px 14px",
							borderRadius: "999px",
							border: "1px solid var(--color-kumo-line, #D4D4D4)",
							background: "transparent",
							fontWeight: 600,
							fontSize: "13px",
							cursor: "pointer",
						}}
					>
						Preview Live
					</button>
					<button
						type="button"
						disabled={saving}
						onClick={() => saveConfig({ ...DEFAULT_ADMIN_THEME_CONFIG }, "Reset Admin UI to match Frontend defaults.")}
						style={{
							padding: "8px 14px",
							borderRadius: "999px",
							border: "1px solid var(--color-kumo-line, #D4D4D4)",
							background: "transparent",
							fontWeight: 600,
							fontSize: "13px",
							cursor: "pointer",
						}}
					>
						Reset to Match Frontend
					</button>
					<button
						type="button"
						disabled={saving}
						onClick={() => saveConfig(draft, "Saved & synced Admin Backend UI across all EmDash Admin routes.")}
						style={{
							padding: "9px 18px",
							borderRadius: "999px",
							border: "none",
							background: effectiveAccent,
							color: "#FFFFFF",
							fontWeight: 700,
							fontSize: "13px",
							cursor: saving ? "wait" : "pointer",
						}}
					>
						{saving ? "Saving..." : isDirty ? "Save Changes *" : "Save Admin Theme"}
					</button>
				</div>
			</div>

			{statusMsg && (
				<div
					role="status"
					style={{
						padding: "10px 14px",
						borderRadius: "10px",
						marginBottom: "14px",
						fontSize: "13px",
						fontWeight: 600,
						background: statusMsg.type === "ok" ? "rgba(22, 163, 74, 0.12)" : "rgba(220, 38, 38, 0.12)",
						color: statusMsg.type === "ok" ? "#15803D" : "#B91C1C",
						border: `1px solid ${statusMsg.type === "ok" ? "rgba(22,163,74,0.35)" : "rgba(220,38,38,0.35)"}`,
					}}
				>
					{statusMsg.text}
				</div>
			)}

			{/* Live Mini Backend Shell Preview */}
			<div style={cardStyle}>
				<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
					<strong style={{ fontSize: "13px" }}>Live Backend Shell Preview</strong>
					<span style={{ fontSize: "12px", color: "var(--text-color-kumo-subtle, #737373)" }}>
						{draft.enabled ? "MRKRN Admin Theme Active" : "Theme Bypassed (EmDash Native UI)"}
					</span>
				</div>
				<div
					style={{
						border: `1px solid ${effectiveLightBorder}`,
						borderRadius: "12px",
						overflow: "hidden",
						background: effectiveLightSurface,
						color: effectiveLightText,
						opacity: draft.enabled ? 1 : 0.55,
					}}
				>
					<div style={{ height: "8px", background: previewTabColor }} title={`<meta name="theme-color" content="${previewTabColor}">`} />
					{previewProgressVisible && (
						<div style={{ background: effectiveLightBorder, height: `${previewProgressHeight}px`, width: "100%" }} title="Top Scroll Progress Indicator">
							<div
								style={{
									width: "58%",
									height: "100%",
									background: formatThemeColorWithOpacity(previewProgressColor, previewProgressOpacity),
								}}
							/>
						</div>
					)}
					<div style={{ display: "grid", gridTemplateColumns: "185px 1fr", minHeight: "136px" }}>
						<div style={{ borderRight: `1px solid ${effectiveLightBorder}`, padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
							<div style={{ fontWeight: 800, fontSize: "14px", opacity: draft.sidebarLogoOpacity / 100 }}>
								{draft.syncSidebarLogo ? (
									<span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
										<span style={{ display: "inline-grid", placeItems: "center", width: "22px", height: "22px", borderRadius: "999px", background: effectiveAccent, color: "#FFF", fontSize: "10px", fontFamily: "'Source Serif 4', Georgia, serif" }}>
											{frontendTheme.brandBadgeText || "MR"}
										</span>
										<span style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>{frontendTheme.brandWordmarkText || "KRN"}</span>
									</span>
								) : (
									<span>EmDash CMS</span>
								)}
							</div>
							<div style={{ fontSize: "12px", padding: "6px 8px", borderRadius: draft.navShapeMode === "pill" ? "999px" : "8px", background: `color-mix(in srgb, ${draft.navBgColor || effectiveHover} ${draft.navTintOpacity || 12}%, transparent)`, color: draft.navActiveTextColor || effectiveHover, fontWeight: 700 }}>
								MRKRN Studio
							</div>
							<div style={{ fontSize: "12px", padding: "4px 8px", color: "#737373" }}>Articles · Pages · Bylines</div>
						</div>
						<div style={{ display: "flex", flexDirection: "column" }}>
							<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderBottom: `1px solid ${effectiveLightBorder}` }}>
								<span style={{ fontSize: "12px", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: draft.recolorSwitchesAndBadges ? effectiveAccent : "#2563EB", color: "#FFF" }}>
									{draft.recolorSwitchesAndBadges ? "Content Type (Synced)" : "Content Type (EmDash Blue)"}
								</span>
								<div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
									<span
										style={{
											display: "inline-grid",
											placeItems: "center",
											width: "24px",
											height: "24px",
											borderRadius: previewAvatarRadius,
											background: draft.syncAuthorAvatars ? previewAvatarBg : "#2563EB",
											color: draft.syncAuthorAvatars ? previewAvatarText : "#FFF",
											opacity: draft.syncAuthorAvatars ? draft.authorAvatarOpacity / 100 : 1,
											fontSize: "11px",
											fontWeight: 700,
											fontFamily: draft.authorAvatarFontFamily || "'Source Serif 4', Georgia, serif",
										}}
									>
										{previewInitials}
									</span>
									<span
										style={{
											fontSize: "12px",
											fontWeight: 600,
											fontFamily: draft.syncAuthorNames ? (draft.authorNameFontFamily || "'Source Serif 4', Georgia, serif") : "inherit",
											color: draft.syncAuthorNames && draft.authorNameColor ? draft.authorNameColor : effectiveLightText,
											opacity: draft.syncAuthorNames ? draft.authorNameOpacity / 100 : 1,
										}}
									>
										Dev Admin
									</span>
								</div>
							</div>
							<div style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
								<div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
									<span style={{ width: "36px", height: "20px", borderRadius: "6px", background: draft.recolorSwitchesAndBadges ? effectiveAccent : "#2563EB", display: "inline-flex", justifyContent: "flex-end", padding: "2px" }}>
										<span style={{ width: "16px", height: "16px", borderRadius: "4px", background: "#FFF" }} />
									</span>
									<span style={{ fontSize: "12px" }}>Switch & Toggle State</span>
								</div>
								<span
									style={{
										padding: "6px 12px",
										borderRadius: previewBtnRadius,
										background: draft.buttonFillMode === "outline" ? "transparent" : (draft.buttonBgColor || effectiveAccent),
										color: draft.buttonFillMode === "outline" ? (draft.buttonBgColor || effectiveAccent) : (draft.buttonTextColor || "#FFF"),
										border: draft.buttonFillMode === "outline" ? `1.5px solid ${draft.buttonBgColor || effectiveAccent}` : "none",
										fontSize: "12px",
										fontWeight: 700,
									}}
								>
									Publish Changes
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>

			{/* 1. Master Switch & Color System */}
			<div style={cardStyle}>
				<h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 700 }}>1. Master Switch & Color System</h3>
				<div style={{ ...gridStyle, marginBottom: "14px" }}>
					<ToggleRow
						label="Enable MRKRN Admin Theme"
						hint="Turn OFF to temporarily revert the entire EmDash Admin backend back to stock EmDash styling."
						checked={draft.enabled}
						onChange={(v) => updateField("enabled", v)}
					/>
					<ToggleRow
						label="Sync Colors Automatically From Frontend"
						hint="Turn OFF to set custom accent, background, text, dark mode & border colors only for Admin."
						checked={draft.syncFrontendColors}
						onChange={(v) => updateField("syncFrontendColors", v)}
					/>
				</div>
				{!draft.syncFrontendColors && (
					<div style={gridStyle}>
						<ColorOverrideField label="Admin Accent Color" value={draft.accentColor} fallbackHex={frontendTheme.brandAccentColor || "#FF4500"} onChange={(v) => updateField("accentColor", v)} />
						<ColorOverrideField label="Admin Hover Accent" value={draft.hoverColor} fallbackHex={frontendTheme.brandHoverColor || "#C2410C"} onChange={(v) => updateField("hoverColor", v)} />
						<ColorOverrideField label="Light Mode Surface" value={draft.lightSurface} fallbackHex={frontendTheme.lightSurface || "#FFFFFF"} onChange={(v) => updateField("lightSurface", v)} />
						<ColorOverrideField label="Light Mode Text" value={draft.lightText} fallbackHex={frontendTheme.lightText || "#171717"} onChange={(v) => updateField("lightText", v)} />
						<ColorOverrideField label="Light Mode Border" value={draft.lightBorder} fallbackHex={frontendTheme.lightBorder || "#E5E5E5"} onChange={(v) => updateField("lightBorder", v)} />
						<ColorOverrideField label="Dark Mode Surface" value={draft.darkSurface} fallbackHex={frontendTheme.darkSurface || "#171717"} onChange={(v) => updateField("darkSurface", v)} />
						<ColorOverrideField label="Dark Mode Text" value={draft.darkText} fallbackHex={frontendTheme.darkText || "#F5F5F5"} onChange={(v) => updateField("darkText", v)} />
						<ColorOverrideField label="Dark Mode Border" value={draft.darkBorder} fallbackHex={frontendTheme.darkBorder || "#343434"} onChange={(v) => updateField("darkBorder", v)} />
					</div>
				)}
			</div>

			{/* 2. Sidebar Logo, Browser Favicon, Browser Colour Meta Tag & Scroll Progress */}
			<div style={cardStyle}>
				<div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
					<h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>2. Sidebar Logo, Favicon, Browser Colour Meta Tag & Scroll Progress</h3>
					<code style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "6px", border: "1px solid var(--color-kumo-line, #D4D4D4)" }}>
						{`<meta name="theme-color" content="${draft.enabled ? previewTabColor : ""}" />`}
					</code>
				</div>
				<div style={{ ...gridStyle, marginBottom: "12px" }}>
					<ToggleRow
						label="Sync Top-Left Sidebar Logo (MRKRN)"
						hint="Replaces the EmDash icon with your frontend MRKRN SVG/custom brand logo."
						checked={draft.syncSidebarLogo}
						onChange={(v) => updateField("syncSidebarLogo", v)}
					/>
					<ToggleRow
						label="Sync Browser Tab Favicon (MR)"
						hint="Uses /api/brand-favicon.svg / uploaded favicon instead of EmDash default icon."
						checked={draft.syncFavicon}
						onChange={(v) => updateField("syncFavicon", v)}
					/>
					<ToggleRow
						label="Sync Browser Colour Meta Tag (theme-color)"
						hint={'Emits <meta name="theme-color"> across all Admin pages using your Frontend Browser Tab Color/Opacity (uncheck to customize Admin separately).'}
						checked={draft.syncBrowserTabColor}
						onChange={(v) => updateField("syncBrowserTabColor", v)}
					/>
				</div>
				<div style={{ ...gridStyle, marginBottom: "14px" }}>
					<RangeField label="Sidebar Logo Max Width" value={draft.sidebarLogoMaxWidth} min={90} max={220} unit="px" onChange={(v) => updateField("sidebarLogoMaxWidth", v)} />
					<RangeField label="Sidebar Logo Opacity" value={draft.sidebarLogoOpacity} min={20} max={100} onChange={(v) => updateField("sidebarLogoOpacity", v)} />
					{!draft.syncBrowserTabColor && (
						<>
							<ColorOverrideField label="Admin Browser Colour (theme-color)" value={draft.tabColor} fallbackHex={effectiveAccent} onChange={(v) => updateField("tabColor", v)} />
							<RangeField label="Admin Browser Colour Opacity" value={draft.tabOpacity} min={20} max={100} onChange={(v) => updateField("tabOpacity", v)} />
						</>
					)}
				</div>
				<div style={{ ...gridStyle, paddingTop: "12px", borderTop: "1px solid var(--color-kumo-line, #E5E5E5)" }}>
					<div>
						<label style={labelStyle}>Admin Top Scroll Progress Indicator</label>
						<select
							value={draft.scrollProgressMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["scrollProgressMode"];
								updateField("scrollProgressMode", val);
							}}
							style={inputStyle}
						>
							<option value="inherit">Inherit Frontend Scroll Progress Bar</option>
							<option value="on">Always Show Progress Indicator</option>
							<option value="off">Hide Scroll Progress Indicator</option>
						</select>
					</div>
					<ColorOverrideField
						label="Scroll Progress Color"
						value={draft.scrollProgressColor}
						fallbackHex={frontendTheme.readingProgressColor || effectiveAccent}
						onChange={(v) => updateField("scrollProgressColor", v)}
					/>
					<RangeField
						label="Scroll Progress Opacity"
						value={draft.scrollProgressOpacity}
						min={10}
						max={100}
						allowInheritZero
						onChange={(v) => updateField("scrollProgressOpacity", v)}
					/>
					<RangeField
						label="Scroll Progress Height"
						value={draft.scrollProgressHeight}
						min={2}
						max={8}
						unit="px"
						allowInheritZero
						onChange={(v) => updateField("scrollProgressHeight", v)}
					/>
				</div>
			</div>

			{/* 3. Admin & Author Identity (Header User, /users & /bylines) */}
			<div style={cardStyle}>
				<h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 700 }}>3. Dev Admin & Author Identity (Header, Users & Bylines)</h3>
				<div style={{ ...gridStyle, marginBottom: "12px" }}>
					<ToggleRow
						label="Style Dev Admin & Author Avatars"
						hint="Overrides blue/default initials avatars with frontend author badge shape, accent & font."
						checked={draft.syncAuthorAvatars}
						onChange={(v) => updateField("syncAuthorAvatars", v)}
					/>
					<ToggleRow
						label="Style Dev Admin & Author Names"
						hint="Applies custom/frontend font, color & opacity to header user name & /bylines table names."
						checked={draft.syncAuthorNames}
						onChange={(v) => updateField("syncAuthorNames", v)}
					/>
				</div>
				<div style={gridStyle}>
					<div>
						<label style={labelStyle}>Avatar Badge Shape</label>
						<select
							value={draft.authorAvatarShape}
							onChange={(e) => {
								const val = e.currentTarget.value;
								updateField("authorAvatarShape", val);
							}}
							style={inputStyle}
						>
							{ADMIN_SHAPES_WITH_INHERIT.map((shape) => (
								<option key={shape} value={shape}>
									{shape === "inherit" ? "Inherit Frontend Shape" : shape.charAt(0).toUpperCase() + shape.slice(1)}
								</option>
							))}
						</select>
					</div>
					<div>
						<label style={labelStyle}>Avatar Initials Letters</label>
						<select
							value={String(draft.authorAvatarLetterCount)}
							onChange={(e) => {
								const num = Number(e.currentTarget.value) as 0 | 1 | 2 | 3;
								updateField("authorAvatarLetterCount", num);
							}}
							style={inputStyle}
						>
							<option value="0">Inherit Frontend Letter Count</option>
							<option value="1">1 Letter (e.g. D)</option>
							<option value="2">2 Letters (e.g. DA)</option>
							<option value="3">3 Letters (e.g. DEV)</option>
						</select>
					</div>
					<ColorOverrideField label="Avatar Background Color" value={draft.authorAvatarBgColor} fallbackHex={effectiveAccent} onChange={(v) => updateField("authorAvatarBgColor", v)} />
					<ColorOverrideField label="Avatar Initials Text Color" value={draft.authorAvatarTextColor} fallbackHex="#FFFFFF" onChange={(v) => updateField("authorAvatarTextColor", v)} />
					<RangeField label="Avatar Opacity" value={draft.authorAvatarOpacity} min={20} max={100} onChange={(v) => updateField("authorAvatarOpacity", v)} />
					<FontSelectField label="Avatar Initials Font" value={draft.authorAvatarFontFamily} onChange={(v) => updateField("authorAvatarFontFamily", v)} />
					<ColorOverrideField label="Author / Admin Name Color" value={draft.authorNameColor} fallbackHex={effectiveLightText} onChange={(v) => updateField("authorNameColor", v)} />
					<RangeField label="Author / Admin Name Opacity" value={draft.authorNameOpacity} min={20} max={100} onChange={(v) => updateField("authorNameOpacity", v)} />
					<FontSelectField label="Author / Admin Name Font" value={draft.authorNameFontFamily} onChange={(v) => updateField("authorNameFontFamily", v)} />
				</div>
			</div>

			{/* 4. Switches, Badges, Glass, Buttons, Nav, Fonts & Scrollbar */}
			<div style={cardStyle}>
				<h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 700 }}>4. Switches, Badges, Liquid Glass, Buttons, Nav, Fonts & Scrollbars</h3>
				<div style={{ ...gridStyle, marginBottom: "14px" }}>
					<ToggleRow
						label="Recolor Switches, Checkboxes & Content Type Badges"
						hint="Changes Kumo blue switches and Content Type blue tags to match your brand accent."
						checked={draft.recolorSwitchesAndBadges}
						onChange={(v) => updateField("recolorSwitchesAndBadges", v)}
					/>
					<div>
						<label style={labelStyle}>Liquid Glass Backdrop Mode</label>
						<select
							value={draft.liquidGlassMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["liquidGlassMode"];
								updateField("liquidGlassMode", val);
							}}
							style={inputStyle}
						>
							<option value="inherit">Inherit Frontend Glass Setting</option>
							<option value="on">Force Liquid Glass ON</option>
							<option value="off">Force Flat / Solid Surface</option>
						</select>
					</div>
					<RangeField label="Liquid Glass Surface Opacity" value={draft.glassOpacity} min={50} max={100} onChange={(v) => updateField("glassOpacity", v)} />
				</div>

				<div style={{ ...gridStyle, marginBottom: "14px" }}>
					<div>
						<label style={labelStyle}>Primary Button Fill Style</label>
						<select
							value={draft.buttonFillMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["buttonFillMode"];
								updateField("buttonFillMode", val);
							}}
							style={inputStyle}
						>
							{BTN_FILLS_WITH_INHERIT.map((m) => (
								<option key={m} value={m}>
									{m === "inherit" ? "Inherit Frontend Fill" : m.charAt(0).toUpperCase() + m.slice(1)}
								</option>
							))}
						</select>
					</div>
					<div>
						<label style={labelStyle}>Primary Button Shape</label>
						<select
							value={draft.buttonShapeMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["buttonShapeMode"];
								updateField("buttonShapeMode", val);
							}}
							style={inputStyle}
						>
							{BTN_SHAPES_WITH_INHERIT.map((m) => (
								<option key={m} value={m}>
									{m === "inherit" ? "Inherit Frontend Shape" : m.charAt(0).toUpperCase() + m.slice(1)}
								</option>
							))}
						</select>
					</div>
					<ColorOverrideField label="Primary Button Background" value={draft.buttonBgColor} fallbackHex={effectiveAccent} onChange={(v) => updateField("buttonBgColor", v)} />
					<ColorOverrideField label="Primary Button Text" value={draft.buttonTextColor} fallbackHex="#FFFFFF" onChange={(v) => updateField("buttonTextColor", v)} />
					<RangeField label="Button Opacity" value={draft.buttonOpacity} min={10} max={100} allowInheritZero onChange={(v) => updateField("buttonOpacity", v)} />
				</div>

				<div style={{ ...gridStyle, marginBottom: "14px" }}>
					<div>
						<label style={labelStyle}>Sidebar Nav Item Shape</label>
						<select
							value={draft.navShapeMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["navShapeMode"];
								updateField("navShapeMode", val);
							}}
							style={inputStyle}
						>
							{NAV_SHAPES_WITH_INHERIT.map((m) => (
								<option key={m} value={m}>
									{m === "inherit" ? "Inherit Frontend Nav Shape" : m.charAt(0).toUpperCase() + m.slice(1)}
								</option>
							))}
						</select>
					</div>
					<ColorOverrideField label="Nav Active / Hover Tint" value={draft.navBgColor} fallbackHex={effectiveHover} onChange={(v) => updateField("navBgColor", v)} />
					<ColorOverrideField label="Nav Active Text Color" value={draft.navActiveTextColor} fallbackHex={effectiveHover} onChange={(v) => updateField("navActiveTextColor", v)} />
					<RangeField label="Nav Tint Opacity" value={draft.navTintOpacity} min={5} max={100} allowInheritZero onChange={(v) => updateField("navTintOpacity", v)} />
				</div>

				<div style={gridStyle}>
					<FontSelectField label="Admin Body Font" value={draft.bodyFontFamily} onChange={(v) => updateField("bodyFontFamily", v)} />
					<FontSelectField label="Admin Heading Font" value={draft.headingFontFamily} onChange={(v) => updateField("headingFontFamily", v)} />
					<FontSelectField label="Sidebar & Header Font" value={draft.headerFontFamily} onChange={(v) => updateField("headerFontFamily", v)} />
					<div>
						<label style={labelStyle}>Admin Scrollbar Width</label>
						<select
							value={draft.scrollbarMode}
							onChange={(e) => {
								const val = e.currentTarget.value as AdminThemeConfig["scrollbarMode"];
								updateField("scrollbarMode", val);
							}}
							style={inputStyle}
						>
							<option value="inherit">Inherit Frontend Scrollbar</option>
							<option value="auto">Auto (Standard)</option>
							<option value="thin">Thin (Slim)</option>
							<option value="none">Hidden</option>
						</select>
					</div>
					<ColorOverrideField label="Scrollbar Color" value={draft.scrollbarColor} fallbackHex="#525252" onChange={(v) => updateField("scrollbarColor", v)} />
					<RangeField label="Scrollbar Opacity" value={draft.scrollbarOpacity} min={15} max={100} allowInheritZero onChange={(v) => updateField("scrollbarOpacity", v)} />
				</div>
			</div>

			{/* 5. Custom Admin CSS */}
			<div style={cardStyle}>
				<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
					<h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>5. Custom Admin CSS (Optional)</h3>
					<span style={{ fontSize: "12px", color: "var(--text-color-kumo-subtle, #737373)" }}>{draft.customCss.length} / 4000 chars</span>
				</div>
				<p style={{ margin: "0 0 8px", fontSize: "12px", color: "var(--text-color-kumo-subtle, #737373)" }}>
					Scoped CSS applied only inside EmDash Admin pages (`@import`, `&lt;style&gt;`, and `javascript:` are stripped automatically).
				</p>
				<textarea
					rows={5}
					maxLength={4000}
					value={draft.customCss}
					placeholder={`/* Example: customize sidebar width or card radius */\n#admin-root [data-sidebar="sidebar"] { border-right-width: 1px; }`}
					onChange={(e) => {
						const cssVal = e.currentTarget.value;
						updateField("customCss", cssVal);
					}}
					style={{ ...inputStyle, fontFamily: "ui-monospace, Consolas, monospace", minHeight: "104px" }}
				/>
			</div>
		</div>
	);
}
