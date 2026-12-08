import type maplibregl from "maplibre-gl";
import { getSvgPath } from "./icons";

export const MARKERS_SOURCE_ID = "gis-markers-source";
export const CLUSTERS_LAYER_ID = "gis-clusters";
export const UNCLUSTERED_LAYER_ID = "gis-unclustered-point";
export const PULSE_LAYER_ID = "gis-unclustered-pulse";
export const HOVER_SOURCE_ID = "gis-hover-highlight-source";
export const HOVER_LAYER_ID = "gis-hover-highlight";

export interface MarkerRecord {
	key: string;
	id: string | number;
	category: string;
	iconId: string;
	iconName: string;
	color: string;
	title: string;
	details: Record<string, string>;
	originalLngLat: [number, number];
	offsetLngLat: [number, number];
}

export const PIN_ICON_SPECS: Record<string, { iconName: string; color: string }> = {
	"pin-vuviec": { iconName: "AlertTriangle", color: "#dc2626" },
	"pin-camera": { iconName: "Cctv", color: "#ea580c" },
	"pin-doituong": { iconName: "User", color: "#0891b2" },
	"pin-coquan": { iconName: "Building2", color: "#475569" },
	"pin-cskd": { iconName: "Store", color: "#be185d" },
	"pin-diemnong": { iconName: "Flame", color: "#b91c1c" },
	"pin-tuyenduong-high": { iconName: "MapPin", color: "#dc2626" },
	"pin-tuyenduong-med": { iconName: "MapPin", color: "#f97316" },
	"pin-tuyenduong-low": { iconName: "MapPin", color: "#22c55e" },
};

const pinImageCache = new Map<string, ImageData>();
const clusterImageCache = new Map<string, ImageData>();

const PIN_WIDTH = 76;
const PIN_HEIGHT = 92;

function renderPinSvgToImageData(iconName: string, color: string): Promise<ImageData> {
	return new Promise((resolve, reject) => {
		const svgInner = getSvgPath(iconName);
		const svgMarkup = `
<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}" viewBox="0 0 38 46">
  <defs>
    <filter id="pinShadow" x="-25%" y="-15%" width="150%" height="150%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#0f172a" flood-opacity="0.32" />
    </filter>
  </defs>
  <path
    d="M19 3C10.716 3 4 9.716 4 18c0 10.2 15 24 15 24s15-13.8 15-24c0-8.284-6.716-15-15-15z"
    fill="${color}"
    stroke="#ffffff"
    stroke-width="2.4"
    stroke-linejoin="round"
    filter="url(#pinShadow)"
  />
  <g transform="translate(10, 9.5) scale(0.75)" stroke="#ffffff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${svgInner}
  </g>
</svg>`.trim();

		const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const img = new Image();
		img.onload = () => {
			try {
				const canvas = document.createElement("canvas");
				canvas.width = PIN_WIDTH;
				canvas.height = PIN_HEIGHT;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					URL.revokeObjectURL(url);
					reject(new Error("Canvas 2D context unavailable"));
					return;
				}
				ctx.drawImage(img, 0, 0, PIN_WIDTH, PIN_HEIGHT);
				const imageData = ctx.getImageData(0, 0, PIN_WIDTH, PIN_HEIGHT);
				URL.revokeObjectURL(url);
				resolve(imageData);
			} catch (err) {
				URL.revokeObjectURL(url);
				reject(err);
			}
		};
		img.onerror = (err) => {
			URL.revokeObjectURL(url);
			reject(err);
		};
		img.src = url;
	});
}

export async function ensurePinIcons(mapInstance: maplibregl.Map): Promise<void> {
	const entries = Object.entries(PIN_ICON_SPECS);
	await Promise.all(
		entries.map(async ([iconId, spec]) => {
			if (mapInstance.hasImage(iconId)) return;
			let imageData = pinImageCache.get(iconId);
			if (!imageData) {
				imageData = await renderPinSvgToImageData(spec.iconName, spec.color);
				pinImageCache.set(iconId, imageData);
			}
			if (!mapInstance.hasImage(iconId)) {
				mapInstance.addImage(iconId, imageData, { pixelRatio: 2 });
			}
		}),
	);
}

function parseClusterCountEstimate(label: string): number {
	const clean = label.trim().toLowerCase();
	if (clean.endsWith("m")) {
		const num = parseFloat(clean.slice(0, -1));
		return Number.isFinite(num) ? num * 1_000_000 : 1000;
	}
	if (clean.endsWith("k")) {
		const num = parseFloat(clean.slice(0, -1));
		return Number.isFinite(num) ? num * 1_000 : 1000;
	}
	const parsed = parseInt(clean, 10);
	return Number.isFinite(parsed) ? parsed : 2;
}

