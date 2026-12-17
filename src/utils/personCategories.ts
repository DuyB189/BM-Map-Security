import { PersonCategoryNode } from "../types";

export const CATEGORY_PATH_SEPARATOR = " › ";
export const PERSON_CATEGORIES_STORAGE_KEY = "bm_person_categories_v1";
export const MAX_CATEGORY_DEPTH = 2;

export const DEFAULT_PERSON_CATEGORIES: PersonCategoryNode[] = [
	{ id: "cat-matuy", name: "Tội phạm ma túy", parentId: null },
	{ id: "cat-matuy-sudung", name: "Tội phạm sử dụng", parentId: "cat-matuy" },
	{ id: "cat-matuy-muaban", name: "Tội phạm mua bán", parentId: "cat-matuy" },
	{ id: "cat-matuy-tochuc", name: "Tội phạm tổ chức sử dụng", parentId: "cat-matuy" },
	{ id: "cat-tromcap", name: "Trộm cắp tài sản", parentId: null },
	{ id: "cat-cobac", name: "Cờ bạc", parentId: null },
	{ id: "cat-hinhsu", name: "Hình sự", parentId: null },
	{ id: "cat-cuopgiat", name: "Cướp giật tài sản", parentId: null },
	{ id: "cat-gayroi", name: "Gây rối trật tự công cộng", parentId: null },
	{ id: "cat-thuongtich", name: "Cố ý gây thương tích", parentId: null },
	{ id: "cat-nghivan", name: "Đối tượng nghi vấn", parentId: null },
	{ id: "cat-khac", name: "Khác / Chưa phân loại", parentId: null },
];

export function normalizeViSearch(text: string): string {
	return text
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.toLowerCase()
		.trim();
}

export function getCategoryPath(nodeId: string, nodes: PersonCategoryNode[]): string {
	const map = new Map(nodes.map((n) => [n.id, n]));
	const parts: string[] = [];
	const visited = new Set<string>();
	let curr = map.get(nodeId);
	while (curr && !visited.has(curr.id)) {
		visited.add(curr.id);
		parts.unshift(curr.name);
		curr = curr.parentId ? map.get(curr.parentId) : undefined;
	}
	return parts.join(CATEGORY_PATH_SEPARATOR);
}

export function getNodeDepth(nodeId: string, nodes: PersonCategoryNode[]): number {
	const map = new Map(nodes.map((n) => [n.id, n]));
	const visited = new Set<string>();
	let depth = 0;
	let curr = map.get(nodeId);
	while (curr?.parentId && !visited.has(curr.id)) {
		visited.add(curr.id);
		depth += 1;
		curr = map.get(curr.parentId);
	}
	return depth;
}

export function getDescendantIds(nodeId: string, nodes: PersonCategoryNode[]): string[] {
	const result: string[] = [];
	const queue: string[] = [nodeId];
	const visited = new Set<string>([nodeId]);
	while (queue.length > 0) {
		const currentId = queue.shift()!;
		for (const node of nodes) {
			if (node.parentId === currentId && !visited.has(node.id)) {
				visited.add(node.id);
				result.push(node.id);
				queue.push(node.id);
			}
		}
	}
	return result;
}

export function createCategoryId(): string {
	return `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function loadFallbackCategories(): PersonCategoryNode[] {
	try {
		const raw = localStorage.getItem(PERSON_CATEGORIES_STORAGE_KEY);
		if (!raw) return DEFAULT_PERSON_CATEGORIES;
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed) && parsed.length > 0) {
			return parsed;
		}
	} catch {
		// Ignore storage read errors
	}
	return DEFAULT_PERSON_CATEGORIES;
}

export function saveFallbackCategories(nodes: PersonCategoryNode[]): void {
	try {
		localStorage.setItem(PERSON_CATEGORIES_STORAGE_KEY, JSON.stringify(nodes));
	} catch {
		// Ignore storage write errors
	}
}

export interface ParsedPersonCategory {
	parts: string[];
	root: string;
	subPath: string;
	leaf: string;
	full: string;
}

export function parsePersonCategoryPath(loai?: string | null): ParsedPersonCategory {
	const raw = String(loai || "").trim();
	if (!raw) {
		return {
			parts: [],
			root: "Chưa phân loại",
			subPath: "",
			leaf: "Chưa phân loại",
			full: "Chưa phân loại",
		};
	}
	const parts = raw
		.split(/\s*›\s*/)
		.map((p) => p.trim())
		.filter(Boolean);
	if (parts.length === 0) {
		return {
			parts: [],
			root: "Chưa phân loại",
			subPath: "",
			leaf: "Chưa phân loại",
			full: "Chưa phân loại",
		};
	}
	return {
		parts,
		root: parts[0],
		subPath: parts.slice(1).join(CATEGORY_PATH_SEPARATOR),
		leaf: parts[parts.length - 1],
		full: parts.join(CATEGORY_PATH_SEPARATOR),
	};
}

export interface PersonCategoryBranchStat {
	subPath: string;
	fullPath: string;
	count: number;
}

export interface PersonCategoryGroupStat {
	root: string;
	total: number;
	directCount: number;
	branches: PersonCategoryBranchStat[];
}

export function buildPersonCategoryStats(
	items: Array<{ loai?: string | null }>,
): PersonCategoryGroupStat[] {
	const rootMap = new Map<
		string,
		{
			total: number;
			directCount: number;
			branchMap: Map<string, { subPath: string; fullPath: string; count: number }>;
		}
	>();

	for (const item of items) {
		const parsed = parsePersonCategoryPath(item?.loai);
		let entry = rootMap.get(parsed.root);
		if (!entry) {
			entry = { total: 0, directCount: 0, branchMap: new Map() };
			rootMap.set(parsed.root, entry);
		}
		entry.total += 1;
		if (!parsed.subPath) {
			entry.directCount += 1;
		} else {
			const existing = entry.branchMap.get(parsed.subPath);
			if (existing) {
				existing.count += 1;
			} else {
				entry.branchMap.set(parsed.subPath, {
					subPath: parsed.subPath,
					fullPath: parsed.full,
					count: 1,
				});
			}
		}
	}

	return Array.from(rootMap.entries())
		.map(([root, info]) => ({
			root,
			total: info.total,
			directCount: info.directCount,
			branches: Array.from(info.branchMap.values()).sort(
				(a, b) => b.count - a.count || a.subPath.localeCompare(b.subPath, "vi"),
			),
		}))
		.sort((a, b) => b.total - a.total || a.root.localeCompare(b.root, "vi"));
}

export function matchesPersonCategoryFilter(
	itemLoai: string | undefined | null,
	filterValue: string,
): boolean {
	if (!filterValue) return true;
	const parsed = parsePersonCategoryPath(itemLoai);
	if (parsed.full === filterValue) return true;
	return parsed.full.startsWith(`${filterValue}${CATEGORY_PATH_SEPARATOR}`);
}
