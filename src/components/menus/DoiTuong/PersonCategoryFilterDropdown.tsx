import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
	Check,
	ChevronDown,
	ChevronRight,
	CornerDownRight,
	Search,
	X,
} from "lucide-react";
import { usePersonCategories } from "../../../contexts/PersonCategoryContext";
import { PersonCategoryNode } from "../../../types";
import {
	getCategoryPath,
	matchesPersonCategoryFilter,
	normalizeViSearch,
	parsePersonCategoryPath,
} from "../../../utils/personCategories";

interface PersonCategoryFilterDropdownProps {
	value: string;
	onChange: (value: string) => void;
	items: Array<{ loai?: string | null }>;
}

interface TreeNode extends PersonCategoryNode {
	fullPath: string;
	count: number;
	children: TreeNode[];
}

export default function PersonCategoryFilterDropdown({
	value,
	onChange,
	items,
}: PersonCategoryFilterDropdownProps) {
	const { categories } = usePersonCategories();
	const [isOpen, setIsOpen] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
		return new Set(categories.filter((c) => !c.parentId).map((c) => c.id));
	});
	const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

	const triggerRef = useRef<HTMLButtonElement | null>(null);
	const portalRef = useRef<HTMLDivElement | null>(null);
	const searchInputRef = useRef<HTMLInputElement | null>(null);

	// Keep root nodes expanded by default when categories change
	useEffect(() => {
		setExpandedIds((prev) => {
			const next = new Set(prev);
			for (const c of categories) {
				if (!c.parentId) next.add(c.id);
			}
			return next;
		});
	}, [categories]);

	// Build tree with live counts + collect any extra/legacy paths not in configured categories
	const { treeRoots, legacyPaths } = useMemo(() => {
		const childrenByParent = new Map<string | null, PersonCategoryNode[]>();
		for (const node of categories) {
			const key = node.parentId ?? null;
			const list = childrenByParent.get(key) ?? [];
			list.push(node);
			childrenByParent.set(key, list);
		}

		const knownFullPaths = new Set<string>();
		const buildSubtree = (node: PersonCategoryNode): TreeNode => {
			const fullPath = getCategoryPath(node.id, categories);
			knownFullPaths.add(fullPath);
			const rawChildren = childrenByParent.get(node.id) ?? [];
			const children = rawChildren.map(buildSubtree);
			const count = items.reduce(
				(acc, item) => (matchesPersonCategoryFilter(item.loai, fullPath) ? acc + 1 : acc),
				0,
			);
			return {
				...node,
				fullPath,
				count,
				children,
			};
		};

		const roots = (childrenByParent.get(null) ?? []).map(buildSubtree);

		const extraMap = new Map<string, number>();
		for (const item of items) {
			const parsed = parsePersonCategoryPath(item.loai);
			if (parsed.full && !knownFullPaths.has(parsed.full)) {
				extraMap.set(parsed.full, (extraMap.get(parsed.full) ?? 0) + 1);
			}
		}
		const extras = Array.from(extraMap.entries())
			.map(([fullPath, count]) => ({ fullPath, count }))
			.sort((a, b) => b.count - a.count || a.fullPath.localeCompare(b.fullPath, "vi"));

		return { treeRoots: roots, legacyPaths: extras };
	}, [categories, items]);

	const normalizedQuery = normalizeViSearch(searchQuery);

	const filteredTree = useMemo(() => {
		if (!normalizedQuery) return treeRoots;
		const filterNode = (node: TreeNode): TreeNode | null => {
			const selfMatch =
				normalizeViSearch(node.name).includes(normalizedQuery) ||
				normalizeViSearch(node.fullPath).includes(normalizedQuery);
			const matchedChildren = node.children
				.map(filterNode)
				.filter((n): n is TreeNode => n !== null);
			if (selfMatch || matchedChildren.length > 0) {
				return {
					...node,
					children: selfMatch && matchedChildren.length === 0 ? node.children : matchedChildren,
				};
			}
			return null;
		};
		return treeRoots.map(filterNode).filter((n): n is TreeNode => n !== null);
	}, [treeRoots, normalizedQuery]);

	const filteredLegacy = useMemo(() => {
		if (!normalizedQuery) return legacyPaths;
		return legacyPaths.filter((l) =>
			normalizeViSearch(l.fullPath).includes(normalizedQuery),
		);
	}, [legacyPaths, normalizedQuery]);

	// Position portal dropdown
	useEffect(() => {
		if (!isOpen) return;
		const updatePos = () => {
			const el = triggerRef.current;
			if (!el) return;
			const rect = el.getBoundingClientRect();
			const width = Math.max(rect.width, 340);
			const maxH = 380;
			const spaceBelow = window.innerHeight - rect.bottom - 12;
			const spaceAbove = rect.top - 12;
			const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
			const left = Math.min(rect.left, window.innerWidth - width - 12);

			setDropdownStyle({
				position: "fixed",
				left: Math.max(12, left),
				width: Math.min(width, window.innerWidth - 24),
				...(openUp
					? { bottom: window.innerHeight - rect.top + 6, maxHeight: Math.min(maxH, spaceAbove) }
					: { top: rect.bottom + 6, maxHeight: Math.min(maxH, spaceBelow) }),
				zIndex: 4500,
			});
		};
		updatePos();
		window.addEventListener("resize", updatePos);
		window.addEventListener("scroll", updatePos, true);
		return () => {
			window.removeEventListener("resize", updatePos);
			window.removeEventListener("scroll", updatePos, true);
		};
	}, [isOpen]);

	// Focus search input on open & handle outside click / Escape
	useEffect(() => {
		if (!isOpen) return;
		const t = window.setTimeout(() => searchInputRef.current?.focus(), 20);
		const onMouseDown = (e: MouseEvent) => {
			const target = e.target as Node;
			if (
				triggerRef.current?.contains(target) ||
				portalRef.current?.contains(target)
			) {
				return;
			}
			setIsOpen(false);
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				setIsOpen(false);
			}
		};
		document.addEventListener("mousedown", onMouseDown);
		document.addEventListener("keydown", onKeyDown, true);
		return () => {
			window.clearTimeout(t);
			document.removeEventListener("mousedown", onMouseDown);
			document.removeEventListener("keydown", onKeyDown, true);
		};
	}, [isOpen]);

	const toggleExpand = (id: string, e: React.MouseEvent) => {
		e.stopPropagation();
		setExpandedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const handleSelect = (val: string) => {
		onChange(val);
		setIsOpen(false);
	};

	const renderTreeNode = (node: TreeNode, depth = 0) => {
		const hasChildren = node.children.length > 0;
		const isExpanded = normalizedQuery ? true : expandedIds.has(node.id);
		const isSelected = value === node.fullPath;

		return (
			<div key={node.id}>
				<div
					onClick={() => handleSelect(node.fullPath)}
					style={{ paddingLeft: `${depth * 18 + 10}px` }}
					className={`flex items-center justify-between gap-2 pr-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
						isSelected
							? "bg-sky-50 text-sky-700 font-bold"
							: "text-slate-700 hover:bg-slate-50 font-medium"
					}`}>
					<div className="flex items-center gap-1.5 min-w-0 flex-1">
						{hasChildren ? (
							<button
								type="button"
								onClick={(e) => toggleExpand(node.id, e)}
								className="p-0.5 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
								title={isExpanded ? "Thu gọn" : "Mở rộng"}>
								{isExpanded ? (
									<ChevronDown className="w-3.5 h-3.5" />
								) : (
									<ChevronRight className="w-3.5 h-3.5" />
								)}
							</button>
						) : depth > 0 ? (
							<CornerDownRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
						) : (
							<span className="w-4 shrink-0" />
						)}
						<span className="truncate" title={node.fullPath}>
							{node.name}
						</span>
					</div>

					<div className="flex items-center gap-1.5 shrink-0">
						<span
							className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
								node.count > 0
									? "bg-sky-50 text-sky-700 border border-sky-200/70"
									: "bg-slate-100 text-slate-400"
							}`}>
							{node.count}
						</span>
						{isSelected && <Check className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
					</div>
				</div>

				{hasChildren && isExpanded && (
					<div className="space-y-0.5">
						{node.children.map((child) => renderTreeNode(child, depth + 1))}
					</div>
				)}
			</div>
		);
	};

	return (
		<>
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setIsOpen((o) => !o)}
				className={`inline-flex items-center justify-between gap-2 bg-slate-50 border rounded-xl px-3 py-2 text-xs font-semibold outline-none transition-colors cursor-pointer max-w-[260px] ${
					isOpen
						? "border-sky-500 ring-2 ring-sky-500/15 bg-white"
						: value
							? "border-sky-300 bg-sky-50/40 text-sky-700"
							: "border-slate-200 text-slate-700 hover:border-sky-300"
				}`}
				title={value || "Lọc theo nhóm đối tượng chính"}>
				<span className="truncate">
					{value || "Tất cả nhóm đối tượng"}
				</span>
				<span className="flex items-center gap-1 shrink-0">
					{value && (
						<span
							role="button"
							tabIndex={-1}
							onClick={(e) => {
								e.stopPropagation();
								onChange("");
							}}
							className="p-0.5 rounded hover:bg-sky-100 text-sky-600 cursor-pointer"
							title="Bỏ lọc nhóm đối tượng">
							<X className="w-3 h-3" />
						</span>
					)}
					<ChevronDown
						className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
							isOpen ? "rotate-180 text-sky-600" : ""
						}`}
					/>
				</span>
			</button>

			{isOpen &&
				createPortal(
					<div
						ref={portalRef}
						style={dropdownStyle}
						className="bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
						{/* Search input */}
						<div className="p-2.5 border-b border-slate-100 bg-slate-50/60">
							<div className="relative">
								<Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
								<input
									ref={searchInputRef}
									type="text"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Gõ tên nhóm hoặc nhánh con..."
									className="w-full bg-white border border-slate-200 rounded-xl py-1.5 pl-8 pr-7 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
								/>
								{searchQuery && (
									<button
										type="button"
										onClick={() => setSearchQuery("")}
										className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
										<X className="w-3.5 h-3.5" />
									</button>
								)}
							</div>
						</div>

						{/* Tree list */}
						<div className="p-2 overflow-y-auto custom-scrollbar flex-1 space-y-0.5">
							{!normalizedQuery && (
								<div
									onClick={() => handleSelect("")}
									className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
										!value
											? "bg-sky-50 text-sky-700 font-bold"
											: "text-slate-700 hover:bg-slate-50 font-semibold"
									}`}>
									<span>Tất cả nhóm đối tượng</span>
									<div className="flex items-center gap-1.5">
										<span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-600">
											{items.length}
										</span>
										{!value && <Check className="w-3.5 h-3.5 text-sky-600" />}
									</div>
								</div>
							)}

							{filteredTree.map((root) => renderTreeNode(root, 0))}

							{filteredLegacy.length > 0 && (
								<div className="pt-2 mt-2 border-t border-slate-100 space-y-0.5">
									<div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
										Khác trong dữ liệu
									</div>
									{filteredLegacy.map((leg) => {
										const isSelected = value === leg.fullPath;
										return (
											<div
												key={leg.fullPath}
												onClick={() => handleSelect(leg.fullPath)}
												className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
													isSelected
														? "bg-sky-50 text-sky-700 font-bold"
														: "text-slate-700 hover:bg-slate-50 font-medium"
												}`}>
												<span className="truncate">{leg.fullPath}</span>
												<div className="flex items-center gap-1.5 shrink-0">
													<span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-sky-50 text-sky-700 border border-sky-200/70">
														{leg.count}
													</span>
													{isSelected && (
														<Check className="w-3.5 h-3.5 text-sky-600" />
													)}
												</div>
											</div>
										);
									})}
								</div>
							)}

							{filteredTree.length === 0 && filteredLegacy.length === 0 && (
								<div className="py-6 text-center text-xs text-slate-400">
									Không tìm thấy nhóm đối tượng phù hợp
								</div>
							)}
						</div>
					</div>,
					document.body,
				)}
		</>
	);
}
