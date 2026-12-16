const pad2 = (n: number): string => String(n).padStart(2, "0");

const formatDateObj = (d: Date, includeTime: boolean): string => {
	const day = pad2(d.getDate());
	const month = pad2(d.getMonth() + 1);
	const year = d.getFullYear();
	if (!includeTime) return `${day}/${month}/${year}`;
	const hours = pad2(d.getHours());
	const minutes = pad2(d.getMinutes());
	return `${day}/${month}/${year} ${hours}:${minutes}`;
};

/**
 * Chuẩn hóa hiển thị ngày tháng theo định dạng:
 * - Có giờ: "DD/MM/YYYY HH:mm"
 * - Chỉ có ngày: "DD/MM/YYYY"
 * Bảo toàn chuỗi gốc nếu không thể parse (ví dụ chỉ nhập năm sinh "1985").
 */
export const formatDate = (input?: string | number | Date | null): string => {
	if (input === undefined || input === null) return "";
	if (input instanceof Date) {
		return isNaN(input.getTime()) ? "" : formatDateObj(input, true);
	}

	const raw = String(input).trim();
	if (!raw) return "";

	try {
		// 1. ISO có timezone (vd: 2026-12-16T08:30:00.000Z hoặc +07:00) -> quy đổi sang giờ nội bộ
		if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) && raw.includes("T")) {
			const dt = new Date(raw);
			if (!isNaN(dt.getTime())) {
				return formatDateObj(dt, true);
			}
		}

		// 2. ISO nội bộ: YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm(:ss) / YYYY-MM-DD HH:mm(:ss)
		const isoMatch = raw.match(
			/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/,
		);
		if (isoMatch) {
			const [, y, m, d, hh, mm] = isoMatch;
			const datePart = `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
			if (hh !== undefined && mm !== undefined) {
				return `${datePart} ${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
			}
			return datePart;
		}

		// 3. DD/MM/YYYY hoặc DD-MM-YYYY (có thể kèm HH:mm(:ss) phía sau)
		const vnDateFirst = raw.match(
			/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[\s-]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/,
		);
		if (vnDateFirst) {
			const [, d, m, y, hh, mm] = vnDateFirst;
			const datePart = `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
			if (hh !== undefined && mm !== undefined) {
				return `${datePart} ${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
			}
			return datePart;
		}

		// 4. HH:mm(:ss) DD/MM/YYYY hoặc HH:mm - DD/MM/YYYY
		const vnTimeFirst = raw.match(
			/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?[\s-]+(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/,
		);
		if (vnTimeFirst) {
			const [, hh, mm, , d, m, y] = vnTimeFirst;
			return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y} ${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
		}

		// 5. Fallback Date object
		const hasTime = raw.includes(":");
		const parsed = new Date(raw);
		if (!isNaN(parsed.getTime())) {
			return formatDateObj(parsed, hasTime);
		}
		return raw;
	} catch {
		return raw;
	}
};

/**
 * Định dạng timestamp hệ thống theo chuẩn "DD/MM/YYYY HH:mm".
 * Nếu input chỉ có ngày hoặc không parse được giờ thì fallback về formatDate(input) hoặc fallback.
 */
export const formatDateTime = (
	input?: string | number | Date | null,
	fallback = "",
): string => {
	if (input === undefined || input === null) return fallback;
	if (input instanceof Date) {
		return isNaN(input.getTime()) ? fallback : formatDateObj(input, true);
	}
	const raw = String(input).trim();
	if (!raw) return fallback;

	const formatted = formatDate(raw);
	if (formatted) return formatted;
	const parsed = new Date(raw);
	if (!isNaN(parsed.getTime())) {
		return formatDateObj(parsed, true);
	}
	return fallback || raw;
};

/**
 * Định dạng chỉ lấy phần ngày "DD/MM/YYYY" (hoặc chuỗi gốc nếu không parse được).
 */
export const formatDateOnly = (input?: string | number | Date | null): string => {
	const formatted = formatDate(input);
	if (!formatted) return "";
	const match = formatted.match(/^(\d{2}\/\d{2}\/\d{4})/);
	return match ? match[1] : formatted;
};
