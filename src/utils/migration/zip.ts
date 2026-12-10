const MAX_ARCHIVE_FILES = 5000;
const MAX_ENTRY_BYTES = 32 * 1024 * 1024; // 32 MB per entry
const MAX_TOTAL_UNCOMPRESSED = 160 * 1024 * 1024; // 160 MB archive guard

export interface ZipEntryInput {
	path: string;
	data: Uint8Array | string;
	compress?: boolean;
	modifiedAt?: Date;
}

export interface ParsedZipEntry {
	path: string;
	data: Uint8Array;
	size: number;
	crc32: number;
	method: number;
}

const CRC32_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let k = 0; k < 8; k++) {
			c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

export function crc32Bytes(data: Uint8Array): number {
	let crc = 0xffffffff;
	for (let i = 0; i < data.length; i++) {
		crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function sanitizeZipPath(raw: string): string {
	const clean = String(raw || "")
		.replace(/\\/g, "/")
		.replace(/^\/+/, "")
		.replace(/\0/g, "");
	if (!clean || clean.includes("..")) {
		throw new Error(`Unsafe ZIP entry path: ${raw}`);
	}
	const segments = clean.split("/").filter(Boolean);
	if (segments.length === 0 || segments.some((seg) => seg === "." || seg === "..")) {
		throw new Error(`Invalid ZIP entry path: ${raw}`);
	}
	return segments.join("/");
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
	const year = Math.max(1980, date.getUTCFullYear());
	const dosDate = ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
	const dosTime = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1);
	return { dosTime: dosTime & 0xffff, dosDate: dosDate & 0xffff };
}

async function rawDeflate(bytes: Uint8Array): Promise<Uint8Array | null> {
	if (typeof CompressionStream !== "function" || bytes.byteLength < 128) return null;
	try {
		const stream = new CompressionStream("deflate-raw");
		const writer = stream.writable.getWriter();
		const chunk = new Uint8Array(bytes.byteLength);
		chunk.set(bytes);
		void writer.write(chunk);
		void writer.close();
		const ab = await new Response(stream.readable).arrayBuffer();
		return new Uint8Array(ab);
	} catch {
		return null;
	}
}

async function rawInflate(bytes: Uint8Array): Promise<Uint8Array> {
	if (typeof DecompressionStream !== "function") {
		throw new Error("DecompressionStream('deflate-raw') is not available in this runtime.");
	}
	const stream = new DecompressionStream("deflate-raw");
	const writer = stream.writable.getWriter();
	const chunk = new Uint8Array(bytes.byteLength);
	chunk.set(bytes);
	void writer.write(chunk);
	void writer.close();
	const ab = await new Response(stream.readable).arrayBuffer();
	return new Uint8Array(ab);
}

/**
 * Builds a standard PKZIP archive (supports STORE and DEFLATE with IEEE CRC-32).
 */
export async function buildZipArchive(entries: ZipEntryInput[]): Promise<Uint8Array> {
	if (entries.length > MAX_ARCHIVE_FILES) {
		throw new Error(`Too many files for archive (${entries.length} > ${MAX_ARCHIVE_FILES}).`);
	}
	const encoder = new TextEncoder();
	const localChunks: Uint8Array[] = [];
	const centralChunks: Uint8Array[] = [];
	let offset = 0;

	for (const entry of entries) {
		const path = sanitizeZipPath(entry.path);
		const nameBytes = encoder.encode(path);
		const rawBytes = typeof entry.data === "string" ? encoder.encode(entry.data) : entry.data;
		if (rawBytes.byteLength > MAX_ENTRY_BYTES) {
			throw new Error(`Archive entry exceeds limit: ${path}`);
		}
		const crc = crc32Bytes(rawBytes);
		let payload = rawBytes;
		let method = 0;
		if (entry.compress !== false) {
			const compressed = await rawDeflate(rawBytes);
			if (compressed && compressed.byteLength < rawBytes.byteLength) {
				payload = compressed;
				method = 8;
			}
		}

		const { dosTime, dosDate } = toDosTimeDate(entry.modifiedAt ?? new Date());
		const localHeader = new Uint8Array(30 + nameBytes.length);
		const lv = new DataView(localHeader.buffer);
		lv.setUint32(0, 0x04034b50, true);
		lv.setUint16(4, 20, true);
		lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
		lv.setUint16(8, method, true);
		lv.setUint16(10, dosTime, true);
		lv.setUint16(12, dosDate, true);
		lv.setUint32(14, crc, true);
		lv.setUint32(18, payload.byteLength, true);
		lv.setUint32(22, rawBytes.byteLength, true);
		lv.setUint16(26, nameBytes.length, true);
		lv.setUint16(28, 0, true);
		localHeader.set(nameBytes, 30);

		localChunks.push(localHeader, payload);

		const centralHeader = new Uint8Array(46 + nameBytes.length);
		const cv = new DataView(centralHeader.buffer);
		cv.setUint32(0, 0x02014b50, true);
		cv.setUint16(4, 20, true);
		cv.setUint16(6, 20, true);
		cv.setUint16(8, 0x0800, true);
		cv.setUint16(10, method, true);
		cv.setUint16(12, dosTime, true);
		cv.setUint16(14, dosDate, true);
		cv.setUint32(16, crc, true);
		cv.setUint32(20, payload.byteLength, true);
		cv.setUint32(24, rawBytes.byteLength, true);
		cv.setUint16(28, nameBytes.length, true);
		cv.setUint16(30, 0, true);
		cv.setUint16(32, 0, true);
		cv.setUint16(34, 0, true);
		cv.setUint16(36, 0, true);
		cv.setUint32(38, 0, true);
		cv.setUint32(42, offset, true);
		centralHeader.set(nameBytes, 46);
		centralChunks.push(centralHeader);

		offset += localHeader.byteLength + payload.byteLength;
	}

	let centralSize = 0;
	for (const c of centralChunks) centralSize += c.byteLength;

	const eocd = new Uint8Array(22);
	const ev = new DataView(eocd.buffer);
	ev.setUint32(0, 0x06054b50, true);
	ev.setUint16(4, 0, true);
	ev.setUint16(6, 0, true);
	ev.setUint16(8, entries.length, true);
	ev.setUint16(10, entries.length, true);
	ev.setUint32(12, centralSize, true);
	ev.setUint32(16, offset, true);
	ev.setUint16(20, 0, true);

	const totalSize = offset + centralSize + eocd.byteLength;
	const out = new Uint8Array(totalSize);
	let cursor = 0;
	for (const chunk of localChunks) {
		out.set(chunk, cursor);
		cursor += chunk.byteLength;
	}
	for (const chunk of centralChunks) {
		out.set(chunk, cursor);
		cursor += chunk.byteLength;
	}
	out.set(eocd, cursor);
	return out;
}

/**
 * Parses and validates a PKZIP archive (supports STORE=0 and DEFLATE=8), enforcing CRC-32 and path traversal limits.
 */
export async function parseZipArchive(bytes: Uint8Array): Promise<ParsedZipEntry[]> {
	if (bytes.byteLength < 22) {
		throw new Error("File is too small to be a valid ZIP archive.");
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const minOffset = Math.max(0, bytes.byteLength - 65557);
	let eocdOffset = -1;
	for (let i = bytes.byteLength - 22; i >= minOffset; i--) {
		if (view.getUint32(i, true) === 0x06054b50) {
			eocdOffset = i;
			break;
		}
	}
	if (eocdOffset < 0) {
		throw new Error("Invalid ZIP archive: End of Central Directory record missing.");
	}

	const entryCount = view.getUint16(eocdOffset + 10, true);
	const centralSize = view.getUint32(eocdOffset + 12, true);
	const centralOffset = view.getUint32(eocdOffset + 16, true);
	if (entryCount > MAX_ARCHIVE_FILES) {
		throw new Error(`ZIP archive exceeds file limit (${entryCount} > ${MAX_ARCHIVE_FILES}).`);
	}
	if (centralOffset + centralSize > eocdOffset) {
		throw new Error("Corrupted ZIP central directory bounds.");
	}

	const decoder = new TextDecoder();
	const results: ParsedZipEntry[] = [];
	let totalUncompressed = 0;
	let pos = centralOffset;

	for (let i = 0; i < entryCount; i++) {
		if (pos + 46 > centralOffset + centralSize || view.getUint32(pos, true) !== 0x02014b50) {
			throw new Error("Corrupted ZIP central directory entry.");
		}
		const method = view.getUint16(pos + 10, true);
		const expectedCrc = view.getUint32(pos + 16, true);
		const compressedSize = view.getUint32(pos + 20, true);
		const uncompressedSize = view.getUint32(pos + 24, true);
		const nameLen = view.getUint16(pos + 28, true);
		const extraLen = view.getUint16(pos + 30, true);
		const commentLen = view.getUint16(pos + 32, true);
		const localOffset = view.getUint32(pos + 42, true);

		const rawName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
		pos += 46 + nameLen + extraLen + commentLen;

		if (rawName.endsWith("/")) continue; // directory entry
		const cleanPath = sanitizeZipPath(rawName);
		if (uncompressedSize > MAX_ENTRY_BYTES) {
			throw new Error(`ZIP entry exceeds size limit: ${cleanPath}`);
		}
		totalUncompressed += uncompressedSize;
		if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED) {
			throw new Error("ZIP archive uncompressed payload exceeds 160 MB safety limit.");
		}

		if (localOffset + 30 > bytes.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) {
			throw new Error(`Invalid local header for ZIP entry: ${cleanPath}`);
		}
		const localNameLen = view.getUint16(localOffset + 26, true);
		const localExtraLen = view.getUint16(localOffset + 28, true);
		const dataStart = localOffset + 30 + localNameLen + localExtraLen;
		const dataEnd = dataStart + compressedSize;
		if (dataEnd > bytes.byteLength) {
			throw new Error(`Truncated data for ZIP entry: ${cleanPath}`);
		}

		const compressedSlice = bytes.subarray(dataStart, dataEnd);
		let extracted: Uint8Array;
		if (method === 0) {
			extracted = compressedSlice.slice();
		} else if (method === 8) {
			extracted = await rawInflate(compressedSlice);
		} else {
			throw new Error(`Unsupported ZIP compression method (${method}) for ${cleanPath}`);
		}

		if (extracted.byteLength !== uncompressedSize) {
			throw new Error(`Size mismatch in ZIP entry: ${cleanPath}`);
		}
		const actualCrc = crc32Bytes(extracted);
		if (actualCrc !== expectedCrc) {
			throw new Error(`CRC-32 integrity check failed for ZIP entry: ${cleanPath}`);
		}

		results.push({
			path: cleanPath,
			data: extracted,
			size: extracted.byteLength,
			crc32: actualCrc,
			method,
		});
	}

	return results;
}
