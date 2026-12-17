import React, { useState, useMemo, useEffect } from "react";
import { motion } from "motion/react";
import * as XLSX from "xlsx";
import {
	X,
	Calendar,
	MapPin,
	BarChart3,
	PieChart,
	TrendingUp,
	AlertTriangle,
	User,
	Flame,
	Store,
	Cctv,
	Building2,
	Route,
	TrendingDown,
	ArrowUpRight,
	ArrowDownRight,
	Search,
	ChevronRight,
	Clock,
	RotateCcw,
	FileSpreadsheet,
	Printer,
	CornerDownRight,
} from "lucide-react";
import { GISData } from "../types";
import { parseFlexibleLocalDate, formatVnDateTime, getLocalDateStr } from "../utils/dateUtils";
import { formatDate } from "../utils/date";
import VietnameseDatePicker from "./VietnameseDatePicker";
import { authService } from "../utils/authService";
import {
	parsePersonCategoryPath,
	buildPersonCategoryStats,
	matchesPersonCategoryFilter,
	PersonCategoryGroupStat,
} from "../utils/personCategories";

interface StatsDashboardModalProps {
	show: boolean;
	onClose: () => void;
	data: GISData;
	onSelectCategory?: (category: string) => void;
	onSelectItem?: (item: any) => void;
}

interface HoveredBar {
	entity: string;
	type: "current" | "previous";
	value: number;
	x: number;
	y: number;
}

interface HoveredTrendPoint {
	monthName: string;
	value: number;
	x: number;
	y: number;
}

