import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";

export interface VietnameseDatePickerProps {
	value: string;
	onChange: (nextValue: string) => void;
	mode?: "date" | "datetime";
	placeholder?: string;
	title?: string;
	className?: string;
	compact?: boolean;
	disabled?: boolean;
	allowClear?: boolean;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

const WEEKDAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
	value: idx,
	label: `Tháng ${idx + 1}`,
}));

const isValidDateParts = (year: number, monthIndex: number, day: number): boolean => {
	if (year < 1900 || year > 2100 || monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
		return false;
	}
	const dt = new Date(year, monthIndex, day);
	return (
		dt.getFullYear() === year &&
		dt.getMonth() === monthIndex &&
		dt.getDate() === day
	);
};

interface ParsedPickerValue {
	year: number;
	monthIndex: number;
	day: number;
	hour: number;
	minute: number;
}

const parseValueToParts = (raw: string): ParsedPickerValue | null => {
	const str = (raw || "").trim();
	if (!str) return null;

	// 1. YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm(:ss)
	const isoMatch = str.match(
		/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::\d{1,2})?)?$/,
	);
	if (isoMatch) {
		const year = Number(isoMatch[1]);
		const monthIndex = Number(isoMatch[2]) - 1;
		const day = Number(isoMatch[3]);
		const hour = isoMatch[4] !== undefined ? Number(isoMatch[4]) : 0;
		const minute = isoMatch[5] !== undefined ? Number(isoMatch[5]) : 0;
		if (
			isValidDateParts(year, monthIndex, day) &&
			hour >= 0 &&
			hour <= 23 &&
			minute >= 0 &&
			minute <= 59
		) {
			return { year, monthIndex, day, hour, minute };
		}
	}

	// 2. DD/MM/YYYY hoặc DD-MM-YYYY (kèm HH:mm)
	const vnMatch = str.match(
		/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[\s-]+(\d{1,2}):(\d{1,2})(?::\d{1,2})?)?$/,
	);
	if (vnMatch) {
		const day = Number(vnMatch[1]);
		const monthIndex = Number(vnMatch[2]) - 1;
		const year = Number(vnMatch[3]);
		const hour = vnMatch[4] !== undefined ? Number(vnMatch[4]) : 0;
		const minute = vnMatch[5] !== undefined ? Number(vnMatch[5]) : 0;
		if (
			isValidDateParts(year, monthIndex, day) &&
			hour >= 0 &&
			hour <= 23 &&
			minute >= 0 &&
			minute <= 59
		) {
			return { year, monthIndex, day, hour, minute };
		}
	}

	return null;
};

