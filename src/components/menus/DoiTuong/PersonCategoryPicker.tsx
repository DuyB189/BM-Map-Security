import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
	Check,
	ChevronDown,
	ChevronRight,
	CornerDownRight,
	FolderPlus,
	Pencil,
	Plus,
	RotateCcw,
	Search,
	Trash2,
	X,
} from "lucide-react";
import { usePersonCategories } from "../../../contexts/PersonCategoryContext";
import { PersonCategoryNode } from "../../../types";
import {
	CATEGORY_PATH_SEPARATOR,
	createCategoryId,
	DEFAULT_PERSON_CATEGORIES,
	getCategoryPath,
	getDescendantIds,
	getNodeDepth,
	MAX_CATEGORY_DEPTH,
	normalizeViSearch,
} from "../../../utils/personCategories";
import { appConfirm } from "../../AppConfirmModal";

interface PersonCategoryPickerProps {
	value: string;
	onChange: (val: string) => void;
	placeholder?: string;
	compact?: boolean;
}

export default function PersonCategoryPicker({
	value,
	onChange,
	placeholder = "-- Chọn phân loại chính --",
	compact = false,
}: PersonCategoryPickerProps) {
	const { categories, setCategories } = usePersonCategories();

	const [isOpen, setIsOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
		const initial = new Set<string>();
		for (const c of categories) {
			if (c.parentId === null) initial.add(c.id);
		}
		return initial;
	});

	// Inline states
	const [addingChildForId, setAddingChildForId] = useState<string | null>(null);
	const [newChildName, setNewChildName] = useState("");
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editingName, setEditingName] = useState("");
	const [newRootName, setNewRootName] = useState("");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [highlightedId, setHighlightedId] = useState<string | null>(null);

	const triggerRef = useRef<HTMLButtonElement | null>(null);
	const dropdownRef = useRef<HTMLDivElement | null>(null);
	const searchInputRef = useRef<HTMLInputElement | null>(null);
	const isConfirmingRef = useRef(false);

	const [dropdownPos, setDropdownPos] = useState<{
		top: number;
		left: number;
		width: number;
		maxHeight: number;
	}>({ top: 0, left: 0, width: 420, maxHeight: 420 });

	// Keep newly added parent nodes expanded
	useEffect(() => {
		setExpandedIds((prev) => {
			const next = new Set(prev);
			for (const c of categories) {
				if (categories.some((child) => child.parentId === c.id)) {
					next.add(c.id);
				}
			}
			return next;
		});
	}, [categories]);

	const updatePosition = () => {
		if (!triggerRef.current) return;
		const rect = triggerRef.current.getBoundingClientRect();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const width = Math.min(Math.max(rect.width, 460), vw - 24);
		const left = Math.max(12, Math.min(rect.left, vw - width - 12));

		const spaceBelow = vh - rect.bottom - 12;
		const spaceAbove = rect.top - 12;
		const preferBelow = spaceBelow >= 300 || spaceBelow >= spaceAbove;

		const maxHeight = Math.max(
			240,
			Math.min(460, preferBelow ? spaceBelow - 8 : spaceAbove - 8),
		);
		const top = preferBelow ? rect.bottom + 6 : Math.max(12, rect.top - maxHeight - 6);

		setDropdownPos({ top, left, width, maxHeight });
	};

	useEffect(() => {
		if (!isOpen) return;
		updatePosition();
		const t = setTimeout(() => searchInputRef.current?.focus(), 30);

		const onResize = () => updatePosition();
		const onScroll = (e: Event) => {
			if (dropdownRef.current && dropdownRef.current.contains(e.target as Node)) {
				return;
			}
			updatePosition();
		};
		const onMouseDown = (e: MouseEvent) => {
			if (isConfirmingRef.current) return;
			const target = e.target as Node;
			if (triggerRef.current?.contains(target) || dropdownRef.current?.contains(target)) {
				return;
			}
			setIsOpen(false);
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (isConfirmingRef.current) return;
			if (e.key === "Escape") {
				setIsOpen(false);
			}
		};

		window.addEventListener("resize", onResize);
		window.addEventListener("scroll", onScroll, true);
		document.addEventListener("mousedown", onMouseDown);
		window.addEventListener("keydown", onKeyDown);

		return () => {
			clearTimeout(t);
			window.removeEventListener("resize", onResize);
			window.removeEventListener("scroll", onScroll, true);
			document.removeEventListener("mousedown", onMouseDown);
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [isOpen]);

	const childrenByParent = useMemo(() => {
		const map = new Map<string | null, PersonCategoryNode[]>();
		for (const node of categories) {
			const key = node.parentId ?? null;
			const list = map.get(key) || [];
			list.push(node);
			map.set(key, list);
		}
		return map;
	}, [categories]);

	const normalizedSearch = normalizeViSearch(search);

	// Determine visible node IDs when searching
	const { visibleIds, autoExpandIds } = useMemo(() => {
		if (!normalizedSearch) {
			return {
				visibleIds: null as Set<string> | null,
				autoExpandIds: new Set<string>(),
			};
		}
		const visible = new Set<string>();
		const expand = new Set<string>();
		const byId = new Map<string, PersonCategoryNode>(categories.map((c) => [c.id, c]));

		for (const node of categories) {
			if (normalizeViSearch(node.name).includes(normalizedSearch)) {
				visible.add(node.id);
				// Add all ancestors
				let curr: PersonCategoryNode | undefined = node.parentId
					? byId.get(node.parentId)
					: undefined;
				const visited = new Set<string>();
				while (curr && !visited.has(curr.id)) {
					visited.add(curr.id);
					visible.add(curr.id);
					expand.add(curr.id);
					curr = curr.parentId ? byId.get(curr.parentId) : undefined;
				}
				// Add all descendants
				for (const descId of getDescendantIds(node.id, categories)) {
					visible.add(descId);
				}
				if (categories.some((c) => c.parentId === node.id)) {
					expand.add(node.id);
				}
			}
		}
		return { visibleIds: visible, autoExpandIds: expand };
	}, [categories, normalizedSearch]);

	const hasExactSearchMatch = useMemo(() => {
		if (!normalizedSearch) return true;
		return categories.some((c) => normalizeViSearch(c.name) === normalizedSearch);
	}, [categories, normalizedSearch]);

	const toggleExpand = (id: string, e: React.MouseEvent) => {
		e.stopPropagation();
		setExpandedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const handleSelectNode = (nodeId: string) => {
		const path = getCategoryPath(nodeId, categories);
		onChange(path);
		setIsOpen(false);
		setErrorMsg(null);
	};

	const isDuplicateSibling = (name: string, parentId: string | null, excludeId?: string) => {
		const norm = normalizeViSearch(name);
		return categories.some(
			(c) =>
				c.id !== excludeId &&
				(c.parentId ?? null) === parentId &&
				normalizeViSearch(c.name) === norm,
		);
	};

	const handleAddRoot = (selectAfter = false, customName?: string) => {
		const raw = (customName ?? newRootName).trim();
		if (!raw) {
			setErrorMsg("Vui lòng nhập tên nhóm đối tượng.");
			return;
		}
		if (isDuplicateSibling(raw, null)) {
			setErrorMsg(`Nhóm "${raw}" đã tồn tại.`);
			return;
		}
		const newNode: PersonCategoryNode = {
			id: createCategoryId(),
			name: raw,
			parentId: null,
		};
		const next = [...categories, newNode];
		setCategories(next);
		setNewRootName("");
		setErrorMsg(null);
		setHighlightedId(newNode.id);
		setTimeout(() => setHighlightedId(null), 1600);
		if (selectAfter) {
			onChange(raw);
			setSearch("");
			setIsOpen(false);
		}
	};

	const handleAddChild = (parentId: string) => {
		const raw = newChildName.trim();
		if (!raw) {
			setErrorMsg("Vui lòng nhập tên nhánh con.");
			return;
		}
		if (isDuplicateSibling(raw, parentId)) {
			setErrorMsg(`Nhánh con "${raw}" đã tồn tại trong nhóm này.`);
			return;
		}
		const newNode: PersonCategoryNode = {
			id: createCategoryId(),
			name: raw,
			parentId,
		};
		const next = [...categories, newNode];
		setCategories(next);
		setExpandedIds((prev) => new Set(prev).add(parentId));
		setAddingChildForId(null);
		setNewChildName("");
		setErrorMsg(null);
		setHighlightedId(newNode.id);
		setTimeout(() => setHighlightedId(null), 1600);
	};

	const handleSaveRename = (node: PersonCategoryNode) => {
		const raw = editingName.trim();
		if (!raw) {
			setErrorMsg("Tên nhóm không được để trống.");
			return;
		}
		if (isDuplicateSibling(raw, node.parentId ?? null, node.id)) {
			setErrorMsg(`Tên "${raw}" đã tồn tại ở cùng cấp.`);
			return;
		}
		const oldPath = getCategoryPath(node.id, categories);
		const next = categories.map((c) => (c.id === node.id ? { ...c, name: raw } : c));
		const newPath = getCategoryPath(node.id, next);
		setCategories(next);

		if (value === oldPath) {
			onChange(newPath);
		} else if (value.startsWith(oldPath + CATEGORY_PATH_SEPARATOR)) {
			onChange(newPath + value.slice(oldPath.length));
		}

		setEditingId(null);
		setEditingName("");
		setErrorMsg(null);
	};

	const handleDeleteNode = async (node: PersonCategoryNode) => {
		const descendants = getDescendantIds(node.id, categories);
		const oldPath = getCategoryPath(node.id, categories);
		const msg =
			descendants.length > 0
				? `Bạn có chắc chắn muốn xóa nhóm "${node.name}" và ${descendants.length} nhánh con bên trong?`
				: `Bạn có chắc chắn muốn xóa nhóm "${node.name}"?`;

		isConfirmingRef.current = true;
		try {
			const ok = await appConfirm(msg, {
				confirmText: "Xóa danh mục",
				cancelText: "Hủy",
				danger: true,
				requireText: "xóa",
			});
			if (!ok) return;

			const removeSet = new Set([node.id, ...descendants]);
			const next = categories.filter((c) => !removeSet.has(c.id));
			setCategories(next);

			if (value === oldPath || value.startsWith(oldPath + CATEGORY_PATH_SEPARATOR)) {
				onChange("");
			}
			setErrorMsg(null);
		} finally {
			isConfirmingRef.current = false;
		}
	};

	const handleResetDefault = async () => {
		isConfirmingRef.current = true;
		try {
			const ok = await appConfirm(
				"Khôi phục lại danh sách nhóm đối tượng mặc định ban đầu?",
				{
					confirmText: "Khôi phục",
					cancelText: "Hủy",
				},
			);
			if (!ok) return;
			setCategories(DEFAULT_PERSON_CATEGORIES);
			setErrorMsg(null);
		} finally {
			isConfirmingRef.current = false;
		}
	};

	const renderNodes = (parentId: string | null, depth = 0): React.ReactNode => {
		const list = childrenByParent.get(parentId) || [];
		return list.map((node) => {
			if (visibleIds && !visibleIds.has(node.id)) return null;

			const children = childrenByParent.get(node.id) || [];
			const hasChildren = children.length > 0;
			const isExpanded = normalizedSearch
				? autoExpandIds.has(node.id) || expandedIds.has(node.id)
				: expandedIds.has(node.id);
			const nodePath = getCategoryPath(node.id, categories);
			const isSelected = value === nodePath;
			const isEditing = editingId === node.id;
			const isAddingChild = addingChildForId === node.id;
			const nodeDepth = getNodeDepth(node.id, categories);

			return (
				<div key={node.id} className="select-none">
					{isEditing ? (
						<div
							className="flex items-center gap-1.5 py-2 px-2.5 my-1 rounded-xl bg-sky-50/50 border border-sky-200/80"
							style={{ marginLeft: depth * 18 }}
							onClick={(e) => e.stopPropagation()}>
							<input
								type="text"
								autoFocus
								value={editingName}
								onChange={(e) => setEditingName(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										e.stopPropagation();
										handleSaveRename(node);
									} else if (e.key === "Escape") {
										e.preventDefault();
										e.stopPropagation();
										setEditingId(null);
										setErrorMsg(null);
									}
								}}
								className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-slate-500"
								placeholder="Nhập tên mới..."
							/>
							<button
								type="button"
								onClick={() => handleSaveRename(node)}
								className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 cursor-pointer shrink-0">
								Lưu
							</button>
							<button
								type="button"
								onClick={() => {
									setEditingId(null);
									setErrorMsg(null);
								}}
								className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 cursor-pointer shrink-0">
								Hủy
							</button>
						</div>
					) : (
						<div
							onClick={() => handleSelectNode(node.id)}
							style={{ marginLeft: depth * 18 }}
							className={`group flex items-center justify-between gap-2 py-2 px-2.5 my-0.5 rounded-xl cursor-pointer transition-colors border ${
								isSelected
									? "bg-slate-100 border-slate-300 text-slate-900"
									: highlightedId === node.id
										? "bg-slate-100 border-slate-300 text-slate-900"
										: "bg-white border-transparent hover:bg-slate-50 text-slate-800"
							} ${depth > 0 ? "border-l-2 border-l-slate-200 rounded-l-md" : ""}`}>
							<div className="flex items-center gap-1.5 min-w-0 flex-1">
								{hasChildren ? (
									<button
										type="button"
										onClick={(e) => toggleExpand(node.id, e)}
										className="p-1 rounded-md hover:bg-slate-200/80 text-slate-500 cursor-pointer shrink-0"
										title={isExpanded ? "Thu gọn" : "Mở rộng"}>
										{isExpanded ? (
											<ChevronDown className="w-4 h-4" />
										) : (
											<ChevronRight className="w-4 h-4" />
										)}
									</button>
								) : (
									<span className="w-6 shrink-0 flex items-center justify-center text-slate-300">
										•
									</span>
								)}

								<span
									className={`truncate ${
										depth === 0
											? "text-sm font-semibold"
											: "text-[13px] font-medium"
									}`}>
									{node.name}
								</span>

								{isSelected && (
									<Check className="w-4 h-4 text-slate-700 shrink-0 ml-1" />
								)}
							</div>

							{/* Always-visible action buttons for U40 accessibility */}
							<div
								className="flex items-center gap-1 shrink-0"
								onClick={(e) => e.stopPropagation()}>
								{nodeDepth < MAX_CATEGORY_DEPTH && (
									<button
										type="button"
										onClick={() => {
											setAddingChildForId(isAddingChild ? null : node.id);
											setNewChildName("");
											setEditingId(null);
											setErrorMsg(null);
										}}
										title={`Thêm nhánh con cho "${node.name}"`}
										className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 text-[11px] font-semibold cursor-pointer">
										<Plus className="w-3 h-3" />
										Con
									</button>
								)}
								<button
									type="button"
									onClick={() => {
										setEditingId(node.id);
										setEditingName(node.name);
										setAddingChildForId(null);
										setErrorMsg(null);
									}}
									title="Đổi tên nhóm"
									className="p-1.5 rounded-lg bg-white text-slate-500 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 cursor-pointer">
									<Pencil className="w-3.5 h-3.5" />
								</button>
								<button
									type="button"
									onClick={() => handleDeleteNode(node)}
									title="Xóa nhóm"
									className="p-1.5 rounded-lg bg-white text-slate-500 border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 cursor-pointer">
									<Trash2 className="w-3.5 h-3.5" />
								</button>
							</div>
						</div>
					)}

					{isAddingChild && (
						<div
							className="my-1 p-2.5 rounded-xl bg-slate-50 border border-slate-300 space-y-1.5"
							style={{ marginLeft: (depth + 1) * 18 }}
							onClick={(e) => e.stopPropagation()}>
							<div className="text-[11px] font-semibold text-slate-700">
								Thêm nhánh con cho "{node.name}":
							</div>
							<div className="flex items-center gap-1.5">
								<input
									type="text"
									autoFocus
									value={newChildName}
									onChange={(e) => setNewChildName(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											e.stopPropagation();
											handleAddChild(node.id);
										} else if (e.key === "Escape") {
											e.preventDefault();
											e.stopPropagation();
											setAddingChildForId(null);
											setErrorMsg(null);
										}
									}}
									placeholder="Ví dụ: Tội phạm sử dụng..."
									className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-slate-500"
								/>
								<button
									type="button"
									onClick={() => handleAddChild(node.id)}
									className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 cursor-pointer shrink-0">
									Thêm
								</button>
								<button
									type="button"
									onClick={() => {
										setAddingChildForId(null);
										setErrorMsg(null);
									}}
									className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 cursor-pointer shrink-0">
									Hủy
								</button>
							</div>
						</div>
					)}

					{hasChildren && isExpanded && renderNodes(node.id, depth + 1)}
				</div>
			);
		});
	};

	const valueParts = value ? value.split(CATEGORY_PATH_SEPARATOR) : [];

	return (
		<div className="relative">
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setIsOpen((prev) => !prev)}
				className={`w-full flex items-center justify-between gap-2 text-left transition-all cursor-pointer outline-none ${
					compact
						? isOpen
							? "bg-white border border-sky-500 ring-2 ring-sky-500/15 rounded-lg p-2 text-xs text-slate-700"
							: "bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-2 text-xs text-slate-700"
						: isOpen
							? "bg-white border border-sky-500 ring-2 ring-sky-500/15 rounded-xl p-3 text-sm text-slate-700"
							: "bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-white rounded-xl p-3 text-sm text-slate-700"
				}`}>
				<span className="truncate flex-1">
					{valueParts.length > 0 ? (
						<span className="flex items-center flex-wrap gap-1">
							{valueParts.map((part, idx) => (
								<React.Fragment key={idx}>
									{idx > 0 && (
										<span className="text-sky-500 font-semibold">›</span>
									)}
									<span
										className={
											idx === valueParts.length - 1
												? "font-semibold text-slate-900"
												: "text-slate-500 font-medium"
										}>
										{part}
									</span>
								</React.Fragment>
							))}
						</span>
					) : (
						<span className="text-slate-400">{placeholder}</span>
					)}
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
							title="Bỏ chọn"
							className="p-0.5 rounded-md hover:bg-slate-200 text-slate-400 hover:text-slate-700">
							<X className="w-3.5 h-3.5" />
						</span>
					)}
					<ChevronDown
						className={`w-4 h-4 text-slate-400 transition-transform ${
							isOpen ? "rotate-180" : ""
						}`}
					/>
				</span>
			</button>

			{isOpen &&
				createPortal(
					<div
						ref={dropdownRef}
						style={{
							position: "fixed",
							top: dropdownPos.top,
							left: dropdownPos.left,
							width: dropdownPos.width,
							maxHeight: dropdownPos.maxHeight,
						}}
						className="z-[4500] bg-white rounded-2xl shadow-[0_16px_44px_-8px_rgba(15,23,42,0.18)] border border-slate-200/90 flex flex-col overflow-hidden">
						{/* Top Search Bar */}
						<div className="p-3 border-b border-slate-100 bg-white space-y-2 shrink-0">
							<div className="relative flex items-center">
								<Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
								<input
									ref={searchInputRef}
									type="text"
									value={search}
									onChange={(e) => setSearch(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											e.stopPropagation();
										}
									}}
									placeholder="Gõ để tìm nhóm đối tượng... (vd: ma túy, sử dụng)"
									className="w-full bg-slate-100/80 border border-transparent rounded-xl pl-9 pr-8 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-all"
								/>
								{search && (
									<button
										type="button"
										onClick={() => setSearch("")}
										className="absolute right-2.5 p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer">
										<X className="w-4 h-4" />
									</button>
								)}
							</div>

							{search.trim() && !hasExactSearchMatch && (
								<button
									type="button"
									onClick={() => handleAddRoot(true, search.trim())}
									className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 cursor-pointer shadow-xs">
									<Plus className="w-4 h-4" />
									Tạo nhanh nhóm mới "{search.trim()}" và chọn luôn
								</button>
							)}

							{errorMsg && (
								<div className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
									{errorMsg}
								</div>
							)}
						</div>

						{/* Hierarchical Tree List */}
						<div className="flex-1 overflow-y-auto p-2 space-y-0.5">
							{renderNodes(null, 0)}
							{visibleIds && visibleIds.size === 0 && (
								<div className="py-6 text-center text-sm text-slate-400">
									Không tìm thấy nhóm nào phù hợp với "{search}".
								</div>
							)}
						</div>

						{/* Sticky Bottom Footer: Add New Root Category */}
						<div className="p-3 border-t border-slate-100 bg-slate-50/70 space-y-2 shrink-0">
							<div className="flex items-center gap-1.5">
								<div className="relative flex-1">
									<FolderPlus className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
									<input
										type="text"
										value={newRootName}
										onChange={(e) => setNewRootName(e.target.value)}
										onKeyDown={(e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												e.stopPropagation();
												handleAddRoot(false);
											}
										}}
										placeholder="Thêm nhóm đối tượng chính mới..."
										className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
									/>
								</div>
								<button
									type="button"
									onClick={() => handleAddRoot(false)}
									className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 cursor-pointer shrink-0 shadow-xs">
									<Plus className="w-4 h-4" />
									Thêm nhóm
								</button>
							</div>
							<div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 px-0.5">
								<span>Bấm vào tên để chọn • Bấm "+ Con" để thêm nhánh con</span>
								{/* <button
									type="button"
									onClick={handleResetDefault}
									className="inline-flex items-center gap-1 text-slate-500 hover:text-sky-700 font-semibold cursor-pointer">
									<RotateCcw className="w-3 h-3" />
									Khôi phục mặc định
								</button> */}
							</div>
						</div>
					</div>,
					document.body,
				)}
		</div>
	);
}
