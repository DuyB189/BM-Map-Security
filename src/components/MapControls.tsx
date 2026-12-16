import { Plus, Minus, LocateFixed, Map as MapOverviewIcon, Scan, Satellite, Layers } from "lucide-react";

interface MapControlsProps {
	zoomIn: () => void;
	zoomOut: () => void;
	onFitWard?: () => void;
	onFitProvince?: () => void;
	showBoundary?: boolean;
	onToggleBoundary?: () => void;
	mapStyleMode?: "standard" | "satellite";
	onChangeMapStyle?: (mode: "standard" | "satellite") => void;
	hasSatelliteMap?: boolean;
}

export default function MapControls({
	zoomIn,
	zoomOut,
	onFitWard,
	onFitProvince,
	showBoundary = true,
	onToggleBoundary,
	mapStyleMode = "standard",
	onChangeMapStyle,
	hasSatelliteMap = false,
}: MapControlsProps) {
	return (
		<div className="absolute bottom-3 right-3 z-[950] flex items-center bg-white rounded-xl shadow-lg border border-slate-200/90 p-1 gap-0.5 select-none">
			{/* Cụm chuyển đổi nền Bản đồ / Vệ tinh */}
			{onChangeMapStyle && (
				<>
					<button
						type="button"
						onClick={() => onChangeMapStyle("standard")}
						title="Xem bản đồ nền đường phố chuẩn"
						className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
							mapStyleMode === "standard"
								? "bg-sky-600 text-white shadow-sm"
								: "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
						}`}>
						<Layers className="w-3.5 h-3.5 shrink-0" />
						<span>Bản đồ</span>
					</button>
					<button
						type="button"
						onClick={() => onChangeMapStyle("satellite")}
						title={
							hasSatelliteMap
								? "Xem bản đồ ảnh vệ tinh kết hợp tên đường (Hybrid)"
								: "Xem bản đồ vệ tinh (Cần nạp tệp .mbtiles vệ tinh nếu chưa có)"
						}
						className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
							mapStyleMode === "satellite"
								? "bg-emerald-600 text-white shadow-sm"
								: "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
						}`}>
						<Satellite className="w-3.5 h-3.5 shrink-0" />
						<span>Vệ tinh</span>
					</button>
					<div className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" />
				</>
			)}

			{/* Cụm điều hướng vùng địa lý */}
			{(onFitWard || onFitProvince || onToggleBoundary) && (
				<>
					{onFitWard && (
						<button
							type="button"
							onClick={onFitWard}
							title="Đưa bản đồ quay về trung tâm Phường Bình Minh"
							className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 whitespace-nowrap transition-colors cursor-pointer">
							<LocateFixed className="w-3.5 h-3.5 text-rose-600 shrink-0" />
							<span>Bình Minh</span>
						</button>
					)}

					{onFitProvince && (
						<button
							type="button"
							onClick={onFitProvince}
							title="Thu nhỏ để xem toàn cảnh địa bàn Tỉnh Tây Ninh"
							className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-700 whitespace-nowrap transition-colors cursor-pointer">
							<MapOverviewIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" />
							<span className="hidden sm:inline">Tây Ninh</span>
						</button>
					)}

					{onToggleBoundary && (
						<button
							type="button"
							onClick={onToggleBoundary}
							title={
								showBoundary
									? "Đang hiển thị đường ranh giới Phường Bình Minh (Bấm để ẩn)"
									: "Đang ẩn đường ranh giới Phường Bình Minh (Bấm để bật)"
							}
							className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
								showBoundary
									? "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
									: "bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-700"
							}`}>
							<Scan className="w-3.5 h-3.5 shrink-0" />
							<span className="hidden md:inline">Ranh giới</span>
						</button>
					)}
					<div className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" />
				</>
			)}

			{/* Cụm Thu nhỏ / Phóng to */}
			<button
				type="button"
				onClick={zoomOut}
				title="Thu nhỏ bản đồ"
				className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer">
				<Minus className="w-3.5 h-3.5" />
			</button>
			<button
				type="button"
				onClick={zoomIn}
				title="Phóng to bản đồ"
				className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer">
				<Plus className="w-3.5 h-3.5" />
			</button>
		</div>
	);
}
