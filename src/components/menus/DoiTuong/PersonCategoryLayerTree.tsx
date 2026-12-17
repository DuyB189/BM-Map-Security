import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Eye, EyeOff, Search, X } from "lucide-react";
import { usePersonCategories } from "../../../contexts/PersonCategoryContext";
import { PersonCategoryNode } from "../../../types";
import {
	CATEGORY_PATH_SEPARATOR,
	getCategoryPath,
	matchesPersonCategoryFilter,
	normalizeViSearch,
	parsePersonCategoryPath,
} from "../../../utils/personCategories";

interface PersonCategoryLayerTreeProps {
	items: Array<{ loai?: string | null }>;
	isLayerHidden: boolean;
	visibleCategories: string[] | null;
	onChangeVisibility: (nextVisible: string[] | null, nextLayerHidden: boolean) => void;
}

interface TreeNode extends PersonCategoryNode {
	fullPath: string;
	count: number;
	subtreePaths: string[];
	children: TreeNode[];
}

type NodeVisibilityState = "all" | "partial" | "none";

export default function PersonCategoryLayerTree({
	items,
	isLayerHidden,
	visibleCategories,
	onChangeVisibility,
}: PersonCategoryLayerTreeProps) {
	const { categories } = usePersonCategories();
	const [searchQuery, setSearchQuery] = useState("");
	const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
		return new Set(categories.filter((c) => !c.parentId).map((c) => c.id));
	});

	useEffect(() => {
		setExpandedIds((prev) => {
			const next = new Set(prev);
			for (const c of categories) {
				if (!c.parentId) next.add(c.id);
			}
			return next;
		});
	}, [categories]);

	const { treeRoots, legacyPaths, allPaths } = useMemo(() => {
		const childrenByParent = new Map<string | null, PersonCategoryNode[]>();
		for (const node of categories) {
			const key = node.parentId ?? null;
			const list = childrenByParent.get(key) ?? [];
			list.push(node);
			childrenByParent.set(key, list);
		}

		const knownFullPaths = new Set<string>();
		const collectPathsRecursive = (node: PersonCategoryNode): string[] => {
			const fullPath = getCategoryPath(node.id, categories);
			knownFullPaths.add(fullPath);
			const children = childrenByParent.get(node.id) ?? [];
			const paths = [fullPath];
			for (const child of children) {
				paths.push(...collectPathsRecursive(child));
			}
			return paths;
		};

		for (const root of childrenByParent.get(null) ?? []) {
			collectPathsRecursive(root);
		}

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

		const buildSubtree = (node: PersonCategoryNode): TreeNode => {
			const fullPath = getCategoryPath(node.id, categories);
			const rawChildren = childrenByParent.get(node.id) ?? [];
			const children = rawChildren.map(buildSubtree);
			const count = items.reduce(
				(acc, item) => (matchesPersonCategoryFilter(item.loai, fullPath) ? acc + 1 : acc),
				0,
			);
			const childSubtreePaths = children.flatMap((c) => c.subtreePaths);
			const legacyUnderNode = extras
				.filter((e) => e.fullPath.startsWith(`${fullPath}${CATEGORY_PATH_SEPARATOR}`))
				.map((e) => e.fullPath);

			const subtreePaths = Array.from(
				new Set([fullPath, ...childSubtreePaths, ...legacyUnderNode]),
			);

			return {
				...node,
				fullPath,
				count,
				subtreePaths,
				children,
			};
		};

		const roots = (childrenByParent.get(null) ?? []).map(buildSubtree);
		const combinedAllPaths = Array.from(
			new Set([...knownFullPaths, ...extras.map((e) => e.fullPath)]),
		);

		return { treeRoots: roots, legacyPaths: extras, allPaths: combinedAllPaths };
	}, [categories, items]);

	const activeSet = useMemo(() => {
		if (isLayerHidden) return new Set<string>();
		if (visibleCategories === null) return new Set<string>(allPaths);
		return new Set<string>(visibleCategories);
	}, [isLayerHidden, visibleCategories, allPaths]);

	const getNodeState = (subtreePaths: string[]): NodeVisibilityState => {
		if (subtreePaths.length === 0) return "none";
		const activeCount = subtreePaths.filter((p) => activeSet.has(p)).length;
		if (activeCount === 0) return "none";
		if (activeCount === subtreePaths.length) return "all";
		return "partial";
	};

	const handleTogglePaths = (paths: string[], currentState: NodeVisibilityState) => {
		const nextSet = new Set<string>(activeSet);
		if (currentState === "all") {
			for (const p of paths) nextSet.delete(p);
		} else {
			for (const p of paths) nextSet.add(p);
		}

		if (nextSet.size === 0) {
			onChangeVisibility(null, true);
		} else if (allPaths.length > 0 && allPaths.every((p) => nextSet.has(p))) {
			onChangeVisibility(null, false);
		} else {
			onChangeVisibility(Array.from(nextSet), false);
		}
	};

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

	const toggleExpand = (id: string, e: React.MouseEvent) => {
		e.stopPropagation();
		setExpandedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const statusText = useMemo(() => {
		if (isLayerHidden || activeSet.size === 0) return "Đang ẩn tất cả";
		if (visibleCategories === null || (allPaths.length > 0 && allPaths.every((p) => activeSet.has(p)))) {
			return "Đang hiện: Tất cả";
		}
		return `Đang chọn ${activeSet.size} mục`;
	}, [isLayerHidden, activeSet, visibleCategories, allPaths]);

	const renderEyeButton = (state: NodeVisibilityState, onClick: (e: React.MouseEvent) => void) => {
		if (state === "all") {
			return (
				<button
					type="button"
					onClick={onClick}
					className="w-7 h-7 rounded-lg border bg-sky-50 border-sky-200/80 text-sky-600 hover:bg-sky-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
					title="Đang hiện — bấm để ẩn">
					<Eye className="w-3.5 h-3.5" />
				</button>
			);
		}
		if (state === "partial") {
			return (
				<button
					type="button"
					onClick={onClick}
					className="w-7 h-7 rounded-lg border bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
					title="Đang hiện một phần — bấm để hiện tất cả nhánh con">
					<Eye className="w-3.5 h-3.5" />
				</button>
			);
		}
		return (
			<button
				type="button"
				onClick={onClick}
				className="w-7 h-7 rounded-lg border bg-white border-slate-200 text-slate-300 hover:text-slate-600 hover:border-slate-300 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
				title="Đang ẩn — bấm để hiện">
				<EyeOff className="w-3.5 h-3.5" />
			</button>
		);
	};

	const renderTreeNode = (node: TreeNode, isChild = false) => {
		const hasChildren = node.children.length > 0;
		const isExpanded = normalizedQuery ? true : expandedIds.has(node.id);
		const state = getNodeState(node.subtreePaths);
		const isDimmed = state === "none";

		return (
			<div key={node.id}>
				<div
					onClick={() => handleTogglePaths(node.subtreePaths, state)}
					className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg cursor-pointer transition-colors hover:bg-slate-50 ${
						isChild ? "min-h-[34px] text-[12.5px]" : "min-h-[36px] text-[13px]"
					}`}>
					<div className="flex items-center gap-1.5 min-w-0 flex-1">
						{hasChildren ? (
							<button
								type="button"
								onClick={(e) => toggleExpand(node.id, e)}
								className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0 cursor-pointer"
								title={isExpanded ? "Thu gọn" : "Mở rộng"}>
								{isExpanded ? (
									<ChevronDown className="w-3.5 h-3.5" />
								) : (
									<ChevronRight className="w-3.5 h-3.5" />
								)}
							</button>
						) : (
							<span className="w-5 h-5 flex items-center justify-center shrink-0">
								<span
									className={`w-1.5 h-1.5 rounded-full ${
										isDimmed ? "bg-slate-300" : "bg-sky-500"
									}`}
								/>
							</span>
						)}
						<span
							className={`truncate ${
								isDimmed
									? "font-medium text-slate-400"
									: isChild
										? "font-medium text-slate-700"
										: "font-semibold text-slate-800"
							}`}
							title={node.fullPath}>
							{node.name}
						</span>
					</div>

					<div className="flex items-center gap-1.5 shrink-0">
						<span
							className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold ${
								node.count > 0 && !isDimmed
									? "bg-slate-100 text-slate-700"
									: "bg-slate-50 text-slate-400"
							}`}>
							{node.count.toLocaleString("vi-VN")}
						</span>
						{renderEyeButton(state, (e) => {
							e.stopPropagation();
							handleTogglePaths(node.subtreePaths, state);
						})}
					</div>
				</div>

				{hasChildren && isExpanded && (
					<div className="ml-3.5 pl-2.5 border-l border-slate-200/90 space-y-0.5 my-0.5">
						{node.children.map((child) => renderTreeNode(child, true))}
					</div>
				)}
			</div>
		);
	};

	return (
		<div
			onClick={(e) => e.stopPropagation()}
			className="border-t border-slate-100 bg-white">
			{/* Top search + quick actions */}
			<div className="px-2.5 pt-2.5 pb-2 border-b border-slate-100 bg-slate-50/50 space-y-2">
				<div className="relative">
					<Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
					<input
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Tìm nhóm đối tượng..."
						className="w-full bg-white border border-slate-200 focus:border-sky-500 rounded-lg py-1.5 pl-8 pr-7 text-[12.5px] text-slate-800 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-500/15 transition-all"
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={() => setSearchQuery("")}
							className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
							title="Xóa tìm kiếm">
							<X className="w-3.5 h-3.5" />
						</button>
					)}
				</div>

				<div className="flex items-center justify-between gap-2 px-0.5 text-[11px]">
					<span className="font-semibold text-slate-600 truncate">{statusText}</span>
					<div className="flex items-center gap-2.5 shrink-0">
						<button
							type="button"
							onClick={() => onChangeVisibility(null, false)}
							className="font-bold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer">
							Hiện hết
						</button>
						<span className="text-slate-300">|</span>
						<button
							type="button"
							onClick={() => onChangeVisibility(null, true)}
							className="font-bold text-slate-500 hover:text-rose-600 hover:underline cursor-pointer">
							Ẩn hết
						</button>
					</div>
				</div>
			</div>

			{/* Fixed-height scrollable tree */}
			<div className="h-[230px] overflow-y-auto custom-scrollbar px-2 py-1.5 bg-white space-y-0.5">
				{filteredTree.length === 0 && filteredLegacy.length === 0 ? (
					<div className="h-full flex flex-col items-center justify-center text-center px-3 gap-2">
						<span className="text-xs text-slate-500 font-medium">
							Không tìm thấy nhóm phù hợp
						</span>
						{searchQuery && (
							<button
								type="button"
								onClick={() => setSearchQuery("")}
								className="text-xs font-bold text-sky-600 hover:underline cursor-pointer">
								Xóa tìm kiếm
							</button>
						)}
					</div>
				) : (
					<>
						{filteredTree.map((root) => renderTreeNode(root, false))}

						{filteredLegacy.length > 0 && (
							<div className="pt-1.5 mt-1.5 border-t border-slate-100 space-y-0.5">
								<div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
									Khác trong dữ liệu
								</div>
								{filteredLegacy.map((item) => {
									const state = getNodeState([item.fullPath]);
									const isDimmed = state === "none";
									return (
										<div
											key={item.fullPath}
											onClick={() => handleTogglePaths([item.fullPath], state)}
											className="flex items-center justify-between gap-2 px-2 py-1 min-h-[34px] rounded-lg text-[12.5px] cursor-pointer transition-colors hover:bg-slate-50">
											<div className="flex items-center gap-1.5 min-w-0 flex-1">
												<span className="w-5 h-5 flex items-center justify-center shrink-0">
													<span
														className={`w-1.5 h-1.5 rounded-full ${
															isDimmed ? "bg-slate-300" : "bg-sky-500"
														}`}
													/>
												</span>
												<span
													className={`truncate ${
														isDimmed
															? "font-medium text-slate-400"
															: "font-medium text-slate-700"
													}`}
													title={item.fullPath}>
													{item.fullPath}
												</span>
											</div>
											<div className="flex items-center gap-1.5 shrink-0">
												<span
													className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold ${
														!isDimmed
															? "bg-slate-100 text-slate-700"
															: "bg-slate-50 text-slate-400"
													}`}>
													{item.count.toLocaleString("vi-VN")}
												</span>
												{renderEyeButton(state, (e) => {
													e.stopPropagation();
													handleTogglePaths([item.fullPath], state);
												})}
											</div>
										</div>
									);
								})}
							</div>
						)}
					</>
				)}
			</div>
		</div>
	);
}