export default function StatsDashboardModal({
	show,
	onClose,
	data,
	onSelectItem,
}: StatsDashboardModalProps) {
	const [systemNow, setSystemNow] = useState<Date>(() => new Date());
	const [periodType, setPeriodType] = useState<"month" | "quarter" | "year" | "range">("month");
	const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
	const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
	const [selectedQuarter, setSelectedQuarter] = useState<number>(
		() => Math.floor(new Date().getMonth() / 3) + 1,
	);
	const [customFromDate, setCustomFromDate] = useState<string>(() => {
		const now = new Date();
		return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
	});
	const [customToDate, setCustomToDate] = useState<string>(() => getLocalDateStr(new Date()));
	const [trendEntity, setTrendEntity] = useState<"vuviec" | "doituong" | "diemnong" | "cskd">(
		"vuviec",
	);

	// Đồng bộ thời gian hệ thống thực tế mỗi khi mở bảng Báo cáo thống kê
	useEffect(() => {
		if (!show) return;
		const now = new Date();
		setSystemNow(now);
		setSelectedYear(now.getFullYear());
		setSelectedMonth(now.getMonth() + 1);
		setSelectedQuarter(Math.floor(now.getMonth() / 3) + 1);
		setCustomFromDate((prev) =>
			prev || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
		);
		setCustomToDate((prev) => prev || getLocalDateStr(now));

		const timer = window.setInterval(() => {
			setSystemNow(new Date());
		}, 30000);
		return () => window.clearInterval(timer);
	}, [show]);

	const resetToCurrentPeriod = () => {
		const now = new Date();
		setSystemNow(now);
		if (periodType === "range") {
			setPeriodType("month");
		}
		setSelectedYear(now.getFullYear());
		setSelectedMonth(now.getMonth() + 1);
		setSelectedQuarter(Math.floor(now.getMonth() / 3) + 1);
		setCustomFromDate(
			`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
		);
		setCustomToDate(getLocalDateStr(now));
	};

	const isViewingCurrentPeriod = useMemo(() => {
		if (periodType === "range") return false;
		const curY = systemNow.getFullYear();
		const curM = systemNow.getMonth() + 1;
		const curQ = Math.floor(systemNow.getMonth() / 3) + 1;
		if (periodType === "month") return selectedYear === curY && selectedMonth === curM;
		if (periodType === "quarter") return selectedYear === curY && selectedQuarter === curQ;
		return selectedYear === curY;
	}, [periodType, selectedYear, selectedMonth, selectedQuarter, systemNow]);

	const [hoveredBar, setHoveredBar] = useState<HoveredBar | null>(null);
	const [hoveredTrendPoint, setHoveredTrendPoint] = useState<HoveredTrendPoint | null>(null);

	// States for sub-modal list of counted items
	const [activeListModal, setActiveListModal] = useState<{
		title: string;
		category: string;
		items: any[];
	} | null>(null);
	const [listSearch, setListSearch] = useState("");

	const getItemDate = (item: any): Date | null => {
		return parseFlexibleLocalDate(item?.thoigian || item?.ngay_tao, item?.id);
	};

	const handleOpenListModal = (
		title: string,
		category: string,
		rawItems: any[],
		filterByPeriod: boolean = true,
		customYear?: number,
		customVal?: number,
		customPeriodType?: "month" | "quarter" | "year" | "range",
		usePrevRange: boolean = false,
	) => {
		let items = rawItems;
		if (filterByPeriod) {
			const pType = customPeriodType || periodType;
			const year = customYear !== undefined ? customYear : selectedYear;
			const val =
				customVal !== undefined
					? customVal
					: pType === "month"
						? selectedMonth
						: pType === "quarter"
							? selectedQuarter
							: selectedYear;
			const rangeBounds =
				pType === "range"
					? usePrevRange
						? prevPeriodInfo.prevRangeBounds
						: customRangeBounds
					: undefined;
			items = rawItems.filter((item) => {
				const itemDate = getItemDate(item);
				return isItemInPeriod(itemDate, pType, year, val, rangeBounds);
			});
		}
		setListSearch("");
		setActiveListModal({ title, category, items });
	};

	const handleOpenDonutList = (label: string) => {
		const periodValue = periodType === "month" ? selectedMonth : selectedQuarter;
		const items = data.vuviec.filter((item) => {
			if (item.loai !== label) return false;
			const itemDate = getItemDate(item);
			return isItemInPeriod(itemDate, periodType, selectedYear, periodValue, customRangeBounds);
		});
		setListSearch("");
		setActiveListModal({
			title: `Danh sách Vụ việc: ${label} (${getCurrentPeriodLabel()})`,
			category: "vuviec-list",
			items,
		});
	};

	const getItemIcon = (category: string) => {
		switch (category) {
			case "vuviec-list":
				return <AlertTriangle className="w-4 h-4 text-red-600" />;
			case "doituong-list":
				return <User className="w-4 h-4 text-cyan-600" />;
			case "diemnong-list":
				return <Flame className="w-4 h-4 text-red-650" />;
			case "cskd-list":
				return <Store className="w-4 h-4 text-pink-650" />;
			case "camera-list":
				return <Cctv className="w-4 h-4 text-orange-600" />;
			case "coquan-list":
				return <Building2 className="w-4 h-4 text-slate-600" />;
			case "tuyenduong-list":
				return <Route className="w-4 h-4 text-emerald-600" />;
			default:
				return <MapPin className="w-4 h-4 text-sky-650" />;
		}
	};

	const getItemIconBg = (category: string) => {
		switch (category) {
			case "vuviec-list":
				return "bg-red-50";
			case "doituong-list":
				return "bg-cyan-50";
			case "diemnong-list":
				return "bg-red-50";
			case "cskd-list":
				return "bg-pink-50";
			case "camera-list":
				return "bg-orange-50";
			case "coquan-list":
				return "bg-slate-50";
			case "tuyenduong-list":
				return "bg-emerald-50";
			default:
				return "bg-sky-50";
		}
	};

	const getItemName = (item: any, category: string) => {
		if (category === "vuviec-list") return item.loai || "Vụ việc không tên";
		if (category === "doituong-list") return item.hoten || "Đối tượng không tên";
		if (category === "xa-list") return item.ten_xa || "Xã không tên";
		return item.ten || item.label || "Không tên";
	};

	const renderItemMeta = (item: any, category: string) => {
		const metaItems = [];
		if (category === "vuviec-list") {
			if (item.trangthai) {
				let bg = "bg-sky-50 text-sky-700 border-sky-100";
				if (item.trangthai === "Đang xử lý")
					bg = "bg-amber-50 text-amber-700 border-amber-100";
				else if (item.trangthai === "Đã giải quyết")
					bg = "bg-emerald-50 text-emerald-700 border-emerald-100";
				else if (item.trangthai === "Báo động giả")
					bg = "bg-rose-50 text-rose-700 border-rose-100";
				metaItems.push(
					<span
						key="status"
						className={`px-1.5 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${bg}`}>
						{item.trangthai}
					</span>,
				);
			}
			if (item.thoigian) {
				const parsedTime = parseFlexibleLocalDate(item.thoigian, item.id);
				metaItems.push(
					<span
						key="time"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						{parsedTime ? formatVnDateTime(parsedTime) : item.thoigian}
					</span>,
				);
			}
			if (item.groupId) {
				metaItems.push(
					<span
						key="group"
						className="text-[9px] font-bold text-cyan-600 bg-cyan-50 border border-cyan-100 px-1.5 py-0.5 rounded">
						Nhóm: {item.groupId}
					</span>,
				);
			}
		} else if (category === "doituong-list") {
			if (item.loai) {
				const parsed = parsePersonCategoryPath(item.loai);
				metaItems.push(
					<span
						key="loai-root"
						className="text-[9px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
						{parsed.root}
					</span>,
				);
				if (parsed.subPath) {
					metaItems.push(
						<span
							key="loai-sub"
							className="text-[9px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
							↳ {parsed.subPath}
						</span>,
					);
				}
			}
			if (item.cccd) {
				metaItems.push(
					<span
						key="cccd"
						className="text-[9px] font-mono text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						CCCD: {item.cccd}
					</span>,
				);
			}
			if (item.sdt) {
				metaItems.push(
					<span
						key="sdt"
						className="text-[9px] font-mono text-emerald-650 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
						SĐT: {item.sdt}
					</span>,
				);
			}
		} else if (category === "diemnong-list") {
			if (item.mucdo) {
				let bg = "bg-yellow-50 text-yellow-700 border-yellow-100";
				if (item.mucdo === "Cao") bg = "bg-orange-50 text-orange-700 border-orange-100";
				else if (item.mucdo === "Rất cao") bg = "bg-red-50 text-red-700 border-red-100";
				metaItems.push(
					<span
						key="mucdo"
						className={`px-1.5 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${bg}`}>
						Mức độ: {item.mucdo}
					</span>,
				);
			}
			if (item.radius !== undefined && item.radius !== null) {
				metaItems.push(
					<span
						key="radius"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						Bán kính: {item.radius}m
					</span>,
				);
			}
			if (item.xaphuong) {
				metaItems.push(
					<span
						key="ward"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						{item.xaphuong}
					</span>,
				);
			}
		} else if (category === "cskd-list") {
			if (item.loai) {
				metaItems.push(
					<span
						key="loai"
						className="text-[9px] font-bold text-pink-650 bg-pink-50 border border-pink-100 px-1.5 py-0.5 rounded">
						{item.loai}
					</span>,
				);
			}
			if (item.chu_co_so) {
				metaItems.push(
					<span
						key="owner"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						Chủ: {item.chu_co_so}
					</span>,
				);
			}
			if (item.trangthai) {
				metaItems.push(
					<span
						key="status"
						className="text-[9px] text-emerald-650 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded font-bold">
						{item.trangthai}
					</span>,
				);
			}
		} else if (category === "camera-list") {
			if (item.chu_camera) {
				metaItems.push(
					<span
						key="owner"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						Chủ: {item.chu_camera}
					</span>,
				);
			}
			if (item.trangthai) {
				metaItems.push(
					<span
						key="status"
						className="text-[9px] font-bold text-emerald-650 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
						{item.trangthai}
					</span>,
				);
			}
		} else if (category === "tuyenduong-list") {
			if (item.loai) {
				metaItems.push(
					<span
						key="loai"
						className="text-[9px] font-bold text-emerald-650 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
						{item.loai}
					</span>,
				);
			}
			if (item.mucdo) {
				let bg = "bg-sky-50 text-sky-700 border-sky-100";
				if (item.mucdo === "Cao") bg = "bg-orange-50 text-orange-700 border-orange-100";
				else if (item.mucdo === "Rất cao") bg = "bg-red-50 text-red-700 border-red-100";
				metaItems.push(
					<span
						key="mucdo"
						className={`px-1.5 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${bg}`}>
						Cảnh báo: {item.mucdo}
					</span>,
				);
			}
		} else if (category === "coquan-list") {
			if (item.loai) {
				metaItems.push(
					<span
						key="loai"
						className="text-[9px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						{item.loai}
					</span>,
				);
			}
			if (item.xaphuong) {
				metaItems.push(
					<span
						key="ward"
						className="text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
						{item.xaphuong}
					</span>,
				);
			}
		}

		return <div className="flex flex-wrap items-center gap-1.5 mt-1">{metaItems}</div>;
	};

	// Tự động sinh danh sách năm theo đồng hồ hệ thống (+2 năm liền kề) và dữ liệu thực tế
	const yearsList = useMemo(() => {
		const currentYear = systemNow.getFullYear();
		let earliestDataYear = currentYear;
		let latestDataYear = currentYear;

		const allGroups = [data.vuviec, data.doituong, data.diemnong, data.cskd];
		for (const list of allGroups) {
			for (const item of list) {
				const dt = getItemDate(item);
				if (!dt) continue;
				const y = dt.getFullYear();
				if (y >= 1990 && y <= 2100) {
					if (y < earliestDataYear) earliestDataYear = y;
					if (y > latestDataYear) latestDataYear = y;
				}
			}
		}

		const minYear = Math.min(2020, earliestDataYear, selectedYear);
		const maxYear = Math.max(currentYear + 2, latestDataYear, selectedYear);
		const list: number[] = [];
		for (let y = minYear; y <= maxYear; y++) {
			list.push(y);
		}
		return list;
	}, [systemNow, selectedYear, data.vuviec, data.doituong, data.diemnong, data.cskd]);

	// Biên khoảng thời gian tùy chọn (Từ ngày - Đến ngày)
	const customRangeBounds = useMemo(() => {
		const fromParsed = customFromDate ? parseFlexibleLocalDate(customFromDate) : null;
		const toParsed = customToDate ? parseFlexibleLocalDate(customToDate) : null;

		let fromTime = fromParsed
			? new Date(
					fromParsed.getFullYear(),
					fromParsed.getMonth(),
					fromParsed.getDate(),
					0,
					0,
					0,
					0,
				).getTime()
			: null;
		let toTime = toParsed
			? new Date(
					toParsed.getFullYear(),
					toParsed.getMonth(),
					toParsed.getDate(),
					23,
					59,
					59,
					999,
				).getTime()
			: null;

		if (fromTime !== null && toTime !== null && fromTime > toTime) {
			fromTime = new Date(
				toParsed!.getFullYear(),
				toParsed!.getMonth(),
				toParsed!.getDate(),
				0,
				0,
				0,
				0,
			).getTime();
			toTime = new Date(
				fromParsed!.getFullYear(),
				fromParsed!.getMonth(),
				fromParsed!.getDate(),
				23,
				59,
				59,
				999,
			).getTime();
		}

		return {
			fromTime,
			toTime,
			fromDate: fromTime !== null ? new Date(fromTime) : null,
			toDate: toTime !== null ? new Date(toTime) : null,
		};
	}, [customFromDate, customToDate]);

	// Helper: check if item is in specified period (Local Time)
	const isItemInPeriod = (
		itemDate: Date | null,
		type: "month" | "quarter" | "year" | "range",
		year: number,
		val: number,
		bounds?: { fromTime: number | null; toTime: number | null } | null,
	): boolean => {
		if (!itemDate) return false;
		if (type === "range") {
			const b = bounds ?? customRangeBounds;
			const t = itemDate.getTime();
			if (b.fromTime !== null && t < b.fromTime) return false;
			if (b.toTime !== null && t > b.toTime) return false;
			return true;
		}
		const itemYear = itemDate.getFullYear();
		if (type === "year") {
			return itemYear === year;
		}
		if (itemYear !== year) return false;
		if (type === "month") {
			return itemDate.getMonth() + 1 === val;
		} else {
			const q = Math.floor(itemDate.getMonth() / 3) + 1;
			return q === val;
		}
	};

	// Comparison baseline logic
	const prevPeriodInfo = useMemo(() => {
		if (periodType === "range") {
			if (customRangeBounds.fromTime !== null && customRangeBounds.toTime !== null) {
				const spanMs = customRangeBounds.toTime - customRangeBounds.fromTime + 1;
				const prevToTime = customRangeBounds.fromTime - 1;
				const prevFromTime = customRangeBounds.fromTime - spanMs;
				return {
					prevYear: selectedYear,
					prevVal: 0,
					hasComparison: true,
					prevRangeBounds: {
						fromTime: prevFromTime,
						toTime: prevToTime,
						fromDate: new Date(prevFromTime),
						toDate: new Date(prevToTime),
					},
				};
			}
			return {
				prevYear: selectedYear,
				prevVal: 0,
				hasComparison: false,
				prevRangeBounds: null as {
					fromTime: number;
					toTime: number;
					fromDate: Date;
					toDate: Date;
				} | null,
			};
		}

		let prevYear = selectedYear;
		let prevVal = periodType === "month" ? selectedMonth : selectedQuarter;

		if (periodType === "month") {
			prevVal = selectedMonth - 1;
			if (prevVal === 0) {
				prevVal = 12;
				prevYear = selectedYear - 1;
			}
		} else if (periodType === "quarter") {
			prevVal = selectedQuarter - 1;
			if (prevVal === 0) {
				prevVal = 4;
				prevYear = selectedYear - 1;
			}
		} else {
			prevYear = selectedYear - 1;
		}

		const hasComparison = prevYear >= (yearsList[0] ?? 2020);
		return {
			prevYear,
			prevVal,
			hasComparison,
			prevRangeBounds: null as {
				fromTime: number;
				toTime: number;
				fromDate: Date;
				toDate: Date;
			} | null,
		};
	}, [periodType, selectedYear, selectedMonth, selectedQuarter, customRangeBounds, yearsList]);

	// Process core metrics based purely on real database
	const stats = useMemo(() => {
		const wardVuViec = data.vuviec;
		const wardDoiTuong = data.doituong;
		const wardDiemNong = data.diemnong;
		const wardCskd = data.cskd;

		const getPeriodStats = (items: any[], year: number, val: number) => {
			let current = 0;
			let prevPeriod = 0;

			items.forEach((item) => {
				const itemDate = getItemDate(item);
				if (isItemInPeriod(itemDate, periodType, year, val, customRangeBounds)) {
					current++;
				} else if (
					prevPeriodInfo.hasComparison &&
					isItemInPeriod(
						itemDate,
						periodType,
						prevPeriodInfo.prevYear,
						prevPeriodInfo.prevVal,
						prevPeriodInfo.prevRangeBounds,
					)
				) {
					prevPeriod++;
				}
			});

			const diffPrev = current - prevPeriod;
			const pctPrev = prevPeriod > 0 ? (diffPrev / prevPeriod) * 100 : current > 0 ? 100 : 0;

			return { current, prevPeriod, diffPrev, pctPrev };
		};

		const periodValue = periodType === "month" ? selectedMonth : selectedQuarter;

		return {
			vuviec: getPeriodStats(wardVuViec, selectedYear, periodValue),
			doituong: getPeriodStats(wardDoiTuong, selectedYear, periodValue),
			diemnong: getPeriodStats(wardDiemNong, selectedYear, periodValue),
			cskd: getPeriodStats(wardCskd, selectedYear, periodValue),
			totals: {
				vuviec: data.vuviec.length,
				doituong: data.doituong.length,
				diemnong: data.diemnong.length,
				cskd: data.cskd.length,
				camera: data.camera.length,
				coquan: data.coquan.length,
				tuyenduong: data.tuyenduong.length,
			},
		};
	}, [data, periodType, selectedYear, selectedMonth, selectedQuarter, prevPeriodInfo, customRangeBounds]);

	// Distribution chart of Vụ việc categories filtered by period
	const vuviecDistribution = useMemo(() => {
		const periodValue = periodType === "month" ? selectedMonth : selectedQuarter;
		const wardVuViec = data.vuviec.filter((item) => {
			const itemDate = getItemDate(item);
			return isItemInPeriod(itemDate, periodType, selectedYear, periodValue, customRangeBounds);
		});

		const categoryCounts: Record<string, number> = {};
		wardVuViec.forEach((vv) => {
			const cat = vv.loai || "Khác";
			categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
		});

		const colors = [
			"#3b82f6",
			"#0891b2",
			"#f59e0b",
			"#10b981",
			"#ec4899",
			"#0d9488",
			"#ef4444",
			"#64748b",
		];
		return Object.entries(categoryCounts)
			.map(([label, value], idx) => ({
				label,
				value,
				color: colors[idx % colors.length],
			}))
			.sort((a, b) => b.value - a.value)
			.slice(0, 5); // top 5
	}, [data.vuviec, periodType, selectedYear, selectedMonth, selectedQuarter, customRangeBounds]);

	const totalIncidentsInPeriod = useMemo(() => {
		return vuviecDistribution.reduce((sum, item) => sum + item.value, 0);
	}, [vuviecDistribution]);

	// Breakdown of Đối tượng by Nhóm đối tượng chính & nhánh con
	const personCategoryStats = useMemo(() => {
		const periodValue = periodType === "month" ? selectedMonth : selectedQuarter;
		const periodItems = data.doituong.filter((item) => {
			const itemDate = getItemDate(item);
			return isItemInPeriod(itemDate, periodType, selectedYear, periodValue, customRangeBounds);
		});
		const allGroups = buildPersonCategoryStats(data.doituong);
		const periodGroups = buildPersonCategoryStats(periodItems);
		return {
			periodItems,
			allGroups,
			periodGroups,
		};
	}, [data.doituong, periodType, selectedYear, selectedMonth, selectedQuarter, customRangeBounds]);

	const handleOpenPersonCategoryList = (
		root: string,
		exactFullPath?: string,
		directOnly?: boolean,
	) => {
		const sourceList = personCategoryStats.periodItems;
		const items = sourceList.filter((item) => {
			const parsed = parsePersonCategoryPath(item.loai);
			if (directOnly) {
				return parsed.root === root && !parsed.subPath;
			}
			if (exactFullPath) {
				return matchesPersonCategoryFilter(item.loai, exactFullPath);
			}
			return parsed.root === root;
		});
		const targetLabel = directOnly
			? `${root} (Nhóm chính)`
			: exactFullPath || root;
		setListSearch("");
		setActiveListModal({
			title: `Đối tượng: ${targetLabel} (${getCurrentPeriodLabel()})`,
			category: "doituong-list",
			items,
		});
	};

	// Distribution donut segments
	const donutSegments = useMemo(() => {
		const total = totalIncidentsInPeriod;
		if (total === 0) return [];

		// Single segment 100% case
		if (vuviecDistribution.length === 1) {
			return [
				{
					...vuviecDistribution[0],
					percentage: 1.0,
					isFullCircle: true,
					pathData: "",
				},
			];
		}

		let accumulatedAngle = 0;
		return vuviecDistribution.map((item) => {
			const percentage = item.value / total;
			const angle = percentage * 360;

			const r = 38;
			const cx = 50;
			const cy = 50;

			const startAngle = accumulatedAngle;
			const endAngle = accumulatedAngle + angle;
			accumulatedAngle = endAngle;

			const x1 = cx + r * Math.cos(((startAngle - 90) * Math.PI) / 180);
			const y1 = cy + r * Math.sin(((startAngle - 90) * Math.PI) / 180);
			const x2 = cx + r * Math.cos(((endAngle - 90) * Math.PI) / 180);
			const y2 = cy + r * Math.sin(((endAngle - 90) * Math.PI) / 180);

			const largeArcFlag = angle > 180 ? 1 : 0;
			const pathData = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArcFlag} 1 ${x2} ${y2}`;

			return {
				...item,
				percentage,
				isFullCircle: false,
				pathData,
			};
		});
	}, [vuviecDistribution, totalIncidentsInPeriod]);

	// 6-Month Trend Data
	const trendData = useMemo(() => {
		const rawList = data[trendEntity];

		// Generate last 6 months list relative to selectedMonth & selectedYear
		const months: { year: number; month: number; label: string }[] = [];
		let y = selectedYear;
		let m = 12;
		if (periodType === "month") {
			m = selectedMonth;
		} else if (periodType === "quarter") {
			m = selectedQuarter * 3;
		} else if (periodType === "range") {
			const anchor = customRangeBounds.toDate ?? systemNow;
			y = anchor.getFullYear();
			m = anchor.getMonth() + 1;
		} else {
			const currentYear = systemNow.getFullYear();
			if (selectedYear === currentYear) {
				m = systemNow.getMonth() + 1; // current month
			} else {
				m = 12;
			}
		}

		for (let i = 5; i >= 0; i--) {
			let curM = m - i;
			let curY = y;
			if (curM <= 0) {
				curM += 12;
				curY -= 1;
			}
			months.push({
				year: curY,
				month: curM,
				label: `Th ${curM}/${String(curY).slice(2)}`,
			});
		}

		return months.map((mInfo) => {
			const count = rawList.filter((item: any) => {
				const itemDate = getItemDate(item);
				if (!itemDate) return false;
				return (
					itemDate.getFullYear() === mInfo.year && itemDate.getMonth() + 1 === mInfo.month
				);
			}).length;
			return {
				label: mInfo.label,
				value: count,
				year: mInfo.year,
				month: mInfo.month,
			};
		});
	}, [data, selectedYear, selectedMonth, selectedQuarter, periodType, trendEntity, systemNow, customRangeBounds]);

	// Generate trend line path for SVG (Flat straight segmented line)
	const trendLineProps = useMemo(() => {
		if (trendData.length === 0)
			return { path: "", points: [], topPadding: 12, bottomPadding: 22 };
		const maxVal = Math.max(...trendData.map((d) => d.value), 2);
		const width = 800;
		const height = 110;
		const topPadding = 12;
		const bottomPadding = 22;
		const padding = 40; // horizontal padding

		const xStep = (width - padding * 2) / (trendData.length - 1);

		const points = trendData.map((d, idx) => {
			const x = padding + idx * xStep;
			const y =
				height - bottomPadding - (d.value / maxVal) * (height - topPadding - bottomPadding);
			return { x, y, value: d.value, label: d.label, year: d.year, month: d.month };
		});

		let linePath = `M ${points[0].x} ${points[0].y}`;
		for (let i = 1; i < points.length; i++) {
			linePath += ` L ${points[i].x} ${points[i].y}`;
		}

		return { path: linePath, points, maxVal, topPadding, bottomPadding };
	}, [trendData]);

	// Thống kê tình trạng xử lý vụ việc trong kỳ đang chọn (khai báo trước lệnh return sớm để đảm bảo thứ tự React Hooks)
	const incidentStatusStats = useMemo(() => {
		const periodValue = periodType === "month" ? selectedMonth : selectedQuarter;
		const inPeriod = data.vuviec.filter((item) => {
			const itemDate = getItemDate(item);
			return isItemInPeriod(itemDate, periodType, selectedYear, periodValue);
		});
		const moi = inPeriod.filter((v) => !v.trangthai || v.trangthai === "Mới").length;
		const dangXuLy = inPeriod.filter((v) => v.trangthai === "Đang xử lý").length;
		const daGiaiQuyet = inPeriod.filter((v) => v.trangthai === "Đã giải quyết").length;
		const khac = Math.max(0, inPeriod.length - moi - dangXuLy - daGiaiQuyet);
		return { total: inPeriod.length, moi, dangXuLy, daGiaiQuyet, khac, items: inPeriod };
	}, [data.vuviec, periodType, selectedYear, selectedMonth, selectedQuarter, customRangeBounds]);

	if (!show) return null;

	// Comparison Bar Chart values (flat colors)
	const compChartData = [
		{
			label: "Vụ việc",
			cur: stats.vuviec.current,
			prev: stats.vuviec.prevPeriod,
			color: "#3b82f6",
		},
		{
			label: "Đối tượng",
			cur: stats.doituong.current,
			prev: stats.doituong.prevPeriod,
			color: "#0891b2",
		},
		{
			label: "Điểm nóng",
			cur: stats.diemnong.current,
			prev: stats.diemnong.prevPeriod,
			color: "#f59e0b",
		},
		{
			label: "Cơ sở KD",
			cur: stats.cskd.current,
			prev: stats.cskd.prevPeriod,
			color: "#10b981",
		},
	];

	const maxCompValue = Math.max(...compChartData.flatMap((d) => [d.cur, d.prev]), 5);

	const getPrevPeriodLabel = () => {
		if (periodType === "range") {
			if (prevPeriodInfo.prevRangeBounds) {
				const fromStr = formatDate(getLocalDateStr(prevPeriodInfo.prevRangeBounds.fromDate));
				const toStr = formatDate(getLocalDateStr(prevPeriodInfo.prevRangeBounds.toDate));
				return `${fromStr} - ${toStr}`;
			}
			return "Kỳ trước";
		}
		if (periodType === "month") {
			const pMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
			const pYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
			return `Tháng ${pMonth}/${pYear}`;
		} else if (periodType === "quarter") {
			const pQuarter = selectedQuarter === 1 ? 4 : selectedQuarter - 1;
			const pYear = selectedQuarter === 1 ? selectedYear - 1 : selectedYear;
			return `Quý ${pQuarter}/${pYear}`;
		} else {
			return `Năm ${selectedYear - 1}`;
		}
	};

	const getCurrentPeriodLabel = () => {
		if (periodType === "range") {
			const fromStr = customRangeBounds.fromDate
				? formatDate(getLocalDateStr(customRangeBounds.fromDate))
				: "";
			const toStr = customRangeBounds.toDate
				? formatDate(getLocalDateStr(customRangeBounds.toDate))
				: "";
			if (fromStr && toStr) return `Từ ${fromStr} đến ${toStr}`;
			if (fromStr) return `Từ ngày ${fromStr}`;
			if (toStr) return `Đến ngày ${toStr}`;
			return "Toàn thời gian";
		}
		if (periodType === "month") return `Tháng ${selectedMonth}/${selectedYear}`;
		if (periodType === "quarter") return `Quý ${selectedQuarter}/${selectedYear}`;
		return `Năm ${selectedYear}`;
	};

	// Xuất báo cáo tổng hợp ra file Excel nhiều sheet (1.2.f)
	const handleExportSummaryExcel = () => {
		const wb = XLSX.utils.book_new();
		const periodLabel = getCurrentPeriodLabel();
		const prevLabel = getPrevPeriodLabel();

		const overviewRows = [
			{
				"Chỉ tiêu thống kê": "Vụ việc ANTT phát sinh trong kỳ",
				"Kỳ này": stats.vuviec.current,
				"Kỳ trước": stats.vuviec.prevPeriod,
				"Chênh lệch": stats.vuviec.diffPrev,
				"Tổng toàn thời gian": stats.totals.vuviec,
			},
			{
				"Chỉ tiêu thống kê": "  - Vụ việc mới tiếp nhận",
				"Kỳ này": incidentStatusStats.moi,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": "",
			},
			{
				"Chỉ tiêu thống kê": "  - Vụ việc đang xử lý",
				"Kỳ này": incidentStatusStats.dangXuLy,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": "",
			},
			{
				"Chỉ tiêu thống kê": "  - Vụ việc đã giải quyết",
				"Kỳ này": incidentStatusStats.daGiaiQuyet,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": "",
			},
			{
				"Chỉ tiêu thống kê": "Đối tượng quản lý mới trong kỳ",
				"Kỳ này": stats.doituong.current,
				"Kỳ trước": stats.doituong.prevPeriod,
				"Chênh lệch": stats.doituong.diffPrev,
				"Tổng toàn thời gian": stats.totals.doituong,
			},
			{
				"Chỉ tiêu thống kê": "Điểm nóng ANTT ghi nhận trong kỳ",
				"Kỳ này": stats.diemnong.current,
				"Kỳ trước": stats.diemnong.prevPeriod,
				"Chênh lệch": stats.diemnong.diffPrev,
				"Tổng toàn thời gian": stats.totals.diemnong,
			},
			{
				"Chỉ tiêu thống kê": "Cơ sở kinh doanh quản lý",
				"Kỳ này": stats.cskd.current,
				"Kỳ trước": stats.cskd.prevPeriod,
				"Chênh lệch": stats.cskd.diffPrev,
				"Tổng toàn thời gian": stats.totals.cskd,
			},
			{
				"Chỉ tiêu thống kê": "Camera an ninh trên địa bàn",
				"Kỳ này": stats.totals.camera,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": stats.totals.camera,
			},
			{
				"Chỉ tiêu thống kê": "Cơ quan nhà nước & Trụ sở",
				"Kỳ này": stats.totals.coquan,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": stats.totals.coquan,
			},
			{
				"Chỉ tiêu thống kê": "Tuyến đường & Chốt tuần tra",
				"Kỳ này": stats.totals.tuyenduong,
				"Kỳ trước": "",
				"Chênh lệch": "",
				"Tổng toàn thời gian": stats.totals.tuyenduong,
			},
		];
		const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
		wsOverview["!cols"] = [{ wch: 36 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 22 }];
		XLSX.utils.book_append_sheet(wb, wsOverview, "TongQuan");

		const distRows = vuviecDistribution.map((d, idx) => ({
			STT: idx + 1,
			"Loại vụ việc": d.label,
			"Số lượng": d.value,
			"Tỷ trọng (%)":
				totalIncidentsInPeriod > 0
					? Math.round((d.value / totalIncidentsInPeriod) * 100)
					: 0,
			"Kỳ báo cáo": periodLabel,
		}));
		XLSX.utils.book_append_sheet(
			wb,
			XLSX.utils.json_to_sheet(
				distRows.length ? distRows : [{ "Thông báo": "Không có vụ việc trong kỳ" }],
			),
			"CoCauVuViec",
		);

		const trendRows = trendData.map((t) => ({
			Tháng: t.label,
			"Số lượng ghi nhận": t.value,
			"Đối tượng thống kê": trendEntity,
		}));
		XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trendRows), "DienBien6Thang");

		const incidentRows = incidentStatusStats.items.map((v, idx) => ({
			STT: idx + 1,
			"Tên vụ việc": v.loai || "",
			"Trạng thái": v.trangthai || "Mới",
			"Thời gian": v.thoigian ? formatDate(v.thoigian) : "",
			"Địa chỉ": v.diachi || "",
			"Kết quả": v.ketqua || "",
			"Nhóm hồ sơ": v.groupId || "",
			"Mô tả": v.mota || "",
		}));
		XLSX.utils.book_append_sheet(
			wb,
			XLSX.utils.json_to_sheet(
				incidentRows.length ? incidentRows : [{ "Thông báo": "Không có vụ việc trong kỳ" }],
			),
			"VuViecTrongKy",
		);

		const periodGroupMap = new Map<string, PersonCategoryGroupStat>(
			personCategoryStats.periodGroups.map((g) => [g.root, g]),
		);
		const personCatRows: Array<Record<string, any>> = [];
		let personCatIdx = 1;
		for (const g of personCategoryStats.allGroups) {
			const pg = periodGroupMap.get(g.root);
			const pct =
				data.doituong.length > 0
					? Math.round((g.total / data.doituong.length) * 100)
					: 0;
			personCatRows.push({
				STT: personCatIdx++,
				"Nhóm đối tượng chính": g.root,
				"Nhánh con": "(Tổng nhóm)",
				"Số lượng (Trong kỳ)": pg?.total ?? 0,
				"Số lượng (Toàn thời gian)": g.total,
				"Tỷ trọng toàn thời gian (%)": pct,
			});
			const periodBranchMap = new Map(
				(pg?.branches ?? []).map((b) => [b.subPath, b.count]),
			);
			for (const b of g.branches) {
				const bPct =
					data.doituong.length > 0
						? Math.round((b.count / data.doituong.length) * 100)
						: 0;
				personCatRows.push({
					STT: "",
					"Nhóm đối tượng chính": g.root,
					"Nhánh con": b.subPath,
					"Số lượng (Trong kỳ)": periodBranchMap.get(b.subPath) ?? 0,
					"Số lượng (Toàn thời gian)": b.count,
					"Tỷ trọng toàn thời gian (%)": bPct,
				});
			}
			if (g.directCount > 0 && g.branches.length > 0) {
				personCatRows.push({
					STT: "",
					"Nhóm đối tượng chính": g.root,
					"Nhánh con": "Thuộc nhóm chính",
					"Số lượng (Trong kỳ)": pg?.directCount ?? 0,
					"Số lượng (Toàn thời gian)": g.directCount,
					"Tỷ trọng toàn thời gian (%)":
						data.doituong.length > 0
							? Math.round((g.directCount / data.doituong.length) * 100)
							: 0,
				});
			}
		}
		XLSX.utils.book_append_sheet(
			wb,
			XLSX.utils.json_to_sheet(
				personCatRows.length
					? personCatRows
					: [{ "Thông báo": "Chưa có dữ liệu đối tượng" }],
			),
			"CoCauDoiTuong",
		);

		const fileName = `BaoCao_ANTT_${periodLabel.replace(/[\s/]+/g, "_")}_${getLocalDateStr()}.xlsx`;
		XLSX.writeFile(wb, fileName);
		authService.logAction({
			eventType: "SYSTEM_ACTION",
			status: "info",
			message: `Xuất báo cáo thống kê tổng hợp Excel "${fileName}" (${periodLabel}, so sánh ${prevLabel})`,
		});
	};

	// In / Xuất PDF báo cáo hành chính chuẩn (1.2.f)
	const handlePrintPdfReport = () => {
		const periodLabel = getCurrentPeriodLabel();
		const prevLabel = getPrevPeriodLabel();
		const nowStr = formatVnDateTime(new Date());

		const distHtml =
			vuviecDistribution.length > 0
				? vuviecDistribution
						.map(
							(d, i) => `
          <tr>
            <td style="text-align:center">${i + 1}</td>
            <td>${d.label}</td>
            <td style="text-align:center;font-weight:bold">${d.value}</td>
            <td style="text-align:center">${totalIncidentsInPeriod > 0 ? Math.round((d.value / totalIncidentsInPeriod) * 100) : 0}%</td>
          </tr>
        `,
						)
						.join("")
				: `<tr><td colspan="4" style="text-align:center;color:#64748b">Không có vụ việc phát sinh trong kỳ</td></tr>`;

		const periodPersonMap = new Map<string, PersonCategoryGroupStat>(
			personCategoryStats.periodGroups.map((g) => [g.root, g]),
		);
		const personCatHtml =
			personCategoryStats.allGroups.length > 0
				? personCategoryStats.allGroups
						.map((g, i) => {
							const pg = periodPersonMap.get(g.root);
							const pct =
								data.doituong.length > 0
									? Math.round((g.total / data.doituong.length) * 100)
									: 0;
							const periodBranchMap = new Map(
								(pg?.branches ?? []).map((b) => [b.subPath, b.count]),
							);
							const branchRows = g.branches
								.map((b) => {
									const bPct =
										data.doituong.length > 0
											? Math.round((b.count / data.doituong.length) * 100)
											: 0;
									return `
          <tr>
            <td></td>
            <td style="padding-left:24px;color:#475569">↳ ${b.subPath}</td>
            <td style="text-align:center">${periodBranchMap.get(b.subPath) ?? 0}</td>
            <td style="text-align:center">${b.count}</td>
            <td style="text-align:center">${bPct}%</td>
          </tr>`;
								})
								.join("");
							return `
          <tr style="background:#f8fafc">
            <td style="text-align:center;font-weight:bold">${i + 1}</td>
            <td style="font-weight:bold">${g.root}</td>
            <td style="text-align:center;font-weight:bold">${pg?.total ?? 0}</td>
            <td style="text-align:center;font-weight:bold">${g.total}</td>
            <td style="text-align:center">${pct}%</td>
          </tr>${branchRows}`;
						})
						.join("")
				: `<tr><td colspan="5" style="text-align:center;color:#64748b">Chưa có dữ liệu đối tượng</td></tr>`;

		const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Báo cáo Thống kê ANTT - ${periodLabel}</title>
  <style>
    body { font-family: "Times New Roman", Arial, sans-serif; color: #0f172a; margin: 28px 36px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; margin-bottom: 18px; }
    .header-left, .header-right { text-align: center; width: 48%; }
    h1 { text-align: center; font-size: 18px; text-transform: uppercase; margin: 12px 0 4px; }
    .subtitle { text-align: center; font-size: 13px; color: #475569; margin-bottom: 20px; }
    h2 { font-size: 14px; text-transform: uppercase; margin: 18px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; }
    th { background: #f1f5f9; font-weight: bold; }
    .footer { display: flex; justify-content: flex-end; margin-top: 28px; }
    .sign { text-align: center; width: 240px; font-size: 13px; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <div style="font-weight:bold;font-size:13px">CÔNG AN PHƯỜNG BÌNH MINH</div>
      <div style="font-size:12px">HỆ THỐNG BẢN ĐỒ SỐ ANTT</div>
    </div>
    <div class="header-right">
      <div style="font-weight:bold;font-size:13px">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
      <div style="font-weight:bold;font-size:12px;text-decoration:underline">Độc lập - Tự do - Hạnh phúc</div>
    </div>
  </div>

  <h1>BÁO CÁO TỔNG HỢP TÌNH HÌNH AN NINH TRẬT TỰ</h1>
  <div class="subtitle">Kỳ báo cáo: <strong>${periodLabel}</strong> (So sánh với ${prevLabel}) • Thời điểm xuất: ${nowStr}</div>

  <h2>I. Tổng hợp số liệu địa bàn</h2>
  <table>
    <thead>
      <tr>
        <th style="width:45%">Chỉ tiêu quản lý</th>
        <th style="width:18%">Kỳ này (${periodLabel})</th>
        <th style="width:18%">Kỳ trước (${prevLabel})</th>
        <th style="width:19%">Tổng toàn thời gian</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Vụ việc ANTT xảy ra</td><td style="text-align:center;font-weight:bold">${stats.vuviec.current}</td><td style="text-align:center">${stats.vuviec.prevPeriod}</td><td style="text-align:center;font-weight:bold">${stats.totals.vuviec}</td></tr>
      <tr><td>Đối tượng quản lý</td><td style="text-align:center;font-weight:bold">${stats.doituong.current}</td><td style="text-align:center">${stats.doituong.prevPeriod}</td><td style="text-align:center;font-weight:bold">${stats.totals.doituong}</td></tr>
      <tr><td>Điểm nóng / Khu vực trọng điểm</td><td style="text-align:center;font-weight:bold">${stats.diemnong.current}</td><td style="text-align:center">${stats.diemnong.prevPeriod}</td><td style="text-align:center;font-weight:bold">${stats.totals.diemnong}</td></tr>
      <tr><td>Cơ sở kinh doanh có điều kiện</td><td style="text-align:center;font-weight:bold">${stats.cskd.current}</td><td style="text-align:center">${stats.cskd.prevPeriod}</td><td style="text-align:center;font-weight:bold">${stats.totals.cskd}</td></tr>
      <tr><td>Camera an ninh</td><td style="text-align:center">—</td><td style="text-align:center">—</td><td style="text-align:center;font-weight:bold">${stats.totals.camera}</td></tr>
      <tr><td>Tuyến đường phức tạp & Chốt tuần tra</td><td style="text-align:center">—</td><td style="text-align:center">—</td><td style="text-align:center;font-weight:bold">${stats.totals.tuyenduong}</td></tr>
    </tbody>
  </table>

  <h2>II. Tình trạng xử lý vụ việc trong kỳ (${incidentStatusStats.total} vụ)</h2>
  <table>
    <thead>
      <tr>
        <th>Mới tiếp nhận</th>
        <th>Đang xử lý</th>
        <th>Đã giải quyết</th>
        <th>Khác</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="text-align:center;font-weight:bold">${incidentStatusStats.moi}</td>
        <td style="text-align:center;font-weight:bold">${incidentStatusStats.dangXuLy}</td>
        <td style="text-align:center;font-weight:bold">${incidentStatusStats.daGiaiQuyet}</td>
        <td style="text-align:center;font-weight:bold">${incidentStatusStats.khac}</td>
      </tr>
    </tbody>
  </table>

  <h2>III. Cơ cấu loại vụ việc nổi bật (${periodLabel})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:10%">STT</th>
        <th>Loại hình vụ việc</th>
        <th style="width:20%">Số lượng</th>
        <th style="width:20%">Tỷ trọng</th>
      </tr>
    </thead>
    <tbody>${distHtml}</tbody>
  </table>

  <h2>IV. Cơ cấu Đối tượng theo Nhóm chính & Nhánh con</h2>
  <table>
    <thead>
      <tr>
        <th style="width:40px">STT</th>
        <th>Nhóm đối tượng chính / Nhánh con</th>
        <th style="width:90px">Trong kỳ</th>
        <th style="width:110px">Toàn thời gian</th>
        <th style="width:85px">Tỷ trọng</th>
      </tr>
    </thead>
    <tbody>
      ${personCatHtml}
    </tbody>
  </table>

  <div class="footer">
    <div class="sign">
      <div style="font-style:italic">Phường Bình Minh, ngày ...... tháng ...... năm ......</div>
      <div style="font-weight:bold;margin-top:6px">CHỈ HUY / LÃNH ĐẠO ĐƠN VỊ</div>
      <div style="font-size:11px;color:#64748b">(Ký, ghi rõ họ tên và đóng dấu)</div>
    </div>
  </div>
</body>
</html>`;

		const printWin = window.open("", "_blank", "width=960,height=760");
		if (printWin) {
			printWin.document.open();
			printWin.document.write(html);
			printWin.document.close();
			printWin.focus();
			setTimeout(() => {
				printWin.print();
			}, 300);
		}
		authService.logAction({
			eventType: "SYSTEM_ACTION",
			status: "info",
			message: `Mở bản in / xuất PDF báo cáo tổng hợp ANTT (${periodLabel})`,
		});
	};

	return (
		<div className="fixed inset-0 bg-slate-950/60 z-[2000] flex items-center justify-center p-2 sm:p-4">
			<motion.div
				initial={{ opacity: 0, scale: 0.98, y: 15 }}
				animate={{ opacity: 1, scale: 1, y: 0 }}
				exit={{ opacity: 0, scale: 0.98, y: 15 }}
				className="bg-white rounded-[24px] w-[96vw] max-w-[1680px] h-[94vh] max-h-[95vh] shadow-2xl overflow-hidden flex flex-col border border-slate-200">
				{/* Header */}
				<div className="px-6 py-4 bg-white border-b border-slate-100 flex items-center justify-between gap-4">
					<div className="flex items-center gap-3">
						<div className="p-2 bg-sky-50 text-sky-600 rounded-xl">
							<BarChart3 className="w-5 h-5" />
						</div>
						<div>
							<h2 className="text-[14px] font-bold text-slate-800 uppercase tracking-wide">
								BÁO CÁO THỐNG KÊ AN NINH TRẬT TỰ
							</h2>
							<p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
								Hệ thống thông tin quản lý an ninh trật tự • Phường Bình Minh
							</p>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleExportSummaryExcel}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[11px] font-bold transition-colors cursor-pointer"
							title="Xuất báo cáo tổng hợp nhiều sheet ra tệp Excel (.xlsx)">
							<FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
							<span className="hidden md:inline">Xuất Excel</span>
						</button>
						<button
							type="button"
							onClick={handlePrintPdfReport}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white border border-sky-200 text-[11px] font-bold transition-colors cursor-pointer"
							title="In báo cáo hành chính hoặc lưu dưới dạng tệp PDF">
							<Printer className="w-3.5 h-3.5 shrink-0" />
							<span className="hidden md:inline">In / Xuất PDF</span>
						</button>
						<div
							className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50/70 border border-sky-100 text-sky-700 text-[11px] font-bold"
							title="Đồng bộ theo đồng hồ máy trạm nội bộ">
							<Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
							<span>Hiện tại: {formatVnDateTime(systemNow)}</span>
						</div>
						<button
							onClick={onClose}
							className="p-1.5 hover:bg-slate-50 text-slate-400 hover:text-slate-700 rounded-lg transition-all cursor-pointer border border-slate-100">
							<X className="w-4 h-4" />
						</button>
					</div>
				</div>

				{/* Content Container */}
				<div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6 bg-slate-50/20">
					{/* Section: Filters */}
					<div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
						<div className="flex flex-wrap items-center gap-2">
							<div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg text-slate-600 font-semibold text-xs">
								<MapPin className="w-3.5 h-3.5 text-sky-600" />
								<span>Phạm vi: Toàn bộ địa bàn</span>
							</div>
							{isViewingCurrentPeriod ? (
								<span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
									Đang xem kỳ hiện tại ({getCurrentPeriodLabel()})
								</span>
							) : (
								<button
									onClick={resetToCurrentPeriod}
									className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
									title="Quay về tháng/quý/năm hiện tại của hệ thống">
									<RotateCcw className="w-3 h-3" />
									<span>Về kỳ hiện tại</span>
								</button>
							)}
						</div>

						<div className="flex flex-wrap items-center gap-3">
							{/* Period Type Filter */}
							<div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/40">
								<button
									onClick={() => setPeriodType("month")}
									className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${periodType === "month" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
									Theo Tháng
								</button>
								<button
									onClick={() => setPeriodType("quarter")}
									className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${periodType === "quarter" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
									Theo Quý
								</button>
								<button
									onClick={() => setPeriodType("year")}
									className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${periodType === "year" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
									Theo Năm
								</button>
								<button
									onClick={() => setPeriodType("range")}
									className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${periodType === "range" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
									Từ ngày - Đến ngày
								</button>
							</div>

							{/* Date Selection dropdowns or Custom Range */}
							{periodType === "range" ? (
								<div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-lg">
									<span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
										Từ
									</span>
									<VietnameseDatePicker
										mode="date"
										compact
										value={customFromDate}
										onChange={setCustomFromDate}
										placeholder="dd/mm/yyyy"
										title="Thống kê từ ngày"
										className="w-[126px]"
									/>
									<span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
										Đến
									</span>
									<VietnameseDatePicker
										mode="date"
										compact
										value={customToDate}
										onChange={setCustomToDate}
										placeholder="dd/mm/yyyy"
										title="Thống kê đến ngày"
										className="w-[126px]"
									/>
								</div>
							) : (
								<div className="flex items-center gap-1 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-lg">
									<Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1" />

									{periodType === "month" && (
										<>
											<select
												className="text-[11px] font-bold text-slate-600 bg-transparent outline-none cursor-pointer border-0 p-0 pr-1"
												value={selectedMonth}
												onChange={(e) =>
													setSelectedMonth(parseInt(e.target.value))
												}>
												{Array.from({ length: 12 }, (_, i) => i + 1).map(
													(m) => (
														<option key={m} value={m}>
															Tháng {m}
														</option>
													),
												)}
											</select>
											<span className="text-slate-300 text-[9px] mx-0.5">|</span>
										</>
									)}

									{periodType === "quarter" && (
										<>
											<select
												className="text-[11px] font-bold text-slate-600 bg-transparent outline-none cursor-pointer border-0 p-0 pr-1"
												value={selectedQuarter}
												onChange={(e) =>
													setSelectedQuarter(parseInt(e.target.value))
												}>
												{[1, 2, 3, 4].map((q) => (
													<option key={q} value={q}>
														Quý {q}
													</option>
												))}
											</select>
											<span className="text-slate-300 text-[9px] mx-0.5">|</span>
										</>
									)}

									<select
										className="text-[11px] font-bold text-slate-600 bg-transparent outline-none cursor-pointer border-0 p-0"
										value={selectedYear}
										onChange={(e) => setSelectedYear(parseInt(e.target.value))}>
										{yearsList.map((y) => (
											<option key={y} value={y}>
												Năm {y}
											</option>
										))}
									</select>
								</div>
							)}
						</div>
					</div>

					{/* Section: KPIs */}
					<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
						{/* KPI: VỤ VIỆC */}
						<div
							onClick={() =>
								handleOpenListModal(
									`Thống kê Vụ việc - ${getCurrentPeriodLabel()}`,
									"vuviec-list",
									data.vuviec,
								)
							}
							className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-red-200 hover:bg-red-50/10 cursor-pointer transition-all relative overflow-hidden group">
							<div className="absolute right-4 top-4 bg-[#dc2626]/10 text-[#dc2626] p-2 rounded-xl group-hover:scale-105 transition-transform">
								<AlertTriangle className="w-4 h-4" />
							</div>
							<span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
								Vụ việc an ninh xảy ra
							</span>
							<div className="mt-2.5 flex items-baseline gap-1.5">
								<span className="text-2xl font-bold text-slate-800 leading-none">
									{stats.vuviec.current}
								</span>
								<span className="text-[9px] text-slate-400 font-semibold">
									bản ghi
								</span>
							</div>
							<div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
								{prevPeriodInfo.hasComparison ? (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											So với kỳ trước:
										</span>
										<div
											className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${
												stats.vuviec.diffPrev > 0
													? "bg-red-50 text-red-650"
													: stats.vuviec.diffPrev < 0
														? "bg-emerald-50 text-emerald-600"
														: "bg-slate-50 text-slate-500"
											}`}>
											{stats.vuviec.diffPrev > 0 ? (
												<TrendingUp className="w-3 h-3 text-red-500" />
											) : stats.vuviec.diffPrev < 0 ? (
												<TrendingDown className="w-3 h-3 text-emerald-500" />
											) : null}
											<span>
												{stats.vuviec.diffPrev > 0 ? "+" : ""}
												{stats.vuviec.diffPrev} (
												{stats.vuviec.pctPrev.toFixed(0)}%)
											</span>
										</div>
									</>
								) : (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											Kỳ báo cáo:
										</span>
										<span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-bold">
											{getCurrentPeriodLabel()}
										</span>
									</>
								)}
							</div>
						</div>

						{/* KPI: ĐỐI TƯỢNG */}
						<div
							onClick={() =>
								handleOpenListModal(
									`Thống kê Đối tượng - ${getCurrentPeriodLabel()}`,
									"doituong-list",
									data.doituong,
								)
							}
							className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-cyan-200 hover:bg-cyan-50/10 cursor-pointer transition-all relative overflow-hidden group">
							<div className="absolute right-4 top-4 bg-[#0891b2]/10 text-[#0891b2] p-2 rounded-xl group-hover:scale-105 transition-transform">
								<User className="w-4 h-4" />
							</div>
							<span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
								Đối tượng quản lý
							</span>
							<div className="mt-2.5 flex items-baseline gap-1.5">
								<span className="text-2xl font-bold text-slate-800 leading-none">
									{stats.doituong.current}
								</span>
								<span className="text-[9px] text-slate-400 font-semibold">
									đối tượng
								</span>
							</div>
							<div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
								{prevPeriodInfo.hasComparison ? (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											So với kỳ trước:
										</span>
										<div
											className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${
												stats.doituong.diffPrev > 0
													? "bg-red-50 text-red-650"
													: stats.doituong.diffPrev < 0
														? "bg-emerald-50 text-emerald-600"
														: "bg-slate-50 text-slate-500"
											}`}>
											{stats.doituong.diffPrev > 0 ? (
												<TrendingUp className="w-3 h-3 text-red-500" />
											) : stats.doituong.diffPrev < 0 ? (
												<TrendingDown className="w-3 h-3 text-emerald-500" />
											) : null}
											<span>
												{stats.doituong.diffPrev > 0 ? "+" : ""}
												{stats.doituong.diffPrev} (
												{stats.doituong.pctPrev.toFixed(0)}%)
											</span>
										</div>
									</>
								) : (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											Kỳ báo cáo:
										</span>
										<span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-bold">
											{getCurrentPeriodLabel()}
										</span>
									</>
								)}
							</div>
						</div>

						{/* KPI: ĐIỂM NÓNG */}
						<div
							onClick={() =>
								handleOpenListModal(
									`Thống kê Điểm nóng - ${getCurrentPeriodLabel()}`,
									"diemnong-list",
									data.diemnong,
								)
							}
							className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-red-300 hover:bg-red-50/10 cursor-pointer transition-all relative overflow-hidden group">
							<div className="absolute right-4 top-4 bg-[#b91c1c]/10 text-[#b91c1c] p-2 rounded-xl group-hover:scale-105 transition-transform">
								<Flame className="w-4 h-4" />
							</div>
							<span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
								Điểm nóng an ninh
							</span>
							<div className="mt-2.5 flex items-baseline gap-1.5">
								<span className="text-2xl font-bold text-slate-800 leading-none">
									{stats.diemnong.current}
								</span>
								<span className="text-[9px] text-slate-400 font-semibold">
									điểm
								</span>
							</div>
							<div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
								{prevPeriodInfo.hasComparison ? (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											So với kỳ trước:
										</span>
										<div
											className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${
												stats.diemnong.diffPrev > 0
													? "bg-red-50 text-red-650"
													: stats.diemnong.diffPrev < 0
														? "bg-emerald-50 text-emerald-600"
														: "bg-slate-50 text-slate-500"
											}`}>
											{stats.diemnong.diffPrev > 0 ? (
												<TrendingUp className="w-3 h-3 text-red-500" />
											) : stats.diemnong.diffPrev < 0 ? (
												<TrendingDown className="w-3 h-3 text-emerald-500" />
											) : null}
											<span>
												{stats.diemnong.diffPrev > 0 ? "+" : ""}
												{stats.diemnong.diffPrev} (
												{stats.diemnong.pctPrev.toFixed(0)}%)
											</span>
										</div>
									</>
								) : (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											Kỳ báo cáo:
										</span>
										<span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-bold">
											{getCurrentPeriodLabel()}
										</span>
									</>
								)}
							</div>
						</div>

						{/* KPI: CƠ SỞ KINH DOANH */}
						<div
							onClick={() =>
								handleOpenListModal(
									`Thống kê Cơ sở Kinh doanh - ${getCurrentPeriodLabel()}`,
									"cskd-list",
									data.cskd,
								)
							}
							className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-pink-200 hover:bg-pink-50/10 cursor-pointer transition-all relative overflow-hidden group">
							<div className="absolute right-4 top-4 bg-[#be185d]/10 text-[#be185d] p-2 rounded-xl group-hover:scale-105 transition-transform">
								<Store className="w-4 h-4" />
							</div>
							<span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
								Cơ sở kinh doanh quản lý
							</span>
							<div className="mt-2.5 flex items-baseline gap-1.5">
								<span className="text-2xl font-bold text-slate-800 leading-none">
									{stats.cskd.current}
								</span>
								<span className="text-[9px] text-slate-400 font-semibold">
									cơ sở
								</span>
							</div>
							<div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
								{prevPeriodInfo.hasComparison ? (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											So với kỳ trước:
										</span>
										<div
											className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${
												stats.cskd.diffPrev > 0
													? "bg-emerald-50 text-emerald-600"
													: stats.cskd.diffPrev < 0
														? "bg-red-50 text-red-650"
														: "bg-slate-50 text-slate-500"
											}`}>
											{stats.cskd.diffPrev > 0 ? (
												<ArrowUpRight className="w-3 h-3 text-emerald-600" />
											) : stats.cskd.diffPrev < 0 ? (
												<ArrowDownRight className="w-3 h-3 text-red-500" />
											) : null}
											<span>
												{stats.cskd.diffPrev > 0 ? "+" : ""}
												{stats.cskd.diffPrev} (
												{stats.cskd.pctPrev.toFixed(0)}%)
											</span>
										</div>
									</>
								) : (
									<>
										<span className="text-[9px] text-slate-400 font-semibold uppercase">
											Kỳ báo cáo:
										</span>
										<span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-bold">
											{getCurrentPeriodLabel()}
										</span>
									</>
								)}
							</div>
						</div>
					</div>

					{/* Section: Tình trạng xử lý vụ việc trong kỳ */}
					<div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-2.5">
						<div className="flex items-center justify-between">
							<span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
								Tình trạng xử lý vụ việc ({getCurrentPeriodLabel()})
							</span>
							<span className="text-[11px] font-mono font-bold text-slate-600">
								Tổng: {incidentStatusStats.total} vụ
							</span>
						</div>
						<div className="grid grid-cols-3 gap-3">
							<div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between">
								<span className="text-[11px] font-bold text-sky-700">
									Mới tiếp nhận
								</span>
								<span className="text-base font-black text-sky-800 font-mono">
									{incidentStatusStats.moi}
								</span>
							</div>
							<div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-between">
								<span className="text-[11px] font-bold text-amber-700">
									Đang xử lý
								</span>
								<span className="text-base font-black text-amber-800 font-mono">
									{incidentStatusStats.dangXuLy}
								</span>
							</div>
							<div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
								<span className="text-[11px] font-bold text-emerald-700">
									Đã giải quyết
								</span>
								<span className="text-base font-black text-emerald-800 font-mono">
									{incidentStatusStats.daGiaiQuyet}
								</span>
							</div>
						</div>
					</div>

					{/* Section: Extra counters */}
					<div className="space-y-2 text-left">
						<span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
							Tổng số đối tượng hiện có trên hệ thống (Theo toàn thời gian)
						</span>
						<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Camera (Toàn thời gian)",
										"camera-list",
										data.camera,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-orange-50 hover:border-orange-200 hover:shadow-sm transition-all">
								<Cctv className="w-4 h-4 text-[#ea580c] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Tổng Camera
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.camera}
									</span>
								</div>
							</div>
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Cơ quan nhà nước (Toàn thời gian)",
										"coquan-list",
										data.coquan,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-slate-100 hover:border-slate-300 hover:shadow-sm transition-all">
								<Building2 className="w-4 h-4 text-[#475569] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Cơ quan nhà nước
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.coquan}
									</span>
								</div>
							</div>
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Tuyến tuần tra (Toàn thời gian)",
										"tuyenduong-list",
										data.tuyenduong,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-emerald-50 hover:border-emerald-200 hover:shadow-sm transition-all">
								<Route className="w-4 h-4 text-[#22c55e] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Tuyến tuần tra
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.tuyenduong}
									</span>
								</div>
							</div>
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Vụ việc (Toàn thời gian)",
										"vuviec-list",
										data.vuviec,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-red-50 hover:border-red-200 hover:shadow-sm transition-all">
								<AlertTriangle className="w-4 h-4 text-[#dc2626] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Vụ việc
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.vuviec}
									</span>
								</div>
							</div>
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Đối tượng (Toàn thời gian)",
										"doituong-list",
										data.doituong,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-cyan-50 hover:border-cyan-200 hover:shadow-sm transition-all">
								<User className="w-4 h-4 text-[#0891b2] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Tổng đối tượng
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.doituong}
									</span>
								</div>
							</div>
							<div
								onClick={() =>
									handleOpenListModal(
										"Danh sách Điểm nóng (Toàn thời gian)",
										"diemnong-list",
										data.diemnong,
										false,
									)
								}
								className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 border border-slate-100/60 cursor-pointer hover:bg-rose-50 hover:border-rose-200 hover:shadow-sm transition-all">
								<Flame className="w-4 h-4 text-[#b91c1c] shrink-0" />
								<div>
									<span className="text-[8px] font-bold text-slate-400 uppercase block">
										Điểm nóng an ninh
									</span>
									<span className="text-xs font-bold text-slate-700">
										{stats.totals.diemnong}
									</span>
								</div>
							</div>
						</div>
					</div>

					{/* Section: Main Charts */}
					<div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
						{/* CHART 1: COMPARATIVE BAR CHART */}
						<div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative">
							<div className="flex items-center justify-between mb-4">
								<div className="flex items-center gap-1.5">
									<BarChart3 className="w-4 h-4 text-sky-600" />
									<h3 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
										{prevPeriodInfo.hasComparison
											? "So sánh với kỳ trước"
											: "Số lượng theo danh mục"}
									</h3>
								</div>
							</div>

							<div className="flex items-center justify-center gap-3 mb-3 text-[9px]">
								<div className="flex items-center gap-1">
									<span className="w-2 h-2 rounded bg-sky-500"></span>
									<span
										className="font-semibold text-slate-500 truncate"
										title={getCurrentPeriodLabel()}>
										{getCurrentPeriodLabel()}
									</span>
								</div>
								{prevPeriodInfo.hasComparison && (
									<div className="flex items-center gap-1">
										<span className="w-2 h-2 rounded bg-slate-300"></span>
										<span
											className="font-semibold text-slate-500 truncate"
											title={getPrevPeriodLabel()}>
											{getPrevPeriodLabel()}
										</span>
									</div>
								)}
							</div>

							{/* Chart SVG */}
							<div className="h-56 w-full relative">
								<svg
									className="w-full h-full"
									viewBox="0 0 800 120"
									preserveAspectRatio="none">
									{/* Grid Lines */}
									{[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
										const y = 10 + r * 80;
										const val = Math.round(maxCompValue * (1 - r));
										return (
											<g key={idx} className="opacity-15">
												<line
													x1="30"
													y1={y}
													x2="770"
													y2={y}
													stroke="#cbd5e1"
													strokeWidth="0.5"
													strokeDasharray="3 3"
												/>
												<text
													x="5"
													y={y + 3}
													className="text-[7px] fill-slate-400 font-bold font-mono text-right">
													{val}
												</text>
											</g>
										);
									})}

									{/* Axis Line */}
									<line
										x1="30"
										y1="90"
										x2="770"
										y2="90"
										stroke="#cbd5e1"
										strokeWidth="0.75"
									/>

									{/* Draw Bars */}
									{compChartData.map((d, idx) => {
										const hasComp = prevPeriodInfo.hasComparison;
										const groupWidth = 190;
										const groupX = 115 + idx * groupWidth;
										const barWidth = hasComp ? 16 : 28;
										const spacing = 4;

										const curHeight = (d.cur / maxCompValue) * 80;
										const curY = 90 - curHeight;
										const curX = hasComp
											? groupX - barWidth - spacing
											: groupX - barWidth / 2;

										const prevHeight = (d.prev / maxCompValue) * 80;
										const prevY = 90 - prevHeight;
										const prevX = groupX + spacing;

										return (
											<g key={idx}>
												{/* Current Period Bar */}
												<rect
													x={curX}
													y={curY}
													width={barWidth}
													height={Math.max(curHeight, 1.5)}
													fill={d.color}
													rx="0.5"
													className="cursor-pointer hover:opacity-85 transition-opacity"
													onMouseEnter={() => {
														setHoveredBar({
															entity: d.label,
															type: "current",
															value: d.cur,
															x: curX + barWidth / 2,
															y: curY - 5,
														});
													}}
													onMouseLeave={() => setHoveredBar(null)}
													onClick={() => {
														const categoryMap: Record<
															string,
															{
																title: string;
																list: any[];
																category: string;
															}
														> = {
															"Vụ việc": {
																title: `Danh sách Vụ việc - ${getCurrentPeriodLabel()}`,
																list: data.vuviec,
																category: "vuviec-list",
															},
															"Đối tượng": {
																title: `Danh sách Đối tượng - ${getCurrentPeriodLabel()}`,
																list: data.doituong,
																category: "doituong-list",
															},
															"Điểm nóng": {
																title: `Danh sách Điểm nóng - ${getCurrentPeriodLabel()}`,
																list: data.diemnong,
																category: "diemnong-list",
															},
															"Cơ sở KD": {
																title: `Danh sách Cơ sở Kinh doanh - ${getCurrentPeriodLabel()}`,
																list: data.cskd,
																category: "cskd-list",
															},
														};
														const target = categoryMap[d.label];
														if (target) {
															handleOpenListModal(
																target.title,
																target.category,
																target.list,
																true,
															);
														}
													}}
												/>

												{/* Previous Period Bar */}
												{hasComp && (
													<rect
														x={prevX}
														y={prevY}
														width={barWidth}
														height={Math.max(prevHeight, 1.5)}
														fill="#cbd5e1"
														rx="0.5"
														className="cursor-pointer hover:opacity-85 transition-opacity"
														onMouseEnter={() => {
															setHoveredBar({
																entity: d.label,
																type: "previous",
																value: d.prev,
																x: prevX + barWidth / 2,
																y: prevY - 5,
															});
														}}
														onMouseLeave={() => setHoveredBar(null)}
														onClick={() => {
															const categoryMap: Record<
																string,
																{
																	title: string;
																	list: any[];
																	category: string;
																}
															> = {
																"Vụ việc": {
																	title: `Danh sách Vụ việc - ${getPrevPeriodLabel()}`,
																	list: data.vuviec,
																	category: "vuviec-list",
																},
																"Đối tượng": {
																	title: `Danh sách Đối tượng - ${getPrevPeriodLabel()}`,
																	list: data.doituong,
																	category: "doituong-list",
																},
																"Điểm nóng": {
																	title: `Danh sách Điểm nóng - ${getPrevPeriodLabel()}`,
																	list: data.diemnong,
																	category: "diemnong-list",
																},
																"Cơ sở KD": {
																	title: `Danh sách Cơ sở Kinh doanh - ${getPrevPeriodLabel()}`,
																	list: data.cskd,
																	category: "cskd-list",
																},
															};
															const target = categoryMap[d.label];
															if (
																target &&
																prevPeriodInfo.hasComparison
															) {
																handleOpenListModal(
																	target.title,
																	target.category,
																	target.list,
																	true,
																	prevPeriodInfo.prevYear,
																	prevPeriodInfo.prevVal,
																	undefined,
																	periodType === "range",
																);
															}
														}}
													/>
												)}

												{/* Label x-axis */}
												<text
													x={groupX}
													y="105"
													textAnchor="middle"
													className="text-[7.5px] font-bold fill-slate-400">
													{d.label}
												</text>
											</g>
										);
									})}

									{/* SVG Tooltip */}
									{hoveredBar &&
										(() => {
											const tooltipWidth = 95;
											const tooltipHeight = 15;
											const rectX = Math.max(
												2,
												Math.min(
													800 - tooltipWidth - 2,
													hoveredBar.x - tooltipWidth / 2,
												),
											);
											const showBelow = hoveredBar.y - tooltipHeight - 4 < 2;
											const rectY = showBelow
												? hoveredBar.y + 8
												: hoveredBar.y - tooltipHeight - 4;
											return (
												<g>
													<rect
														x={rectX}
														y={rectY}
														width={tooltipWidth}
														height={tooltipHeight}
														rx="3"
														fill="rgba(15, 23, 42, 0.85)"
													/>
													<text
														x={rectX + tooltipWidth / 2}
														y={rectY + 10}
														textAnchor="middle"
														className="text-[7px] fill-white font-bold">
														{hoveredBar.entity}: {hoveredBar.value}{" "}
														{prevPeriodInfo.hasComparison
															? hoveredBar.type === "current"
																? "(Kỳ này)"
																: "(Kỳ trước)"
															: ""}
													</text>
												</g>
											);
										})()}
								</svg>
							</div>
						</div>

						{/* CHART 2: 6-MONTH TREND AREA CHART */}
						<div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative">
							<div className="flex items-center justify-between mb-4">
								<div className="flex items-center gap-1.5">
									<TrendingUp className="w-4 h-4 text-sky-600" />
									<h3 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
										Xu thế biến động 6 tháng
									</h3>
								</div>

								<select
									className="bg-slate-50 border border-slate-100 text-[9px] font-bold text-slate-500 px-2 py-0.5 rounded outline-none cursor-pointer"
									value={trendEntity}
									onChange={(e) => setTrendEntity(e.target.value as any)}>
									<option value="vuviec">Vụ việc</option>
									<option value="doituong">Đối tượng</option>
									<option value="diemnong">Điểm nóng</option>
									<option value="cskd">Cơ sở KD</option>
								</select>
							</div>

							{/* Area Chart SVG */}
							<div className="h-56 w-full relative">
								{trendLineProps.points.length > 0 ? (
									<svg className="w-full h-full" viewBox="0 0 800 110">
										{/* Grid Lines aligned to axis */}
										{[0, 0.33, 0.66, 1].map((r, idx) => {
											const topPadding = trendLineProps.topPadding ?? 12;
											const bottomPadding =
												trendLineProps.bottomPadding ?? 22;
											const y =
												topPadding + r * (110 - topPadding - bottomPadding);
											const val = Math.round(trendLineProps.maxVal * (1 - r));
											return (
												<g key={idx} className="opacity-15">
													<line
														x1="15"
														y1={y}
														x2="770"
														y2={y}
														stroke="#64748b"
														strokeWidth="0.5"
													/>
													<text
														x="775"
														y={y + 2.5}
														className="text-[6.5px] fill-slate-400 font-bold font-mono">
														{val}
													</text>
												</g>
											);
										})}

										{/* Area Stroke line */}
										<path
											d={trendLineProps.path}
											fill="none"
											stroke="#3b82f6"
											strokeWidth="1.5"
										/>

										{/* Grid circles */}
										{trendLineProps.points.map((p, idx) => (
											<g key={idx}>
												<circle
													cx={p.x}
													cy={p.y}
													r="3"
													fill="#ffffff"
													stroke="#3b82f6"
													strokeWidth="1.5"
													className="cursor-pointer hover:r-[4.5px] transition-all"
													onMouseEnter={() => {
														setHoveredTrendPoint({
															monthName: p.label,
															value: p.value,
															x: p.x,
															y: p.y - 6,
														});
													}}
													onMouseLeave={() => setHoveredTrendPoint(null)}
													onClick={() => {
														const entityMap: Record<
															string,
															{
																title: string;
																list: any[];
																category: string;
															}
														> = {
															vuviec: {
																title: "Vụ việc",
																list: data.vuviec,
																category: "vuviec-list",
															},
															doituong: {
																title: "Đối tượng",
																list: data.doituong,
																category: "doituong-list",
															},
															diemnong: {
																title: "Điểm nóng",
																list: data.diemnong,
																category: "diemnong-list",
															},
															cskd: {
																title: "Cơ sở Kinh doanh",
																list: data.cskd,
																category: "cskd-list",
															},
														};
														const target = entityMap[trendEntity];
														if (target) {
															handleOpenListModal(
																`Thống kê ${target.title} - ${p.label}`,
																target.category,
																target.list,
																true,
																p.year,
																p.month,
																"month",
															);
														}
													}}
												/>
												<text
													x={p.x}
													y="104"
													textAnchor="middle"
													className="text-[7px] font-bold fill-slate-400">
													{p.label}
												</text>
											</g>
										))}

										{/* Tooltip Overlay */}
										{hoveredTrendPoint &&
											(() => {
												const tooltipWidth = 60;
												const tooltipHeight = 14;
												const rectX = Math.max(
													2,
													Math.min(
														800 - tooltipWidth - 2,
														hoveredTrendPoint.x - tooltipWidth / 2,
													),
												);
												const showBelow =
													hoveredTrendPoint.y - tooltipHeight - 4 < 2;
												const rectY = showBelow
													? hoveredTrendPoint.y + 8
													: hoveredTrendPoint.y - tooltipHeight - 4;
												return (
													<g>
														<rect
															x={rectX}
															y={rectY}
															width={tooltipWidth}
															height={tooltipHeight}
															rx="3"
															fill="rgba(15, 23, 42, 0.85)"
														/>
														<text
															x={rectX + tooltipWidth / 2}
															y={rectY + 9}
															textAnchor="middle"
															className="text-[7px] fill-white font-bold">
															Số lượng: {hoveredTrendPoint.value}
														</text>
													</g>
												);
											})()}
									</svg>
								) : (
									<div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
										Không có dữ liệu thời gian này
									</div>
								)}
							</div>
						</div>

						{/* CHART 3: DONUT CHART */}
						<div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between xl:col-span-2">
							<div className="flex items-center gap-1.5 mb-4">
								<PieChart className="w-4 h-4 text-sky-600" />
								<h3 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
									Cơ cấu Vụ việc nổi bật (Phường)
								</h3>
							</div>

							{donutSegments.length > 0 ? (
								<div className="flex items-center justify-between gap-3 h-40">
									{/* SVG Donut Wrapper */}
									<div className="w-32 h-32 shrink-0 relative flex items-center justify-center">
										<svg
											viewBox="0 0 100 100"
											className="w-full h-full transform -rotate-90">
											{donutSegments.map((seg, idx) => {
												if (seg.isFullCircle) {
													return (
														<circle
															key={idx}
															cx="50"
															cy="50"
															r="38"
															fill="none"
															stroke={seg.color}
															strokeWidth="11"
															className="hover:stroke-[12.5] transition-all cursor-pointer"
															onClick={() =>
																handleOpenDonutList(seg.label)
															}
														/>
													);
												}
												return (
													<path
														key={idx}
														d={seg.pathData}
														fill="none"
														stroke={seg.color}
														strokeWidth="11"
														className="hover:stroke-[12.5] transition-all cursor-pointer"
														onClick={() =>
															handleOpenDonutList(seg.label)
														}
													/>
												);
											})}
										</svg>
										{/* Centered Total Label */}
										<div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
											<span className="text-[18px] font-black text-slate-800 leading-none">
												{totalIncidentsInPeriod}
											</span>
											<span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
												Vụ việc
											</span>
										</div>
									</div>

									{/* Legends */}
									<div className="flex-1 space-y-1.5 overflow-hidden pl-1">
										{donutSegments.map((seg, idx) => (
											<div
												key={idx}
												className="flex items-center justify-between text-[9px] overflow-hidden cursor-pointer hover:bg-slate-50 p-1 rounded-md transition-colors"
												onClick={() => handleOpenDonutList(seg.label)}>
												<div className="flex items-center gap-1.5 overflow-hidden mr-1">
													<span
														className="w-1.5 h-1.5 rounded-full shrink-0"
														style={{
															backgroundColor: seg.color,
														}}></span>
													<span
														className="font-bold text-slate-500 truncate"
														title={seg.label}>
														{seg.label}
													</span>
												</div>
												<span className="font-black text-slate-700 shrink-0">
													{seg.value} ({Math.round(seg.percentage * 100)}
													%)
												</span>
											</div>
										))}
									</div>
								</div>
							) : (
								<div className="h-40 flex items-center justify-center text-xs text-slate-400">
									Không có vụ việc nào trong thời gian này
								</div>
							)}
						</div>

						{/* CHART 4: ĐỐI TƯỢNG THEO NHÓM CHÍNH & NHÁNH CON */}
						{(() => {
							const activeGroups = personCategoryStats.periodGroups;
							const activeTotal = personCategoryStats.periodItems.length;
							const totalBranches = activeGroups.reduce(
								(sum, g) => sum + g.branches.length,
								0,
							);
							const palette = [
								"#0284c7",
								"#0891b2",
								"#0d9488",
								"#2563eb",
								"#d97706",
								"#e11d48",
								"#475569",
							];

							return (
								<div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between xl:col-span-2">
									<div className="flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
										<div className="space-y-0.5">
											<div className="flex items-center gap-2">
												<User className="w-4 h-4 text-sky-600 shrink-0" />
												<h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
													Cơ cấu Đối tượng theo Nhóm chính &amp; Nhánh con ({getCurrentPeriodLabel()})
												</h3>
											</div>
											<p className="text-[11px] text-slate-500 pl-6">
												Thống kê chi tiết từng nhóm chính và tỷ trọng nhánh con — bấm vào từng dòng để xem hồ sơ
											</p>
										</div>

										<div className="flex flex-wrap items-center gap-1.5">
											<span className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/70 text-[11px] font-mono font-bold text-sky-700">
												Tổng: {activeTotal.toLocaleString("vi-VN")} đối tượng
											</span>
											<span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-700">
												{activeGroups.length} nhóm chính
											</span>
											{totalBranches > 0 && (
												<span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-600">
													{totalBranches} nhánh con
												</span>
											)}
										</div>
									</div>

									{activeGroups.length > 0 ? (
										<div
											className={`grid gap-4 ${
												activeGroups.length === 1
													? "grid-cols-1"
													: "grid-cols-1 lg:grid-cols-2"
											}`}>
											{activeGroups.map((group, idx) => {
												const barColor = palette[idx % palette.length];
												const pctOfTotal =
													activeTotal > 0
														? Math.round((group.total / activeTotal) * 100)
														: 0;
												const hasSubRows = group.branches.length > 0;

												return (
													<div
														key={group.root}
														className="rounded-xl border border-slate-200/90 bg-white overflow-hidden flex flex-col shadow-2xs hover:border-sky-300 transition-colors">
														{/* Group Header */}
														<div
															onClick={() =>
																handleOpenPersonCategoryList(group.root)
															}
															className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 hover:bg-sky-50/40 transition-colors cursor-pointer space-y-2">
															<div className="flex items-center justify-between gap-3">
																<div className="flex items-center gap-2.5 min-w-0">
																	<span
																		className="w-6 h-6 rounded-lg text-[11px] font-mono font-bold text-white flex items-center justify-center shrink-0"
																		style={{
																			backgroundColor: barColor,
																		}}>
																		{String(idx + 1).padStart(2, "0")}
																	</span>
																	<div className="min-w-0">
																		<div
																			className="text-[13px] font-bold text-slate-800 truncate"
																			title={group.root}>
																			{group.root}
																		</div>
																		<div className="text-[11px] text-slate-500">
																			{hasSubRows
																				? `${group.branches.length} nhánh con`
																				: "Nhóm đối tượng chính"}
																		</div>
																	</div>
																</div>

																<div className="flex items-center gap-2 shrink-0">
																	<div className="text-right">
																		<div className="text-xs font-bold font-mono text-slate-800">
																			{group.total.toLocaleString("vi-VN")} đối tượng
																		</div>
																		<div className="text-[10px] font-semibold text-slate-500">
																			Chiếm {pctOfTotal}% tổng số
																		</div>
																	</div>
																	<ChevronRight className="w-4 h-4 text-slate-400" />
																</div>
															</div>

															<div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
																<div
																	className="h-full rounded-full transition-all"
																	style={{
																		width: `${Math.max(pctOfTotal, 3)}%`,
																		backgroundColor: barColor,
																	}}
																/>
															</div>
														</div>

														{/* Per-branch breakdown rows */}
														<div className="divide-y divide-slate-100">
															{hasSubRows ? (
																<>
																	{group.directCount > 0 && (() => {
																		const directPct =
																			group.total > 0
																				? Math.round(
																						(group.directCount / group.total) * 100,
																					)
																				: 0;
																		return (
																			<button
																				type="button"
																				onClick={() =>
																					handleOpenPersonCategoryList(
																						group.root,
																						undefined,
																						true,
																					)
																				}
																				className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-sky-50/40 transition-colors cursor-pointer group">
																				<div className="flex items-center gap-2 min-w-0 flex-1">
																					<span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200/70 text-[10px] font-bold text-sky-700 shrink-0">
																						Nhóm chính
																					</span>
																					<span className="text-xs font-semibold text-slate-800 group-hover:text-sky-700 truncate">
																						{group.root}
																					</span>
																				</div>

																				<div className="flex items-center gap-3 shrink-0">
																					<div className="hidden sm:block w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden">
																						<div
																							className="h-full rounded-full"
																							style={{
																								width: `${Math.max(directPct, 6)}%`,
																								backgroundColor: barColor,
																								opacity: 0.85,
																							}}
																						/>
																					</div>
																					<span className="text-xs font-mono font-bold text-slate-800 min-w-[72px] text-right">
																						{group.directCount.toLocaleString("vi-VN")} đối tượng
																					</span>
																					<span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono font-bold text-slate-600 min-w-[38px] text-center">
																						{directPct}%
																					</span>
																					<ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-sky-600" />
																				</div>
																			</button>
																		);
																	})()}

																	{group.branches.map((b) => {
																		const branchPct =
																			group.total > 0
																				? Math.round(
																						(b.count / group.total) * 100,
																					)
																				: 0;
																		return (
																			<button
																				key={b.fullPath}
																				type="button"
																				onClick={() =>
																					handleOpenPersonCategoryList(
																						group.root,
																						b.fullPath,
																					)
																				}
																				className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-sky-50/40 transition-colors cursor-pointer group">
																				<div className="flex items-center gap-2 min-w-0 flex-1">
																					<CornerDownRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 shrink-0" />
																					<span
																						className="text-xs font-semibold text-slate-700 group-hover:text-sky-700 truncate"
																						title={b.fullPath}>
																						{b.subPath}
																					</span>
																				</div>

																				<div className="flex items-center gap-3 shrink-0">
																					<div className="hidden sm:block w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden">
																						<div
																							className="h-full rounded-full"
																							style={{
																								width: `${Math.max(branchPct, 6)}%`,
																								backgroundColor: barColor,
																								opacity: 0.85,
																							}}
																						/>
																					</div>
																					<span className="text-xs font-mono font-bold text-slate-800 min-w-[72px] text-right">
																						{b.count.toLocaleString("vi-VN")} đối tượng
																					</span>
																					<span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono font-bold text-slate-600 min-w-[38px] text-center">
																						{branchPct}%
																					</span>
																					<ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-sky-600" />
																				</div>
																			</button>
																		);
																	})}
																</>
															) : (
																<button
																	type="button"
																	onClick={() =>
																		handleOpenPersonCategoryList(group.root)
																	}
																	className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-sky-50/40 transition-colors cursor-pointer group">
																	<div className="flex items-center gap-2 min-w-0 flex-1">
																		<span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200/70 text-[10px] font-bold text-sky-700 shrink-0">
																			Nhóm chính
																		</span>
																		<span className="text-xs font-semibold text-slate-700 truncate">
																			{group.root}
																		</span>
																	</div>
																	<span className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 group-hover:underline shrink-0">
																		Xem danh sách
																		<ChevronRight className="w-3.5 h-3.5" />
																	</span>
																</button>
															)}
														</div>
													</div>
												);
											})}
										</div>
									) : (
										<div className="h-28 flex items-center justify-center text-xs text-slate-400">
											Không có đối tượng nào trong thời gian này
										</div>
									)}
								</div>
							);
						})()}
					</div>
				</div>
			</motion.div>

			{/* Sub-modal: Counted Items List */}
			{activeListModal && (
				<div className="fixed inset-0 bg-slate-950/70 z-[2100] flex items-center justify-center p-4 animate-fade-in">
					<div className="bg-white rounded-[24px] w-full max-w-4xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col border border-slate-100 animate-scale-up">
						{/* Header */}
						<div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-4">
							<div className="flex items-center gap-3">
								<div
									className={`p-2 rounded-xl ${getItemIconBg(activeListModal.category)}`}>
									{getItemIcon(activeListModal.category)}
								</div>
								<div>
									<h3 className="text-[13px] font-bold text-slate-800 uppercase tracking-wide">
										{activeListModal.title}
									</h3>
									<p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
										Tổng cộng: {activeListModal.items.length} bản ghi
									</p>
								</div>
							</div>
							<button
								onClick={() => setActiveListModal(null)}
								className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-all cursor-pointer border border-slate-200">
								<X className="w-4 h-4" />
							</button>
						</div>

						{/* Search filter */}
						<div className="px-6 py-3 border-b border-slate-100">
							<div className="relative">
								<Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
								<input
									type="text"
									placeholder="Tìm kiếm nhanh trong danh sách..."
									className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-4 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-medium"
									value={listSearch}
									onChange={(e) => setListSearch(e.target.value)}
								/>
							</div>
						</div>

						{/* List Body */}
						<div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-50/20 space-y-3 text-left">
							{activeListModal.items
								.filter((item) => {
									const q = String(listSearch ?? "")
										.trim()
										.toLowerCase();
									if (!q) return true;
									const name = String(
										getItemName(item, activeListModal.category) ?? "",
									).toLowerCase();
									const desc = String(
										item.mota ?? item.description ?? "",
									).toLowerCase();
									const extra = String(
										item.loai ?? item.groupId ?? "",
									).toLowerCase();
									return (
										name.includes(q) || desc.includes(q) || extra.includes(q)
									);
								})
								.map((item, idx) => {
									const name = getItemName(item, activeListModal.category);
									const description = item.mota || item.description || "";
									return (
										<div
											key={idx}
											className="group flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-100 hover:border-sky-300 hover:shadow-md transition-all shadow-sm">
											<div className="flex-1 min-w-0 pr-4">
												<span className="text-sm font-bold text-slate-750 block group-hover:text-sky-650 transition-colors truncate">
													{name}
												</span>
												{renderItemMeta(item, activeListModal.category)}
												{description && (
													<p className="text-[10px] text-slate-400 mt-2 truncate line-clamp-1 italic">
														{description}
													</p>
												)}
											</div>
											<button
												onClick={() => {
													onSelectItem?.({
														...item,
														category: activeListModal.category,
													});
													setActiveListModal(null);
												}}
												className="shrink-0 flex items-center gap-1 px-3 py-2 bg-sky-50 hover:bg-sky-600 text-sky-600 hover:text-white font-bold text-[10px] rounded-xl transition-all cursor-pointer shadow-sm hover:shadow">
												<MapPin className="w-3.5 h-3.5" />
												<span>Xem</span>
												<ChevronRight className="w-3 h-3" />
											</button>
										</div>
									);
								})}

							{activeListModal.items.length === 0 && (
								<div className="text-center py-10 text-xs text-slate-400">
									Không có dữ liệu trong kỳ báo cáo này.
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
