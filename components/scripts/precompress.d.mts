export interface PrecompressStats {
	files: number;
	original: number;
	brotli: number;
	gzip: number;
}

export const COMPRESSIBLE_EXTENSIONS: Set<string>;
export const MIN_SIZE: number;
export function precompressDirectory(dir: string): PrecompressStats;
export function formatStats(dir: string, stats: PrecompressStats): string;