export function createClusterImageData(label: string): ImageData {
	const cached = clusterImageCache.get(label);
	if (cached) return cached;

	const count = parseClusterCountEstimate(label);
	let fill = "#0284c7";
	let halo = "rgba(2, 132, 199, 0.24)";
	let diameter = 36;

	if (count >= 200) {
		fill = "#7c3aed";
		halo = "rgba(124, 58, 237, 0.26)";
		diameter = 54;
	} else if (count >= 50) {
		fill = "#dc2626";
		halo = "rgba(220, 38, 38, 0.26)";
		diameter = 48;
	} else if (count >= 10) {
		fill = "#ea580c";
		halo = "rgba(234, 88, 12, 0.25)";
		diameter = 42;
	}

	const pixelRatio = 2;
	const pad = 8;
	const logicalSize = diameter + pad * 2;
	const pxSize = logicalSize * pixelRatio;

	const canvas = document.createElement("canvas");
	canvas.width = pxSize;
	canvas.height = pxSize;
	const ctx = canvas.getContext("2d")!;
	ctx.scale(pixelRatio, pixelRatio);

	const center = logicalSize / 2;
	const innerRadius = diameter / 2 - 2;
	const haloRadius = innerRadius + 5;

	// Outer translucent halo
	ctx.beginPath();
	ctx.arc(center, center, haloRadius, 0, Math.PI * 2);
	ctx.fillStyle = halo;
	ctx.fill();

	// Inner solid circle
	ctx.beginPath();
	ctx.arc(center, center, innerRadius, 0, Math.PI * 2);
	ctx.fillStyle = fill;
	ctx.fill();

	// Crisp white border
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = "#ffffff";
	ctx.stroke();

	// Centered count label
	const fontSize = label.length >= 4 ? 11 : label.length === 3 ? 12 : 13;
	ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
	ctx.fillStyle = "#ffffff";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(label, center, center + 0.5);

	const imageData = ctx.getImageData(0, 0, pxSize, pxSize);
	clusterImageCache.set(label, imageData);
	return imageData;
}

export function handleMissingClusterImage(mapInstance: maplibregl.Map, imageId: string): void {
	if (!imageId.startsWith("cluster-") || mapInstance.hasImage(imageId)) return;
	const label = imageId.slice("cluster-".length) || "•";
	const imageData = createClusterImageData(label);
	mapInstance.addImage(imageId, imageData, { pixelRatio: 2 });
}

const BADGE_KEYS = new Set(["Mức độ", "Cảnh báo", "Trạng thái"]);

export function buildMarkerPopupHtml(record: MarkerRecord): string {
	const { iconName, color, title, details, originalLngLat, id, category } = record;

	let statusBadge = "";
	for (const k of ["Mức độ", "Cảnh báo", "Trạng thái"]) {
		const val = details[k];
		if (val) {
			let bg = "bg-slate-100 text-slate-600";
			if (val === "Rất cao") bg = "bg-red-100 text-red-700";
			else if (val === "Cao") bg = "bg-orange-100 text-orange-700";
			else if (val === "Hoạt động" || val === "Đang hoạt động" || val === "Đã giải quyết") {
				bg = "bg-emerald-100 text-emerald-700";
			} else if (val === "Đang xử lý") bg = "bg-amber-100 text-amber-700";
			else if (val === "Tạm ngưng") bg = "bg-rose-100 text-rose-700";
			statusBadge = `<span class="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${bg}">${val}</span>`;
			break;
		}
	}

	const detailsHtml = Object.entries(details)
		.filter(([key, val]) => !BADGE_KEYS.has(key) && Boolean(val))
		.map(
			([key, val]) => `
        <div class="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0">
          <span class="text-[10px] text-slate-400 font-medium">${key}</span>
          <span class="text-[11px] text-slate-700 font-bold text-right truncate max-w-[130px]" title="${val}">${val}</span>
        </div>
      `,
		)
		.join("");

	const lngText = Number.isFinite(Number(originalLngLat[0]))
		? Number(originalLngLat[0]).toFixed(5)
		: "—";
	const latText = Number.isFinite(Number(originalLngLat[1]))
		? Number(originalLngLat[1]).toFixed(5)
		: "—";

	return `
      <div class="w-[240px] overflow-hidden flex flex-col font-sans">
        <div class="px-4 py-3 relative overflow-hidden" style="background: linear-gradient(135deg, ${color}CC, ${color});">
          <div class="absolute -right-4 -top-4 opacity-20 transform scale-150 pointer-events-none">
            <svg viewBox="0 0 24 24" width="64" height="64" stroke="white" stroke-width="2" fill="none">${getSvgPath(iconName)}</svg>
          </div>
          <div class="relative z-10 flex flex-col gap-1">
            <div class="flex items-center gap-2">
              <div class="bg-white/25 p-1 rounded-lg">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="white" stroke-width="2" fill="none">${getSvgPath(iconName)}</svg>
              </div>
              <span class="text-[9px] text-white/90 font-bold uppercase tracking-widest">${category.split("-")[0]}</span>
            </div>
            <h3 class="font-bold text-white text-[14px] leading-tight drop-shadow-sm mt-1">${title}</h3>
            ${statusBadge ? `<div class="mt-1">${statusBadge}</div>` : ""}
          </div>
        </div>

        <div class="p-4 bg-white flex flex-col gap-1">
          ${detailsHtml}
          <div class="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0">
            <span class="text-[10px] text-slate-400 font-medium">Tọa độ</span>
            <span class="text-[10px] text-slate-500 font-mono bg-slate-50 px-1.5 py-0.5 rounded-md border border-slate-100">${lngText}, ${latText}</span>
          </div>
        </div>

        <div class="px-4 py-2.5 bg-slate-50 flex items-center justify-between border-t border-slate-100">
          <button
            class="text-[10px] text-sky-600 hover:text-sky-700 font-bold flex items-center gap-1 transition-colors"
            onclick="handleViewDetailsGis('${id}', '${category}')"
          >
            <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            Chi tiết
          </button>
          <button
            class="text-[10px] text-red-500 hover:text-red-600 transition-colors flex items-center gap-1 font-bold"
            onclick="handleDeleteGis('${id}', '${category}')"
          >
            <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
            Xóa
          </button>
        </div>
      </div>
    `;
}
