import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { MapPin, Plus, Minus, LocateFixed, Layers, Satellite } from "lucide-react";
import binhminhBoundaryData from "../data/binhminh.json";
import binhminhKhuPhoData from "../data/binhminh-khupho.json";

export interface MapTilesContextValue {
	tileServerUrl: string | null;
	satelliteTileUrl: string | null;
	defaultStyleMode: "standard" | "satellite";
	satMaxZoom?: number;
}

const MapTilesContext = createContext<MapTilesContextValue>({
	tileServerUrl: null,
	satelliteTileUrl: null,
	defaultStyleMode: "standard",
	satMaxZoom: 17,
});

export function MapTilesProvider({
	tileServerUrl,
	satelliteTileUrl,
	defaultStyleMode,
	satMaxZoom = 17,
	children,
}: MapTilesContextValue & { children: React.ReactNode }) {
	const value = useMemo(
		() => ({ tileServerUrl, satelliteTileUrl, defaultStyleMode, satMaxZoom }),
		[tileServerUrl, satelliteTileUrl, defaultStyleMode, satMaxZoom],
	);
	return <MapTilesContext.Provider value={value}>{children}</MapTilesContext.Provider>;
}

export function useMapTiles() {
	return useContext(MapTilesContext);
}

export interface MiniMapPreviewProps {
	lng?: number | null;
	lat?: number | null;
	routeCoordinates?: [number, number][];
	accentColor?: string;
	radiusMeters?: number;
	title?: string;
	onCoordsChange?: (lng: number, lat: number) => void;
	onPickOnBigMap?: () => void;
	pickButtonLabel?: string;
	className?: string;
}

const buildCircleGeoJson = (lng: number, lat: number, radiusMeters: number) => {
	const steps = 48;
	const coords: [number, number][] = [];
	const earthRadius = 6371008.8;
	const latRad = (lat * Math.PI) / 180;
	const dLat = (radiusMeters / earthRadius) * (180 / Math.PI);
	const dLng = dLat / Math.max(0.01, Math.cos(latRad));

	for (let i = 0; i <= steps; i++) {
		const angle = (i / steps) * 2 * Math.PI;
		coords.push([lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)]);
	}
	return {
		type: "FeatureCollection" as const,
		features: [
			{
				type: "Feature" as const,
				properties: {},
				geometry: {
					type: "Polygon" as const,
					coordinates: [coords],
				},
			},
		],
	};
};

