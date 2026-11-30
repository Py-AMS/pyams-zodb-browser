#!/usr/bin/env node
/**
 * Generates a "coverage" SVG badge from the vitest `json-summary` coverage report.
 *
 * Usage: node components/scripts/coverage-badge.cjs [summaryFile] [outputFile]
 *   summaryFile: default `coverage/coverage-summary.json`
 *   outputFile:  default `coverage/coverage.svg`
 *
 * The badge displays the lines coverage percentage; its colour depends on the value.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const summaryFile = path.resolve(root, process.argv[2] || 'coverage/coverage-summary.json');
const outputFile = path.resolve(root, process.argv[3] || 'coverage/coverage.svg');

function readPercentage() {
    try {
        const summary = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));
        const pct = summary?.total?.lines?.pct;
        return typeof pct === 'number' ? pct : null;
    } catch (error) {
        console.warn(`Unable to read coverage summary ${summaryFile}: ${error.message}`);
        return null;
    }
}

function colorFor(pct) {
    if (pct === null) return '#9f9f9f';
    if (pct >= 90) return '#4c1';
    if (pct >= 80) return '#97ca00';
    if (pct >= 70) return '#a4a61d';
    if (pct >= 60) return '#dfb317';
    if (pct >= 50) return '#fe7d37';
    return '#e05d44';
}

// Approximate text width for Verdana 11px (enough for a badge).
function textWidth(text) {
    return Math.round(text.length * 6.5 + 10);
}

function renderBadge(label, value, color) {
    const labelWidth = textWidth(label);
    const valueWidth = textWidth(value);
    const width = labelWidth + valueWidth;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>
    <rect width="${width}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${label}</text>
    <text x="${labelWidth / 2}" y="14">${label}</text>
    <text x="${labelWidth + valueWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${value}</text>
    <text x="${labelWidth + valueWidth / 2}" y="14">${value}</text>
  </g>
</svg>
`;
}

const pct = readPercentage();
const value = pct === null ? 'unknown' : `${pct.toFixed(1)}%`;
fs.mkdirSync(path.dirname(outputFile), { recursive: true });
fs.writeFileSync(outputFile, renderBadge('coverage', value, colorFor(pct)));
console.log(`Coverage badge written to ${path.relative(root, outputFile)} (${value})`);