const formatDisplayValue = (
	parts: ParsedPickerValue | null,
	mode: "date" | "datetime",
	rawFallback: string,
): string => {
	if (!parts) return rawFallback;
	const datePart = `${pad2(parts.day)}/${pad2(parts.monthIndex + 1)}/${parts.year}`;
	if (mode === "datetime") {
		return `${datePart} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
	}
	return datePart;
};

const formatStorageValue = (parts: ParsedPickerValue, mode: "date" | "datetime"): string => {
	const datePart = `${parts.year}-${pad2(parts.monthIndex + 1)}-${pad2(parts.day)}`;
	if (mode === "datetime") {
		return `${datePart}T${pad2(parts.hour)}:${pad2(parts.minute)}`;
	}
	return datePart;
};

export default function VietnameseDatePicker({
	value,
	onChange,
	mode = "date",
	placeholder,
	title,
	className = "",
	compact = false,
	disabled = false,
	allowClear = true,
}: VietnameseDatePickerProps) {
	const parsed = useMemo(() => parseValueToParts(value), [value]);
	const formattedDisplay = useMemo(
		() => formatDisplayValue(parsed, mode, value || ""),
		[parsed, mode, value],
	);

	const [inputText, setInputText] = useState<string>(formattedDisplay);
	const [isOpen, setIsOpen] = useState(false);
	const [popupPos, setPopupPos] = useState<{ top: number; left: number; width: number }>({
		top: 0,
		left: 0,
		width: 304,
	});

	const today = useMemo(() => new Date(), []);
	const [viewYear, setViewYear] = useState<number>(parsed?.year ?? today.getFullYear());
	const [viewMonth, setViewMonth] = useState<number>(parsed?.monthIndex ?? today.getMonth());

	const containerRef = useRef<HTMLDivElement>(null);
	const popupRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		setInputText(formattedDisplay);
	}, [formattedDisplay]);

	useEffect(() => {
		if (parsed) {
			setViewYear(parsed.year);
			setViewMonth(parsed.monthIndex);
		}
	}, [parsed?.year, parsed?.monthIndex]);

	const yearOptions = useMemo(() => {
		const maxYear = new Date().getFullYear() + 30;
		const minYear = 1920;
		const list: number[] = [];
		for (let y = maxYear; y >= minYear; y--) {
			list.push(y);
		}
		return list;
	}, []);

	const updatePopupPosition = () => {
		const el = containerRef.current;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const popupWidth = mode === "datetime" ? 316 : 300;
		const estimatedHeight = mode === "datetime" ? 395 : 335;
		const margin = 8;

		let left = rect.left;
		if (left + popupWidth > window.innerWidth - margin) {
			left = Math.max(margin, window.innerWidth - popupWidth - margin);
		}
		if (left < margin) left = margin;

		const spaceBelow = window.innerHeight - rect.bottom - margin;
		const spaceAbove = rect.top - margin;
		let top = rect.bottom + 6;
		if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
			top = Math.max(margin, rect.top - estimatedHeight - 6);
		} else if (top + estimatedHeight > window.innerHeight - margin) {
			top = Math.max(margin, window.innerHeight - estimatedHeight - margin);
		}

		setPopupPos({ top, left, width: popupWidth });
	};

	const openPicker = () => {
		if (disabled) return;
		if (parsed) {
			setViewYear(parsed.year);
			setViewMonth(parsed.monthIndex);
		} else {
			const now = new Date();
			setViewYear(now.getFullYear());
			setViewMonth(now.getMonth());
		}
		updatePopupPosition();
		setIsOpen(true);
	};

	useEffect(() => {
		if (!isOpen) return;
		const handleReposition = () => updatePopupPosition();
		const handleOutside = (e: MouseEvent) => {
			const target = e.target as Node;
			if (
				containerRef.current?.contains(target) ||
				popupRef.current?.contains(target)
			) {
				return;
			}
			setIsOpen(false);
		};
		const handleEsc = (e: KeyboardEvent) => {
			if (e.key === "Escape") setIsOpen(false);
		};

		window.addEventListener("resize", handleReposition);
		window.addEventListener("scroll", handleReposition, true);
		document.addEventListener("mousedown", handleOutside);
		document.addEventListener("keydown", handleEsc);
		return () => {
			window.removeEventListener("resize", handleReposition);
			window.removeEventListener("scroll", handleReposition, true);
			document.removeEventListener("mousedown", handleOutside);
			document.removeEventListener("keydown", handleEsc);
		};
	}, [isOpen, mode]);

	const commitTextInput = () => {
		const trimmed = inputText.trim();
		if (!trimmed) {
			if (value) onChange("");
			return;
		}
		const nextParsed = parseValueToParts(trimmed);
		if (nextParsed) {
			if (mode === "datetime" && !trimmed.includes(":")) {
				const now = new Date();
				nextParsed.hour = parsed?.hour ?? now.getHours();
				nextParsed.minute = parsed?.minute ?? now.getMinutes();
			}
			onChange(formatStorageValue(nextParsed, mode));
			setInputText(formatDisplayValue(nextParsed, mode, ""));
		} else {
			setInputText(formattedDisplay);
		}
	};

	const calendarCells = useMemo(() => {
		const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
		// Chuyển Sun=0..Sat=6 sang Mon=0..Sun=6
		const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
		const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
		const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

		const cells: Array<{
			year: number;
			monthIndex: number;
			day: number;
			isCurrentMonth: boolean;
		}> = [];

		for (let i = startOffset - 1; i >= 0; i--) {
			const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
			const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
			cells.push({
				year: prevYear,
				monthIndex: prevMonth,
				day: daysInPrevMonth - i,
				isCurrentMonth: false,
			});
		}

		for (let d = 1; d <= daysInMonth; d++) {
			cells.push({
				year: viewYear,
				monthIndex: viewMonth,
				day: d,
				isCurrentMonth: true,
			});
		}

		const remaining = 42 - cells.length;
		for (let d = 1; d <= remaining; d++) {
			const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
			const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
			cells.push({
				year: nextYear,
				monthIndex: nextMonth,
				day: d,
				isCurrentMonth: false,
			});
		}

		return cells;
	}, [viewYear, viewMonth]);

	const handleSelectDay = (cell: { year: number; monthIndex: number; day: number }) => {
		const now = new Date();
		const next: ParsedPickerValue = {
			year: cell.year,
			monthIndex: cell.monthIndex,
			day: cell.day,
			hour: parsed?.hour ?? now.getHours(),
			minute: parsed?.minute ?? now.getMinutes(),
		};
		onChange(formatStorageValue(next, mode));
		setViewYear(cell.year);
		setViewMonth(cell.monthIndex);
		if (mode === "date") {
			setIsOpen(false);
		}
	};

	const handleTimeChange = (nextHour: number, nextMinute: number) => {
		const now = new Date();
		const base: ParsedPickerValue = parsed ?? {
			year: now.getFullYear(),
			monthIndex: now.getMonth(),
			day: now.getDate(),
			hour: now.getHours(),
			minute: now.getMinutes(),
		};
		const next: ParsedPickerValue = {
			...base,
			hour: nextHour,
			minute: nextMinute,
		};
		onChange(formatStorageValue(next, mode));
	};

	const handlePrevMonth = () => {
		if (viewMonth === 0) {
			setViewMonth(11);
			setViewYear((y) => y - 1);
		} else {
			setViewMonth((m) => m - 1);
		}
	};

	const handleNextMonth = () => {
		if (viewMonth === 11) {
			setViewMonth(0);
			setViewYear((y) => y + 1);
		} else {
			setViewMonth((m) => m + 1);
		}
	};

	const handlePickToday = () => {
		const now = new Date();
		const next: ParsedPickerValue = {
			year: now.getFullYear(),
			monthIndex: now.getMonth(),
			day: now.getDate(),
			hour: now.getHours(),
			minute: now.getMinutes(),
		};
		onChange(formatStorageValue(next, mode));
		setViewYear(next.year);
		setViewMonth(next.monthIndex);
		if (mode === "date") {
			setIsOpen(false);
		}
	};

	const defaultPlaceholder =
		placeholder || (mode === "datetime" ? "dd/mm/yyyy hh:mm" : "dd/mm/yyyy");

	return (
		<div ref={containerRef} className={`relative ${className}`}>
			<div
				className={`flex items-center gap-1.5 w-full bg-slate-50 border border-slate-200 rounded-xl transition-all focus-within:ring-2 focus-within:ring-sky-500/20 focus-within:border-sky-500 ${
					compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2.5 text-sm"
				} ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}>
				<input
					type="text"
					value={inputText}
					disabled={disabled}
					title={title}
					placeholder={defaultPlaceholder}
					onFocus={() => {
						if (!isOpen) openPicker();
					}}
					onChange={(e) => setInputText(e.target.value)}
					onBlur={commitTextInput}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							commitTextInput();
							setIsOpen(false);
						}
					}}
					className={`w-full min-w-0 bg-transparent text-slate-700 font-medium outline-none placeholder:text-slate-400 ${
						compact ? "text-xs" : "text-sm"
					}`}
				/>
				{allowClear && inputText && !disabled && (
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							setInputText("");
							onChange("");
						}}
						title="Xóa ngày"
						className="p-0.5 text-slate-400 hover:text-rose-500 rounded-md transition-colors cursor-pointer shrink-0">
						<X className="w-3.5 h-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled}
					onClick={() => (isOpen ? setIsOpen(false) : openPicker())}
					title="Chọn lịch tiếng Việt"
					className="p-0.5 text-slate-400 hover:text-sky-600 rounded-md transition-colors cursor-pointer shrink-0">
					<Calendar className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
				</button>
			</div>

			{isOpen &&
				typeof document !== "undefined" &&
				createPortal(
					<div
						ref={popupRef}
						style={{
							position: "fixed",
							top: `${popupPos.top}px`,
							left: `${popupPos.left}px`,
							width: `${popupPos.width}px`,
						}}
						className="z-[10005] bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 select-none">
						{/* Header chọn tháng/năm 100% tiếng Việt */}
						<div className="flex items-center justify-between gap-1.5 pb-2.5 border-b border-slate-100">
							<button
								type="button"
								onClick={handlePrevMonth}
								title="Tháng trước"
								className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer">
								<ChevronLeft className="w-4 h-4" />
							</button>

							<div className="flex items-center gap-1.5">
								<select
									value={viewMonth}
									onChange={(e) => setViewMonth(Number(e.target.value))}
									aria-label="Chọn tháng"
									className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 outline-none focus:border-sky-500 cursor-pointer">
									{MONTH_OPTIONS.map((m) => (
										<option key={m.value} value={m.value}>
											{m.label}
										</option>
									))}
								</select>
								<select
									value={viewYear}
									onChange={(e) => setViewYear(Number(e.target.value))}
									aria-label="Chọn năm"
									className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 outline-none focus:border-sky-500 cursor-pointer">
									{yearOptions.map((y) => (
										<option key={y} value={y}>
											{y}
										</option>
									))}
								</select>
							</div>

							<button
								type="button"
								onClick={handleNextMonth}
								title="Tháng sau"
								className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer">
								<ChevronRight className="w-4 h-4" />
							</button>
						</div>

						{/* Thứ trong tuần (T2 -> CN) */}
						<div className="grid grid-cols-7 gap-1 pt-2.5 pb-1">
							{WEEKDAY_LABELS.map((label, idx) => (
								<div
									key={label}
									className={`text-center text-[11px] font-extrabold uppercase ${
										idx === 6 ? "text-rose-500" : "text-slate-400"
									}`}>
									{label}
								</div>
							))}
						</div>

						{/* Lưới ngày 6 tuần */}
						<div className="grid grid-cols-7 gap-1">
							{calendarCells.map((cell, idx) => {
								const isSelected =
									parsed !== null &&
									parsed.year === cell.year &&
									parsed.monthIndex === cell.monthIndex &&
									parsed.day === cell.day;
								const isToday =
									today.getFullYear() === cell.year &&
									today.getMonth() === cell.monthIndex &&
									today.getDate() === cell.day;

								return (
									<button
										key={`${cell.year}-${cell.monthIndex}-${cell.day}-${idx}`}
										type="button"
										onClick={() => handleSelectDay(cell)}
										className={`h-8 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center ${
											isSelected
												? "bg-sky-600 text-white font-bold shadow-sm"
												: isToday
													? "bg-sky-50 text-sky-700 border border-sky-300 font-bold"
													: cell.isCurrentMonth
														? "text-slate-700 hover:bg-slate-100"
														: "text-slate-300 hover:bg-slate-50"
										}`}>
										{cell.day}
									</button>
								);
							})}
						</div>

						{/* Bộ chọn giờ:phút (24h) */}
						{mode === "datetime" && (
							<div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
								<div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
									<Clock className="w-3.5 h-3.5 text-sky-600" />
									<span>Thời gian (Giờ : Phút)</span>
								</div>
								<div className="flex items-center gap-1">
									<select
										value={parsed?.hour ?? today.getHours()}
										onChange={(e) =>
											handleTimeChange(
												Number(e.target.value),
												parsed?.minute ?? today.getMinutes(),
											)
										}
										aria-label="Chọn giờ"
										className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 outline-none focus:border-sky-500 cursor-pointer">
										{Array.from({ length: 24 }, (_, h) => (
											<option key={h} value={h}>
												{pad2(h)}
											</option>
										))}
									</select>
									<span className="font-bold text-slate-500">:</span>
									<select
										value={parsed?.minute ?? today.getMinutes()}
										onChange={(e) =>
											handleTimeChange(
												parsed?.hour ?? today.getHours(),
												Number(e.target.value),
											)
										}
										aria-label="Chọn phút"
										className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 outline-none focus:border-sky-500 cursor-pointer">
										{Array.from({ length: 60 }, (_, m) => (
											<option key={m} value={m}>
												{pad2(m)}
											</option>
										))}
									</select>
								</div>
							</div>
						)}

						{/* Footer tiếng Việt */}
						<div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
							<button
								type="button"
								onClick={handlePickToday}
								className="px-2.5 py-1 rounded-lg text-xs font-bold text-sky-600 hover:bg-sky-50 transition-colors cursor-pointer">
								{mode === "datetime" ? "Hiện tại" : "Hôm nay"}
							</button>
							<div className="flex items-center gap-1.5">
								{allowClear && (
									<button
										type="button"
										onClick={() => {
											setInputText("");
											onChange("");
											setIsOpen(false);
										}}
										className="px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer">
										Xóa
									</button>
								)}
								<button
									type="button"
									onClick={() => setIsOpen(false)}
									className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white transition-colors cursor-pointer">
									Xong
								</button>
							</div>
						</div>
					</div>,
					document.body,
				)}
		</div>
	);
}
