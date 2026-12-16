import React, { useEffect } from "react";
import {
	X,
	AlertTriangle,
	Cctv,
	User,
	Building2,
	Store,
	Flame,
	Route,
	MapPin,
	ChevronRight,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GISMenu } from "../types";

interface AddCategoryPickerModalProps {
	show: boolean;
	onClose: () => void;
	menu: GISMenu[];
	onSelectCategory: (target: string) => void;
}

const getCategoryMeta = (target: string) => {
	switch (target) {
		case "vuviec-list":
			return {
				icon: <AlertTriangle className="w-5 h-5" />,
				iconBg: "bg-red-50 text-red-600 border-red-200",
				hoverBorder: "hover:border-red-300 hover:bg-red-50/40",
				desc: "Ghi nhận sự việc, thời gian & đối tượng liên quan",
			};
		case "camera-list":
			return {
				icon: <Cctv className="w-5 h-5" />,
				iconBg: "bg-orange-50 text-orange-600 border-orange-200",
				hoverBorder: "hover:border-orange-300 hover:bg-orange-50/40",
				desc: "Điểm lắp đặt camera an ninh, chủ sở hữu & trạng thái",
			};
		case "doituong-list":
			return {
				icon: <User className="w-5 h-5" />,
				iconBg: "bg-cyan-50 text-cyan-600 border-cyan-200",
				hoverBorder: "hover:border-cyan-300 hover:bg-cyan-50/40",
				desc: "Hồ sơ đối tượng quản lý, tiền án/tiền sự & ảnh nhận dạng",
			};
		case "coquan-list":
			return {
				icon: <Building2 className="w-5 h-5" />,
				iconBg: "bg-slate-100 text-slate-700 border-slate-200",
				hoverBorder: "hover:border-slate-300 hover:bg-slate-50",
				desc: "Trụ sở cơ quan nhà nước, công an, UBND, trường học",
			};
		case "cskd-list":
			return {
				icon: <Store className="w-5 h-5" />,
				iconBg: "bg-pink-50 text-pink-600 border-pink-200",
				hoverBorder: "hover:border-pink-300 hover:bg-pink-50/40",
				desc: "Cơ sở kinh doanh có điều kiện, giấy phép ANTT & PCCC",
			};
		case "diemnong-list":
			return {
				icon: <Flame className="w-5 h-5" />,
				iconBg: "bg-rose-50 text-rose-600 border-rose-200",
				hoverBorder: "hover:border-rose-300 hover:bg-rose-50/40",
				desc: "Khu vực phức tạp về ANTT, mức độ cảnh báo & bán kính",
			};
		case "tuyenduong-list":
			return {
				icon: <Route className="w-5 h-5" />,
				iconBg: "bg-sky-50 text-sky-600 border-sky-200",
				hoverBorder: "hover:border-sky-300 hover:bg-sky-50/40",
				desc: "Vẽ lộ trình nhiều điểm tuần tra hoặc chốt trực trên bản đồ",
			};
		default:
			return {
				icon: <MapPin className="w-5 h-5" />,
				iconBg: "bg-sky-50 text-sky-600 border-sky-200",
				hoverBorder: "hover:border-sky-300 hover:bg-sky-50/40",
				desc: "Thêm dữ liệu GIS mới lên bản đồ",
			};
	}
};

export default function AddCategoryPickerModal({
	show,
	onClose,
	menu,
	onSelectCategory,
}: AddCategoryPickerModalProps) {
	useEffect(() => {
		if (!show) return;
		const handleEsc = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("keydown", handleEsc);
		return () => document.removeEventListener("keydown", handleEsc);
	}, [show, onClose]);

	return (
		<AnimatePresence>
			{show && (
				<div className="fixed inset-0 bg-slate-900/55 z-[2000] flex items-center justify-center p-4">
					<motion.div
						initial={{ scale: 0.94, opacity: 0 }}
						animate={{ scale: 1, opacity: 1 }}
						exit={{ scale: 0.94, opacity: 0 }}
						className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
						{/* Header */}
						<div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
							<div>
								<h2 className="text-base font-black text-slate-800 uppercase tracking-wide">
									Chọn danh mục cần thêm mới
								</h2>
								<p className="text-xs text-slate-500 mt-0.5">
									Chọn đúng loại dữ liệu trước khi nhập thông tin để tránh nhầm lẫn
								</p>
							</div>
							<button
								type="button"
								onClick={onClose}
								title="Đóng hộp thoại"
								className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
								<X className="w-5 h-5" />
							</button>
						</div>

						{/* Danh sách thẻ danh mục */}
						<div className="p-5 overflow-y-auto custom-scrollbar">
							{menu.length === 0 ? (
								<div className="py-10 text-center text-sm text-slate-500">
									Tài khoản hiện tại chưa được cấp quyền thêm mới danh mục nào.
								</div>
							) : (
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
									{menu.map((item) => {
										const meta = getCategoryMeta(item.target);
										return (
											<button
												key={item.id}
												type="button"
												onClick={() => onSelectCategory(item.target)}
												className={`group flex items-center gap-3.5 p-3.5 rounded-2xl border border-slate-200 bg-white text-left transition-all cursor-pointer shadow-xs hover:shadow-md ${meta.hoverBorder}`}>
												<div
													className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBg}`}>
													{meta.icon}
												</div>
												<div className="min-w-0 flex-1">
													<div className="text-sm font-bold text-slate-800 truncate">
														{item.title}
													</div>
													<div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
														{meta.desc}
													</div>
												</div>
												<ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all shrink-0" />
											</button>
										);
									})}
								</div>
							)}
						</div>

						{/* Footer */}
						<div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end">
							<button
								type="button"
								onClick={onClose}
								className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs transition-colors cursor-pointer">
								Hủy
							</button>
						</div>
					</motion.div>
				</div>
			)}
		</AnimatePresence>
	);
}
