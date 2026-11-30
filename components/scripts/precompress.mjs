#!/usr/bin/env node
/**
 * Static pre-compression of the built assets.
 *
 * For every compressible file (JS, CSS, JSON, SVG, HTML…) of the given directories,
 * writes a Brotli (`.br`, maximum quality) and a gzip (`.gz`, maximum level) variant,
 * so that a front web server (nginx `brotli_static` / `gzip_static`, Apache
 * `mod_rewrite` rules…) can serve them directly instead of compressing every
 * response on the fly. A variant is only kept when it is actually smaller than the
 * original file, and very small files are skipped.
 *
 * Usage: node components/scripts/precompress.mjs <directory> [<directory>…]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

/** Extensions of the files worth compressing. */
export const COMPRESSIBLE_EXTENSIONS = new Set(['.js', '.mjs', '.css', '.json', '.svg', '.html', '.xml']);

/** Files smaller than this size (in bytes) are not compressed. */
export const MIN_SIZE = 1024;

function isCompressible(file) {
	return COMPRESSIBLE_EXTENSIONS.has(path.extname(file).toLowerCase());
}

function* walk(dir) {
	for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) yield* walk(full);
		else if (entry.isFile()) yield full;
	}
}

function writeVariant(file, suffix, data, originalSize) {
	const target = file + suffix;
	if (data.length < originalSize) {
		fs.writeFileSync(target, data);
		return data.length;
	}
	fs.rmSync(target, {force: true});
	return originalSize;
}

/**
 * Pre-compresses every compressible file of `dir` (recursively).
 * Returns the number of processed files and their total original / Brotli / gzip sizes.
 */
export function precompressDirectory(dir) {
	const stats = {files: 0, original: 0, brotli: 0, gzip: 0};
	if (!fs.existsSync(dir)) return stats;
	for (const file of walk(dir)) {
		if (!isCompressible(file)) continue;
		const content = fs.readFileSync(file);
		if (content.length < MIN_SIZE) continue;
		const brotli = zlib.brotliCompressSync(content, {
			params: {
				[zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY,
				[zlib.constants.BROTLI_PARAM_SIZE_HINT]: content.length,
			},
		});
		const gzip = zlib.gzipSync(content, {level: zlib.constants.Z_BEST_COMPRESSION});
		stats.files += 1;
		stats.original += content.length;
		stats.brotli += writeVariant(file, '.br', brotli, content.length);
		stats.gzip += writeVariant(file, '.gz', gzip, content.length);
	}
	return stats;
}

function formatSize(bytes) {
	return `${(bytes / 1024).toFixed(1)} kB`;
}

/** Human readable summary of {@link precompressDirectory} statistics. */
export function formatStats(dir, stats) {
	return `precompress ${dir}: ${stats.files} files, ${formatSize(stats.original)}`
		+ ` → br ${formatSize(stats.brotli)}, gz ${formatSize(stats.gzip)}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const dirs = process.argv.slice(2);
	if (!dirs.length) {
		console.error('Usage: node components/scripts/precompress.mjs <directory> [<directory>…]');
		process.exit(1);
	}
	for (const dir of dirs) {
		console.log(formatStats(dir, precompressDirectory(path.resolve(dir))));
	}
}
