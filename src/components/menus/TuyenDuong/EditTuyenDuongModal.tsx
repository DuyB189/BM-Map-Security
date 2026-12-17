import React from 'react';
import { X, Check, Map } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import MiniMapPreview from '../../MiniMapPreview';

interface EditTuyenDuongModalProps {
  editData: any | null;
  setEditData: (val: any | null) => void;
  handleSave: (data: any) => void;
  onEditCoordinates?: (data: any) => void;
  onPickLocationOnMap?: (category: string, currentData: any) => void;
}

export default function EditTuyenDuongModal({ editData, setEditData, handleSave, onEditCoordinates, onPickLocationOnMap }: EditTuyenDuongModalProps) {
  if (!editData) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-slate-900/55 z-[2000] flex items-center justify-center p-3 sm:p-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-white rounded-3xl w-[96vw] max-w-[1560px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-sky-600 text-white rounded-xl shadow-md shadow-sky-100">
                <Map className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-800 uppercase tracking-wide">Cập nhật Tuyến Đường</h2>
                <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mt-0.5">
                  Tên gốc: {editData.ten || 'Chưa định danh'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setEditData(null)}
              className="text-slate-400 hover:text-slate-650 p-2 hover:bg-slate-100 rounded-xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                Tên Tuyến Đường <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Nhập tên tuyến đường..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
                value={editData.ten || ''}
                onChange={(e) => setEditData({ ...editData, ten: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Phân loại</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Tuyến tuần tra..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                  value={editData.loai || ''}
                  onChange={(e) => setEditData({ ...editData, loai: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Mức độ cảnh báo</label>
                <select
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                  value={editData.mucdo || 'Trung bình'}
                  onChange={(e) => setEditData({ ...editData, mucdo: e.target.value })}
                >
                  <option value="Trung bình">Trung bình</option>
                  <option value="Cao">Cao</option>
                  <option value="Rất cao">Rất cao</option>
                </select>
              </div>

            </div>

            </div>

            {/* Coordinate Edit & MiniMap Column */}
            <div className="w-full lg:w-[300px] xl:w-[320px] 2xl:w-[350px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-100 bg-slate-50/70 p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
              <MiniMapPreview
                lng={editData.coordinates ? undefined : editData.lng}
                lat={editData.coordinates ? undefined : editData.lat}
                routeCoordinates={editData.coordinates}
                accentColor="#0284c7"
                onCoordsChange={!editData.coordinates ? (lng, lat) => setEditData({ ...editData, lng, lat }) : undefined}
                onPickOnBigMap={
                  editData.coordinates
                    ? (onEditCoordinates ? () => onEditCoordinates(editData) : undefined)
                    : (onPickLocationOnMap ? () => onPickLocationOnMap('tuyenduong-list', editData) : undefined)
                }
                pickButtonLabel={editData.coordinates ? "Chọn lại tọa độ trên bản đồ lớn" : "Chọn lại vị trí trên bản đồ lớn"}
              />

            {editData.coordinates && (
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80 flex flex-col gap-2.5">
                <div className="text-[11px] text-slate-600 font-mono">
                  <span className="font-bold text-sky-700">Đặc điểm GIS:</span> Tuyến gồm {editData.coordinates.length} tọa độ điểm LineString.
                </div>
                {onEditCoordinates && (
                  <button
                    type="button"
                    onClick={() => onEditCoordinates(editData)}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    <Map className="w-4 h-4" /> Chọn lại tọa độ trên bản đồ
                  </button>
                )}
              </div>
            )}

            {!editData.coordinates && (
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 block">Tọa độ GIS Điểm Chốt</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Kinh độ (Lng)</label>
                    <input
                      type="number"
                      step="0.000001"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs text-slate-700 font-mono outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                      value={editData.lng || ''}
                      onChange={(e) => setEditData({ ...editData, lng: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Vĩ độ (Lat)</label>
                    <input
                      type="number"
                      step="0.000001"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs text-slate-700 font-mono outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                      value={editData.lat || ''}
                      onChange={(e) => setEditData({ ...editData, lat: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                {onPickLocationOnMap && (
                  <button
                    type="button"
                    onClick={() => onPickLocationOnMap('tuyenduong-list', editData)}
                    className="w-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 font-bold py-2 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    Chọn lại vị trí trên bản đồ
                  </button>
                )}
              </div>
            )}
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setEditData(null)}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              onClick={() => handleSave(editData)}
              disabled={!editData.ten}
              className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-xl shadow-md shadow-sky-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" /> Lưu cập nhật
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
