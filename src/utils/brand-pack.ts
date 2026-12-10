import { decodePngBase64 } from "./theme-settings.mjs";

export { decodePngBase64 };
export type BrandPackMaskShape = "original" | "circle" | "rounded" | "square";

export interface GeneratedBrandPack {
	logoPngBase64: string;
	favicon32PngBase64: string;
	appleTouch180PngBase64: string;
	pwa192PngBase64: string;
	pwa512PngBase64: string;
	pwaMaskablePngBase64: string;
}

function canvasToBase64(canvas: HTMLCanvasElement): string {
	const dataUrl = canvas.toDataURL("image/png");
	return dataUrl.replace(/^data:image\/png;base64,/, "");
}

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}

function renderSquareIcon(
	img: HTMLImageElement,
	size: number,
	maskShape: BrandPackMaskShape,
	backgroundColor?: string,
	paddingRatio = 0.08,
): string {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas 2D context is unavailable.");

	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.clearRect(0, 0, size, size);

	if (maskShape === "circle") {
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
		ctx.closePath();
		ctx.clip();
	} else if (maskShape === "rounded") {
		drawRoundedRectPath(ctx, size * 0.04, size * 0.04, size * 0.92, size * 0.92, size * 0.22);
		ctx.clip();
	} else if (maskShape === "square") {
		ctx.beginPath();
		ctx.rect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
		ctx.closePath();
		ctx.clip();
	}

	if (backgroundColor) {
		ctx.fillStyle = backgroundColor;
		ctx.fillRect(0, 0, size, size);
	}

	const pad = size * paddingRatio;
	const avail = size - pad * 2;
	const srcW = Math.max(1, img.naturalWidth || img.width || size);
	const srcH = Math.max(1, img.naturalHeight || img.height || size);
	const scale = Math.min(avail / srcW, avail / srcH);
	const drawW = srcW * scale;
	const drawH = srcH * scale;
	const dx = (size - drawW) / 2;
	const dy = (size - drawH) / 2;

	ctx.drawImage(img, dx, dy, drawW, drawH);
	return canvasToBase64(canvas);
}

function renderHeaderLogo(img: HTMLImageElement): string {
	const srcW = Math.max(1, img.naturalWidth || img.width || 256);
	const srcH = Math.max(1, img.naturalHeight || img.height || 128);
	const maxW = 560;
	const maxH = 160;
	const scale = Math.min(maxW / srcW, maxH / srcH, 1);
	const outW = Math.max(64, Math.round(srcW * scale));
	const outH = Math.max(48, Math.round(srcH * scale));

	const canvas = document.createElement("canvas");
	canvas.width = outW;
	canvas.height = outH;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas 2D context is unavailable.");

	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.clearRect(0, 0, outW, outH);
	ctx.drawImage(img, 0, 0, outW, outH);
	return canvasToBase64(canvas);
}

function loadFileToImage(file: File): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error("Could not read selected image file."));
		reader.onload = () => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error("Selected file could not be decoded as an image."));
			img.src = String(reader.result || "");
		};
		reader.readAsDataURL(file);
	});
}

export type GeneratedFaviconPack = Omit<GeneratedBrandPack, "logoPngBase64">;

/**
 * Generates only a clean aspect-preserved transparent Header/Footer Logo PNG.
 */
export async function generateLogoOnlyFromFile(file: File): Promise<{ logoPngBase64: string }> {
	const img = await loadFileToImage(file);
	return { logoPngBase64: renderHeaderLogo(img) };
}

function renderOgCanvasPng(img: HTMLImageElement, width: number, height: number): string {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas 2D context is unavailable.");
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.fillStyle = "#FFFFFF";
	ctx.fillRect(0, 0, width, height);
	const srcW = Math.max(1, img.naturalWidth || img.width || width);
	const srcH = Math.max(1, img.naturalHeight || img.height || height);
	const scale = Math.min(width / srcW, height / srcH);
	const drawW = srcW * scale;
	const drawH = srcH * scale;
	ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
	return canvasToBase64(canvas);
}

/**
 * Converts an uploaded image to a 1200x630 Open Graph PNG (auto-fitting below ~1.8MB).
 */
export async function generateSeoOgImageFromFile(file: File): Promise<{ pngBase64: string }> {
	const img = await loadFileToImage(file);
	let pngBase64 = renderOgCanvasPng(img, 1200, 630);
	if (pngBase64.length > 2_300_000) {
		pngBase64 = renderOgCanvasPng(img, 960, 504);
	}
	return { pngBase64 };
}

function renderPortraitCoverCanvasPng(img: HTMLImageElement, width: number, height: number): string {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas 2D context is unavailable.");
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	const srcW = Math.max(1, img.naturalWidth || img.width || width);
	const srcH = Math.max(1, img.naturalHeight || img.height || height);
	const scale = Math.max(width / srcW, height / srcH);
	const drawW = srcW * scale;
	const drawH = srcH * scale;
	ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
	return canvasToBase64(canvas);
}

/**
 * Converts an uploaded photo into a crisp 9:16 (720x1280) portrait Visual Story image.
 */
export async function generateStoryImageFromFile(file: File): Promise<{ pngBase64: string }> {
	const img = await loadFileToImage(file);
	let pngBase64 = renderPortraitCoverCanvasPng(img, 720, 1280);
	if (pngBase64.length > 2_300_000) {
		pngBase64 = renderPortraitCoverCanvasPng(img, 540, 960);
	}
	return { pngBase64 };
}

/**
 * Generates only the 5-size Favicon & PWA Icon pack (32px, 180px Apple, 192px, 512px, 512px Maskable).
 */
export async function generateFaviconPackFromFile(
	file: File,
	maskShape: BrandPackMaskShape = "original",
	maskableBgColor = "#FF4500",
): Promise<GeneratedFaviconPack> {
	const img = await loadFileToImage(file);
	return {
		favicon32PngBase64: renderSquareIcon(img, 32, maskShape, undefined, 0.04),
		appleTouch180PngBase64: renderSquareIcon(img, 180, maskShape === "original" ? "original" : maskShape, "#FFFFFF", 0.1),
		pwa192PngBase64: renderSquareIcon(img, 192, maskShape, undefined, 0.06),
		pwa512PngBase64: renderSquareIcon(img, 512, maskShape, undefined, 0.06),
		pwaMaskablePngBase64: renderSquareIcon(img, 512, "original", maskableBgColor || "#FF4500", 0.18),
	};
}

/**
 * Generates a full Logo + Favicon + Apple Touch + PWA Icon pack (transparent PNGs)
 * directly in the browser from any uploaded PNG/JPG/WebP/GIF/SVG image.
 */
export async function generateBrandPackFromFile(
	file: File,
	maskShape: BrandPackMaskShape = "original",
	maskableBgColor = "#FF4500",
): Promise<GeneratedBrandPack> {
	const img = await loadFileToImage(file);
	return {
		logoPngBase64: renderHeaderLogo(img),
		favicon32PngBase64: renderSquareIcon(img, 32, maskShape, undefined, 0.04),
		appleTouch180PngBase64: renderSquareIcon(img, 180, maskShape === "original" ? "original" : maskShape, "#FFFFFF", 0.1),
		pwa192PngBase64: renderSquareIcon(img, 192, maskShape, undefined, 0.06),
		pwa512PngBase64: renderSquareIcon(img, 512, maskShape, undefined, 0.06),
		pwaMaskablePngBase64: renderSquareIcon(img, 512, "original", maskableBgColor || "#FF4500", 0.18),
	};
}