export default function MiniMapPreview({
	lng,
	lat,
	routeCoordinates,
	accentColor = "#0284c7",
	radiusMeters,
	title = "Xem trước vị trí trên bản đồ",
	onCoordsChange,
	onPickOnBigMap,
	pickButtonLabel = "Chọn trên bản đồ lớn",
	className = "",
}: MiniMapPreviewProps) {
	const { tileServerUrl, satelliteTileUrl, defaultStyleMode, satMaxZoom = 17 } = useMapTiles();
	const [styleMode, setStyleMode] = useState<"standard" | "satellite">(defaultStyleMode);
	const [zoomLevel, setZoomLevel] = useState<number>(16);
	const [isMapReady, setIsMapReady] = useState(false);

	const mapContainerRef = useRef<HTMLDivElement>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);
	const markerRef = useRef<maplibregl.Marker | null>(null);
	const onCoordsChangeRef = useRef(onCoordsChange);
	onCoordsChangeRef.current = onCoordsChange;

	const validRoute = useMemo(
		() =>
			Array.isArray(routeCoordinates)
				? routeCoordinates.filter(
						(c) =>
							Array.isArray(c) &&
							c.length >= 2 &&
							Number.isFinite(Number(c[0])) &&
							Number.isFinite(Number(c[1])),
					)
				: [],
		[routeCoordinates],
	);

	const isRouteMode = validRoute.length > 0;
	const hasPoint =
		!isRouteMode &&
		lng !== null &&
		lng !== undefined &&
		lat !== null &&
		lat !== undefined &&
		Number.isFinite(Number(lng)) &&
		Number.isFinite(Number(lat)) &&
		Number(lng) !== 0 &&
		Number(lat) !== 0;

	const hasAnyLocation = isRouteMode || hasPoint;

	useEffect(() => {
		setStyleMode(defaultStyleMode);
	}, [defaultStyleMode]);

	// Khởi tạo bản đồ nhỏ khi đã có tọa độ & tileServerUrl
	useEffect(() => {
		if (!hasAnyLocation || !mapContainerRef.current || !tileServerUrl) return;

		setIsMapReady(false);
		const initialCenter: [number, number] = isRouteMode
			? [Number(validRoute[0][0]), Number(validRoute[0][1])]
			: [Number(lng), Number(lat)];

		const satSource = satelliteTileUrl
			? {
					"mini-sat": {
						type: "raster" as const,
						tiles: [satelliteTileUrl],
						tileSize: 256,
						minzoom: 5,
						maxzoom: Math.max(16, Math.min(18, satMaxZoom || 17)),
					},
				}
			: {};

		const satLayer = satelliteTileUrl
			? [
					{
						id: "mini-sat-layer",
						type: "raster" as const,
						source: "mini-sat",
						layout: {
							visibility: (styleMode === "satellite" ? "visible" : "none") as
								| "visible"
								| "none",
						},
					},
				]
			: [];

		const mapInstance = new maplibregl.Map({
			container: mapContainerRef.current,
			style: {
				version: 8,
				sources: {
					"mini-osm": {
						type: "raster",
						tiles: [tileServerUrl],
						tileSize: 256,
						minzoom: 5,
						maxzoom: 18,
					},
					...satSource,
					"mini-boundary": {
						type: "geojson",
						data: binhminhBoundaryData as any,
					},
					"mini-khupho": {
						type: "geojson",
						data: binhminhKhuPhoData as any,
					},
				},
				layers: [
					{
						id: "mini-osm-layer",
						type: "raster",
						source: "mini-osm",
						layout: {
							visibility:
								styleMode === "standard" || !satelliteTileUrl ? "visible" : "none",
						},
					},
					...satLayer,
					{
						id: "mini-khupho-line",
						type: "line",
						source: "mini-khupho",
						paint: {
							"line-color": "#4f46e5",
							"line-width": 1.1,
							"line-dasharray": [4, 3],
							"line-opacity": 0.6,
						},
					},
					{
						id: "mini-boundary-line",
						type: "line",
						source: "mini-boundary",
						paint: {
							"line-color": "#ef4444",
							"line-width": 1.6,
							"line-dasharray": [3, 2],
							"line-opacity": 0.8,
						},
					},
				],
			},
			center: initialCenter,
			zoom: 16,
			minZoom: 10,
			maxZoom: 18,
			attributionControl: false,
		});

		mapRef.current = mapInstance;

		mapInstance.on("zoom", () => {
			setZoomLevel(mapInstance.getZoom());
		});

		mapInstance.on("load", () => {
			setIsMapReady(true);
			setZoomLevel(mapInstance.getZoom());

			// Layer vòng bán kính (nếu có)
			mapInstance.addSource("mini-radius", {
				type: "geojson",
				data: { type: "FeatureCollection", features: [] },
			});
			mapInstance.addLayer({
				id: "mini-radius-fill",
				type: "fill",
				source: "mini-radius",
				paint: {
					"fill-color": accentColor,
					"fill-opacity": 0.16,
				},
			});
			mapInstance.addLayer({
				id: "mini-radius-line",
				type: "line",
				source: "mini-radius",
				paint: {
					"line-color": accentColor,
					"line-width": 1.5,
					"line-opacity": 0.75,
				},
			});

			// Layer tuyến đường (nếu có)
			mapInstance.addSource("mini-route", {
				type: "geojson",
				data: { type: "FeatureCollection", features: [] },
			});
			mapInstance.addLayer({
				id: "mini-route-line",
				type: "line",
				source: "mini-route",
				layout: { "line-cap": "round", "line-join": "round" },
				paint: {
					"line-color": accentColor,
					"line-width": 4,
					"line-opacity": 0.9,
				},
			});
			mapInstance.addSource("mini-route-endpoints", {
				type: "geojson",
				data: { type: "FeatureCollection", features: [] },
			});
			mapInstance.addLayer({
				id: "mini-route-endpoints-circle",
				type: "circle",
				source: "mini-route-endpoints",
				paint: {
					"circle-radius": 5,
					"circle-color": ["get", "color"],
					"circle-stroke-width": 2,
					"circle-stroke-color": "#ffffff",
				},
			});
		});

		if (!isRouteMode) {
			const marker = new maplibregl.Marker({
				color: accentColor,
				draggable: Boolean(onCoordsChangeRef.current),
			})
				.setLngLat(initialCenter)
				.addTo(mapInstance);

			if (onCoordsChangeRef.current) {
				marker.on("dragend", () => {
					const pos = marker.getLngLat();
					onCoordsChangeRef.current?.(
						Number(pos.lng.toFixed(6)),
						Number(pos.lat.toFixed(6)),
					);
				});

				mapInstance.on("click", (e) => {
					const nextLng = Number(e.lngLat.lng.toFixed(6));
					const nextLat = Number(e.lngLat.lat.toFixed(6));
					marker.setLngLat([nextLng, nextLat]);
					onCoordsChangeRef.current?.(nextLng, nextLat);
				});
			}

			markerRef.current = marker;
		}

		return () => {
			markerRef.current?.remove();
			markerRef.current = null;
			mapInstance.remove();
			mapRef.current = null;
			setIsMapReady(false);
		};
	}, [hasAnyLocation, isRouteMode, tileServerUrl, satelliteTileUrl]);

	// Cập nhật style Bản đồ / Vệ tinh
	useEffect(() => {
		const m = mapRef.current;
		if (!m || !isMapReady) return;
		const showSat = styleMode === "satellite" && Boolean(satelliteTileUrl);
		if (m.getLayer("mini-osm-layer")) {
			m.setLayoutProperty("mini-osm-layer", "visibility", showSat ? "none" : "visible");
		}
		if (m.getLayer("mini-sat-layer")) {
			m.setLayoutProperty("mini-sat-layer", "visibility", showSat ? "visible" : "none");
		}
	}, [styleMode, isMapReady, satelliteTileUrl]);

	// Cập nhật marker & tâm bản đồ khi lng/lat thay đổi từ bên ngoài
	useEffect(() => {
		const m = mapRef.current;
		if (!m || !hasPoint || isRouteMode) return;
		const target: [number, number] = [Number(lng), Number(lat)];
		if (markerRef.current) {
			const cur = markerRef.current.getLngLat();
			if (Math.abs(cur.lng - target[0]) > 1e-7 || Math.abs(cur.lat - target[1]) > 1e-7) {
				markerRef.current.setLngLat(target);
				m.easeTo({ center: target, duration: 280 });
			}
		}
	}, [lng, lat, hasPoint, isRouteMode]);

	// Cập nhật vòng tròn bán kính (Điểm nóng)
	useEffect(() => {
		const m = mapRef.current;
		if (!m || !isMapReady) return;
		const src = m.getSource("mini-radius") as maplibregl.GeoJSONSource | undefined;
		if (!src) return;
		if (hasPoint && radiusMeters && radiusMeters > 0) {
			src.setData(buildCircleGeoJson(Number(lng), Number(lat), radiusMeters) as any);
		} else {
			src.setData({ type: "FeatureCollection", features: [] });
		}
	}, [lng, lat, hasPoint, radiusMeters, isMapReady]);

	// Cập nhật tuyến đường LineString & fitBounds
	useEffect(() => {
		const m = mapRef.current;
		if (!m || !isMapReady || !isRouteMode) return;
		const routeSrc = m.getSource("mini-route") as maplibregl.GeoJSONSource | undefined;
		const ptsSrc = m.getSource("mini-route-endpoints") as maplibregl.GeoJSONSource | undefined;
		if (routeSrc) {
			routeSrc.setData({
				type: "FeatureCollection",
				features:
					validRoute.length >= 2
						? [
								{
									type: "Feature",
									properties: {},
									geometry: { type: "LineString", coordinates: validRoute },
								},
							]
						: [],
			});
		}
		if (ptsSrc) {
			const features: any[] = [];
			if (validRoute.length >= 1) {
				features.push({
					type: "Feature",
					properties: { color: "#10b981" },
					geometry: { type: "Point", coordinates: validRoute[0] },
				});
			}
			if (validRoute.length >= 2) {
				features.push({
					type: "Feature",
					properties: { color: "#0284c7" },
					geometry: { type: "Point", coordinates: validRoute[validRoute.length - 1] },
				});
			}
			ptsSrc.setData({ type: "FeatureCollection", features });
		}
		if (validRoute.length >= 2) {
			const bounds = new maplibregl.LngLatBounds();
			validRoute.forEach((c) => bounds.extend([Number(c[0]), Number(c[1])]));
			m.fitBounds(bounds, { padding: 36, maxZoom: 16.5, duration: 300 });
		}
	}, [validRoute, isRouteMode, isMapReady]);

	const handleRecenter = () => {
		const m = mapRef.current;
		if (!m) return;
		if (isRouteMode && validRoute.length >= 2) {
			const bounds = new maplibregl.LngLatBounds();
			validRoute.forEach((c) => bounds.extend([Number(c[0]), Number(c[1])]));
			m.fitBounds(bounds, { padding: 36, maxZoom: 16.5, duration: 300 });
		} else if (hasPoint) {
			m.flyTo({ center: [Number(lng), Number(lat)], zoom: 16, duration: 300 });
		}
	};

	return (
		<div className={`flex flex-col gap-2 ${className}`}>
			<div className="flex items-center justify-between gap-2">
				<span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
					<MapPin className="w-3.5 h-3.5 text-sky-600" />
					{title}
				</span>
				{hasAnyLocation && (
					<span className="text-[10px] font-mono font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
						Zoom: {zoomLevel.toFixed(1)}
					</span>
				)}
			</div>

			{!hasAnyLocation ? (
				<div className="h-[220px] rounded-2xl border-2 border-dashed border-slate-200 bg-white flex flex-col items-center justify-center p-4 text-center gap-2.5">
					<div className="w-10 h-10 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center">
						<MapPin className="w-5 h-5" />
					</div>
					<div>
						<div className="text-xs font-bold text-slate-700">Chưa có tọa độ ghim</div>
						<p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
							Chọn điểm trên bản đồ lớn hoặc nhập Kinh độ / Vĩ độ để xem trước tại đây.
						</p>
					</div>
					{onPickOnBigMap && (
						<button
							type="button"
							onClick={onPickOnBigMap}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer">
							<MapPin className="w-3.5 h-3.5" />
							<span>{pickButtonLabel}</span>
						</button>
					)}
				</div>
			) : (
				<div className="relative h-[230px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-inner">
					<div ref={mapContainerRef} className="w-full h-full" />

					{/* Nút điều khiển Zoom & Vệ tinh */}
					<div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 z-10">
						<div className="flex flex-col bg-white/95 border border-slate-200 rounded-xl shadow-md overflow-hidden">
							<button
								type="button"
								onClick={() => mapRef.current?.zoomIn({ duration: 200 })}
								title="Phóng to"
								className="p-1.5 text-slate-700 hover:bg-sky-50 hover:text-sky-600 transition-colors cursor-pointer border-b border-slate-100">
								<Plus className="w-3.5 h-3.5" />
							</button>
							<button
								type="button"
								onClick={() => mapRef.current?.zoomOut({ duration: 200 })}
								title="Thu nhỏ"
								className="p-1.5 text-slate-700 hover:bg-sky-50 hover:text-sky-600 transition-colors cursor-pointer">
								<Minus className="w-3.5 h-3.5" />
							</button>
						</div>

						<button
							type="button"
							onClick={handleRecenter}
							title="Về đúng vị trí ghim"
							className="p-1.5 bg-white/95 border border-slate-200 rounded-xl shadow-md text-slate-700 hover:bg-sky-50 hover:text-sky-600 transition-colors cursor-pointer">
							<LocateFixed className="w-3.5 h-3.5" />
						</button>

						{satelliteTileUrl && (
							<button
								type="button"
								onClick={() =>
									setStyleMode((m) => (m === "standard" ? "satellite" : "standard"))
								}
								title={
									styleMode === "satellite"
										? "Chuyển sang bản đồ chuẩn"
										: "Chuyển sang bản đồ vệ tinh"
								}
								className={`p-1.5 border rounded-xl shadow-md transition-colors cursor-pointer ${
									styleMode === "satellite"
										? "bg-emerald-600 border-emerald-600 text-white"
										: "bg-white/95 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-600"
								}`}>
								{styleMode === "satellite" ? (
									<Layers className="w-3.5 h-3.5" />
								) : (
									<Satellite className="w-3.5 h-3.5" />
								)}
							</button>
						)}
					</div>

					{/* Gợi ý thao tác trực quan */}
					{!isRouteMode && onCoordsChange && (
						<div className="absolute bottom-2 left-2 right-2 pointer-events-none flex justify-center">
							<span className="px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-[10px] font-semibold text-slate-600">
								Kéo ghim hoặc nhấp bản đồ để tinh chỉnh tọa độ
							</span>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
