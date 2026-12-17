import { useEffect, useState } from 'react';
import { X, MapPin, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GISMenu } from '../types';
import FormRenderer from './menus/FormRenderer';
import MiniMapPreview from './MiniMapPreview';

interface AddFormModalProps {
  showForm: boolean;
  setShowForm: (val: boolean) => void;
  formData: any;
  setFormData: (val: any) => void;
  menu: GISMenu[];
  selectedCoords: [number, number] | null;
  setSelectedCoords?: (val: [number, number] | null) => void;
  onPickOnMap?: () => void;
  handleAdd: (submittedFormData?: any) => void | Promise<void>;
  routeCoordinates?: [number, number][];
  setRouteCoordinates?: (val: any) => void;
  doituongList: any[];
  onAddNewDoiTuong: (dt: any) => void | Promise<boolean | void>;
}

export default function AddFormModal({
  showForm,
  setShowForm,
  formData,
  setFormData,
  menu,
  selectedCoords,
  setSelectedCoords,
  onPickOnMap,
  handleAdd,
  routeCoordinates,
  setRouteCoordinates,
  doituongList,
  onAddNewDoiTuong
}: AddFormModalProps) {
  const [localFormData, setLocalFormData] = useState<any>(formData);

  useEffect(() => {
    if (showForm) {
      setLocalFormData(formData);
    }
  }, [showForm]);

  const isRouteMode = localFormData.category === 'tuyenduong-list';

  const handleCloseModal = () => {
    const emptyData = {
      title: '',
      category: 'vuviec-list',
      description: '',
      loai: '',
      mucdo: 'Trung bình',
      radius: 300,
      xaphuong: 'Phường Bình Minh',
      diachi: '',
      thoigian: '',
      trangthai: 'Mới',
      ketqua: '',
      groupId: '',
      cccd: '',
      sdt: '',
      hinh_anh: '',
      nhom_nhan: [],
      lich_su_hoat_dong: [],
      chu_camera: '',
      sdt_chu: '',
      mst: '',
      loai_hinh_kd: 'Hộ kinh doanh cá thể',
      giay_phep: '',
      giay_phep_antt: {},
      giay_phep_pccc: {},
      lich_su_kiem_tra: [],
      chu_co_so: '',
      chu_ngaysinh: '',
      chu_cccd: '',
      chu_sdt: '',
      chu_diachi: '',
      quan_ly: '',
      quan_ly_ngaysinh: '',
      quan_ly_cccd: '',
      quan_ly_sdt: '',
      quan_ly_diachi: '',
      suspectIds: [],
    };
    setLocalFormData(emptyData);
    setFormData(emptyData);
    if (setRouteCoordinates) setRouteCoordinates([]);
    if (setSelectedCoords) setSelectedCoords(null);
    setShowForm(false);
  };

  return (
    <AnimatePresence>
      {showForm && (
        <div className={isRouteMode 
          ? "fixed inset-0 z-[1000] pointer-events-none flex items-start justify-start pt-[86px] pl-4 pr-4 pb-4" 
          : "fixed inset-0 bg-slate-900/55 z-[2000] flex items-center justify-center p-3 sm:p-4"
        }>
          <motion.div 
            initial={isRouteMode ? { x: -400, opacity: 0 } : { scale: 0.9, opacity: 0 }}
            animate={isRouteMode ? { x: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={isRouteMode ? { x: -400, opacity: 0 } : { scale: 0.9, opacity: 0 }}
            transition={isRouteMode ? { type: 'spring', damping: 25, stiffness: 200 } : undefined}
            className={isRouteMode 
              ? "bg-white rounded-3xl w-[380px] shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[calc(100vh-120px)] pointer-events-auto shrink-0"
              : "bg-white rounded-3xl w-[96vw] max-w-[1560px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            }
          >
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {isRouteMode ? 'Vẽ tuyến đường mới' : 'Ghim vị trí mới'}
                </h2>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mt-0.5">
                  {isRouteMode ? 'Nhấp trên bản đồ để thêm các điểm' : 'Thêm dữ liệu GIS vào bản đồ'}
                </p>
              </div>
              <button onClick={handleCloseModal} title="Đóng hộp thoại" className="text-slate-400 hover:text-slate-600 p-2 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className={isRouteMode ? "p-6 overflow-y-auto custom-scrollbar flex-1" : "flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden"}>
              <div className={isRouteMode ? "space-y-5 mb-5 flex flex-col" : "flex-1 overflow-y-auto custom-scrollbar p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 content-start"}>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Phân loại dữ liệu</label>
                  <select 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-500/20 animate-none"
                    value={localFormData.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      let defaultStatus = 'Đang hoạt động';
                      if (cat === 'camera-list') {
                        defaultStatus = 'Hoạt động';
                      } else if (cat === 'vuviec-list') {
                        defaultStatus = 'Mới';
                      }
                      const next = {...localFormData, category: cat, title: '', description: '', loai: '', thoigian: '', ketqua: '', groupId: '', trangthai: defaultStatus};
                      setLocalFormData(next);
                      setFormData(next);
                    }}
                  >
                    {menu.map(m => <option key={m.id} value={m.target}>{m.title}</option>)}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    {localFormData.category === 'vuviec-list' ? 'Tên vụ việc' : 
                     localFormData.category === 'doituong-list' ? 'Họ và tên' : 
                     localFormData.category === 'camera-list' ? 'Tên camera' : 
                     localFormData.category === 'tuyenduong-list' ? 'Tên tuyến đường' : 'Tên đối tượng hiển thị'}
                  </label>
                  <input 
                    type="text" 
                    placeholder="Nhập tên..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-500/20"
                    value={localFormData.title}
                    onChange={(e) => setLocalFormData({...localFormData, title: e.target.value})}
                  />
                </div>

                <FormRenderer 
                  formData={localFormData} 
                  setFormData={setLocalFormData} 
                  routeCoordinates={routeCoordinates} 
                  setRouteCoordinates={setRouteCoordinates} 
                  doituongList={doituongList}
                  onAddNewDoiTuong={onAddNewDoiTuong}
                  selectedCoords={selectedCoords}
                />
              </div>

              {!isRouteMode ? (
                <div className="w-full lg:w-[300px] xl:w-[320px] 2xl:w-[350px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-100 bg-slate-50/70 p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
                  <MiniMapPreview
                    lng={selectedCoords?.[0] ?? null}
                    lat={selectedCoords?.[1] ?? null}
                    radiusMeters={localFormData.category === 'diemnong-list' ? Number(localFormData.radius) || 0 : undefined}
                    onCoordsChange={setSelectedCoords ? (lng, lat) => setSelectedCoords([lng, lat]) : undefined}
                    onPickOnBigMap={onPickOnMap ? () => {
                      setFormData(localFormData);
                      onPickOnMap();
                    } : undefined}
                    pickButtonLabel="Chọn vị trí trên bản đồ lớn"
                  />

                  <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-sky-800 font-bold text-xs">
                        <MapPin className="w-3.5 h-3.5 text-sky-600" />
                        <span>Tọa độ ghim (LNG / LAT)</span>
                      </div>
                      {onPickOnMap && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData(localFormData);
                            onPickOnMap();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Chọn trên bản đồ</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Kinh độ (LNG) *</label>
                        <input 
                          type="number" 
                          step="any"
                          placeholder="Kinh độ..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs text-slate-700 font-mono outline-none focus:ring-2 focus:ring-sky-500/20"
                          value={selectedCoords && Number.isFinite(selectedCoords[0]) ? selectedCoords[0] : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = raw === '' ? NaN : parseFloat(raw);
                            if (setSelectedCoords) {
                              const prevLat = selectedCoords ? selectedCoords[1] : NaN;
                              if (isNaN(val) && isNaN(prevLat)) {
                                setSelectedCoords(null);
                              } else {
                                setSelectedCoords([val, prevLat]);
                              }
                            }
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Vĩ độ (LAT) *</label>
                        <input 
                          type="number" 
                          step="any"
                          placeholder="Vĩ độ..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs text-slate-700 font-mono outline-none focus:ring-2 focus:ring-sky-500/20"
                          value={selectedCoords && Number.isFinite(selectedCoords[1]) ? selectedCoords[1] : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = raw === '' ? NaN : parseFloat(raw);
                            if (setSelectedCoords) {
                              const prevLng = selectedCoords ? selectedCoords[0] : NaN;
                              if (isNaN(val) && isNaN(prevLng)) {
                                setSelectedCoords(null);
                              } else {
                                setSelectedCoords([prevLng, val]);
                              }
                            }
                          }}
                        />
                      </div>
                    </div>
                    {(!selectedCoords || !Number.isFinite(selectedCoords[0]) || !Number.isFinite(selectedCoords[1])) && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Vui lòng chọn trên bản đồ lớn hoặc nhập đầy đủ Kinh độ &amp; Vĩ độ.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 bg-emerald-50 p-3 rounded-2xl border border-emerald-100 mb-4">
                  <MapPin className="w-5 h-5 text-emerald-600 animate-bounce" />
                  <div className="text-[10px] text-emerald-800 font-mono leading-relaxed">
                    <span className="font-bold uppercase tracking-wider block text-[8px] text-emerald-600">Đang vẽ tuyến đường</span>
                    <span className="font-bold">Đã chọn:</span> {routeCoordinates?.length || 0} điểm tọa độ (yêu cầu &ge; 2)
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button 
                onClick={() => handleAdd(localFormData)}
                disabled={
                  !localFormData.title ||
                  (isRouteMode
                    ? !routeCoordinates || routeCoordinates.length < 2
                    : !selectedCoords || !Number.isFinite(selectedCoords[0]) || !Number.isFinite(selectedCoords[1]))
                }
                className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-xl shadow-md shadow-sky-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" /> {isRouteMode ? 'Lưu tuyến đường' : 'Xác nhận lưu ghim'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
