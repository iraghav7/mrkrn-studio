import * as React from "react";
import type { PluginAdminExports } from "emdash";
import { ThemeHubPage } from "./ThemeHubPage";

export { NewsletterSubscribersPage } from "./NewsletterSubscribersPage";

const StudioTab = () => <ThemeHubPage initialTab="settings" />;
const BackupMigrationTab = () => <ThemeHubPage initialTab="backup-migration" />;
const SystemHealthTab = () => <ThemeHubPage initialTab="system-health" />;
const AppearanceTab = () => <ThemeHubPage initialTab="branding" />;
const AdminThemeTab = () => <ThemeHubPage initialTab="admin-theme" />;
const HomepageTab = () => <ThemeHubPage initialTab="homepage" />;
const VisualStoriesTab = () => <ThemeHubPage initialTab="visual-stories" />;
const SettingsTab = () => <ThemeHubPage initialTab="settings" />;
const SeoTab = () => <ThemeHubPage initialTab="seo" />;
const AnalyticsTab = () => <ThemeHubPage initialTab="analytics" />;
const MonetizationTab = () => <ThemeHubPage initialTab="monetization" />;
const AdsTxtTab = () => <ThemeHubPage initialTab="ads-txt" />;
const AdPlacementsTab = () => <ThemeHubPage initialTab="ad-placements" />;
const AiEditorTab = () => <ThemeHubPage initialTab="ai-editor" />;
const NewsletterTab = () => <ThemeHubPage initialTab="newsletter" />;

export const pages: PluginAdminExports["pages"] = {
	"/studio": StudioTab,
	"/backup-migration": BackupMigrationTab,
	"/system-health": SystemHealthTab,
	"/appearance": AppearanceTab,
	"/admin-theme": AdminThemeTab,
	"/homepage": HomepageTab,
	"/visual-stories": VisualStoriesTab,
	"/settings": SettingsTab,
	"/seo": SeoTab,
	"/analytics": AnalyticsTab,
	"/monetization": MonetizationTab,
	"/ads-txt": AdsTxtTab,
	"/ad-placements": AdPlacementsTab,
	"/ai-editor": AiEditorTab,
	"/newsletter": NewsletterTab,
};
