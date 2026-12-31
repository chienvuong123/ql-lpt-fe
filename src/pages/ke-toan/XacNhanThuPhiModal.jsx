import { useMemo, useState } from "react";
import { Input, Modal, Select, Spin } from "antd";
import {
  FaWallet, FaGraduationCap, FaUser, FaCalendarDays, FaCar, FaIdCard, FaPhone, FaUsers, FaArrowRightArrowLeft,
  FaCircleInfo, FaCoins, FaFileLines, FaPenToSquare, FaXmark, FaCheck,
} from "react-icons/fa6";
import { useDsGiaoVien } from "../tiep-sinh/useDsGiaoVien";
import { AnhGv } from "../tiep-sinh/DauMoiGiaoVien";
import { boDau, fmtDate, fmtTien, DAU_MOI_MAC_DINH } from "../tiep-sinh/tiepSinhShared";
import { tenKhoa } from "./phieuThu";

const XANH = "#0b5ed7";
const XANH_DAM = "#0a3a8c";

/** Giáo viên đầu mối của hồ sơ: theo id đã lưu, không có thì khớp tên (chỉ khi duy nhất 1 người trùng tên) */
function timGvDauMoi(hs, ds) {
  if (!hs) return null;
  if (hs.dau_moi_gv_id) {
    const g = ds.find((x) => x.id === hs.dau_moi_gv_id);
    if (g) return g;
  }
  const ten = boDau(hs.dau_moi || "");
  if (!ten || hs.dau_moi === DAU_MOI_MAC_DINH) return null;
  const khop = ds.filter((x) => boDau(x.ho_ten) === ten);
  return khop.length === 1 ? khop[0] : null;
}

function Dong({ icon, nhan, children }) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-100 py-1.5 last:border-0">
      <span className="w-4 shrink-0 text-slate-500">{icon}</span>
      <span className="w-[92px] shrink-0 text-[14px] text-slate-600">{nhan}</span>
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-slate-900">{children}</span>
    </div>
  );
}

function The({ icon, tieuDe, nen, children }) {
  return (
    <div className="overflow-hidden rounded-xl border" style={{ borderColor: "#cfe0fb" }}>
      <div className="flex items-center gap-2 px-4 py-2 text-[16px] font-bold" style={{ background: nen, color: XANH_DAM }}>{icon} {tieuDe}</div>
      <div className="flex gap-3 p-3">{children}</div>
    </div>
  );
}

/**
 * Xác nhận thu phí (theo mẫu): thông tin học viên + giáo viên nộp hồ sơ.
 * Người nộp mặc định là giáo viên đầu mối đã nhập ở Tiếp sinh; giáo viên khác nộp hộ thì chọn lại
 * (dữ liệu vẫn liên kết với giáo viên đầu mối).
 */
export default function XacNhanThuPhiModal({ open, hs, soTien, tenHinhThuc, loading, onCancel, onOk }) {
  const { ds, isFetching } = useDsGiaoVien();
  const gvDauMoi = useMemo(() => timGvDauMoi(hs, ds), [hs, ds]);
  // Mỗi lần mở là 1 lần mount mới (key ở nơi gọi) -> state bắt đầu lại; chưa chọn lại thì người nộp = GV đầu mối
  const [chon, setChon] = useState(null);
  const [ghiChu, setGhiChu] = useState("");
  const [daDoi, setDaDoi] = useState(false); // NV đã chọn lại người nộp
  const gvNopId = daDoi ? chon : gvDauMoi?.id ?? null;
  const gvNop = ds.find((g) => g.id === gvNopId) || null;
  const coDauMoi = !!hs?.dau_moi && hs.dau_moi !== DAU_MOI_MAC_DINH;
  // Đầu mối không có trong DS giáo viên (tên cũ) và NV chưa chọn lại -> người nộp = tên đầu mối
  const tenDauMoiCu = !gvNop && !daDoi && coDauMoi ? hs.dau_moi : null;

  const khoan = `Học phí khóa học (${hs?.loai_hinh || (hs?.hang ? `Hạng ${hs.hang}` : "—")})`;
  const xacNhan = () => onOk?.({
    nguoi_nop: gvNop?.ho_ten || tenDauMoiCu || hs?.ho_ten,
    nguoi_nop_gv_id: gvNop?.id ?? null,
    ghi_chu: ghiChu.trim() || undefined,
  });

  return (
    <Modal open={open} onCancel={onCancel} footer={null} width={1000} closable={false} destroyOnHidden centered
      styles={{ content: { padding: 0, overflow: "hidden", borderRadius: 18 } }}>
      {hs && (
        <>
          <div className="flex items-center gap-4 px-6 py-4 text-white" style={{ background: `linear-gradient(100deg, ${XANH_DAM}, ${XANH} 60%, #3b8bff)` }}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-[22px]"><FaWallet /></span>
            <div className="flex-1">
              <div className="text-[22px] font-bold">Xác nhận thu phí</div>
              <div className="text-[14px] text-white/85">Kiểm tra thông tin học viên và giáo viên trước khi thu.</div>
            </div>
            <button type="button" onClick={onCancel} aria-label="Đóng" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-[18px] text-white hover:bg-white/25"><FaXmark /></button>
          </div>

          <div className="flex flex-col gap-4 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <The icon={<FaGraduationCap />} tieuDe="Thông tin học viên" nen="#e6f0ff">
                {hs.anh_chan_dung
                  ? <img src={hs.anh_chan_dung} alt="" className="h-[150px] w-[118px] shrink-0 rounded-lg border object-cover object-top" />
                  : <span className="flex h-[150px] w-[118px] shrink-0 items-center justify-center rounded-lg border bg-slate-50 text-[34px] text-slate-300"><FaUser /></span>}
                <div className="min-w-0 flex-1">
                  <Dong icon={<FaUser />} nhan="Họ và tên:">{hs.ho_ten}</Dong>
                  <Dong icon={<FaCalendarDays />} nhan="Năm sinh:">{fmtDate(hs.ngay_sinh) || "—"}</Dong>
                  <Dong icon={<FaCar />} nhan="Khóa học:">
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[14px] font-bold" style={{ color: XANH_DAM }}>{tenKhoa(hs) || "—"}{hs.hang ? ` - Hạng ${hs.hang}` : ""}</span>
                  </Dong>
                  <Dong icon={<FaIdCard />} nhan="Mã học viên:">{hs.ma_ho_so}</Dong>
                </div>
              </The>
              <The icon={<FaUser />} tieuDe="Giáo viên nộp hồ sơ" nen="#efe9ff">
                {gvNop ? <AnhGv gv={gvNop} size={118} /> : (
                  <span className="flex h-[118px] w-[118px] shrink-0 items-center justify-center rounded-lg border bg-slate-50 text-[34px] text-slate-300"><FaUser /></span>
                )}
                <div className="min-w-0 flex-1">
                  <Dong icon={<FaUser />} nhan="Họ và tên:">{gvNop?.ho_ten || tenDauMoiCu || <span className="font-normal italic text-slate-500">Học viên tự nộp</span>}</Dong>
                  <Dong icon={<FaCalendarDays />} nhan="Năm sinh:">{fmtDate(gvNop?.ngay_sinh) || "—"}</Dong>
                  <Dong icon={<FaPhone />} nhan="SĐT:">{gvNop?.dien_thoai || "—"}</Dong>
                </div>
              </The>
            </div>

            <div className="grid items-start gap-4 md:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl px-4 py-3" style={{ background: "#fff4e5" }}>
                <FaUsers className="mt-1 text-[20px] text-amber-700" />
                <div>
                  <div className="text-[14px] text-slate-700">Giáo viên đầu mối (đã đăng ký):</div>
                  <div className="text-[17px] font-bold text-slate-900">
                    {coDauMoi ? hs.dau_moi : "TT (trung tâm)"}
                    {gvDauMoi?.ngay_sinh && <span className="ml-1.5 text-[14px] font-normal text-slate-600">(SN: {fmtDate(gvDauMoi.ngay_sinh)})</span>}
                  </div>
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <FaArrowRightArrowLeft className="shrink-0 text-[18px]" style={{ color: XANH }} />
                  <span className="shrink-0 text-[14px] text-slate-700">Giáo viên nộp hiện tại:</span>
                  <Select showSearch allowClear className="min-w-0 flex-1" value={gvNopId ?? undefined} onChange={(v) => { setChon(v ?? null); setDaDoi(true); }}
                    placeholder={tenDauMoiCu || "Học viên tự nộp"} loading={isFetching}
                    filterOption={(q, o) => boDau(o?.tim || "").includes(boDau(q))}
                    notFoundContent={isFetching ? <Spin size="small" /> : "Không có giáo viên"}
                    options={ds.map((g) => ({
                      value: g.id, tim: `${g.ho_ten} ${fmtDate(g.ngay_sinh)}`,
                      label: <span><b>{g.ho_ten}</b>{g.ngay_sinh && <span className="text-slate-500"> (SN: {fmtDate(g.ngay_sinh)})</span>}</span>,
                    }))} />
                </div>
                <div className="mt-1.5 flex gap-1.5 text-[13px] text-slate-600">
                  <FaCircleInfo className="mt-0.5 shrink-0 text-slate-400" />
                  <span>Có thể chọn giáo viên khác để nộp hồ sơ.{coDauMoi && <> Dữ liệu vẫn được lưu liên kết với giáo viên đầu mối: <b style={{ color: XANH }}>{hs.dau_moi}</b>.</>}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-100 py-3">
              <span className="flex items-center gap-2 text-[16px] font-semibold text-slate-700"><FaCoins className="text-[20px]" style={{ color: XANH }} /> Số tiền thu:</span>
              <span className="rounded-xl px-5 py-1.5 text-[26px] font-extrabold" style={{ background: "#dbe9ff", color: XANH }}>{fmtTien(soTien)}</span>
              <span className="hidden h-8 w-px bg-slate-200 md:block" />
              <span className="flex items-center gap-2 text-[15px] text-slate-600"><FaFileLines /> Khoản thu:</span>
              <span className="text-[16px] font-semibold text-slate-900">{khoan}</span>
              {tenHinhThuc && <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[13px] font-semibold text-slate-700">{tenHinhThuc}</span>}
            </div>
            {!hs.nop_kt_at && <div className="-mt-2 text-[13px] text-slate-600">Tiếp sinh chưa trình hồ sơ này — kế toán tự thu, số phải thu được chốt theo dữ liệu hiện tại.</div>}
            {hs.con_lai !== null && hs.con_lai !== undefined && soTien < hs.con_lai && (
              <div className="-mt-2 text-[13px] font-semibold text-orange-600">Thu thiếu — còn nợ {fmtTien(hs.con_lai - soTien)}.</div>
            )}

            <div className="flex items-center gap-3">
              <span className="flex shrink-0 items-center gap-2 text-[15px] text-slate-700"><FaPenToSquare className="text-slate-500" /> Ghi chú (nếu có):</span>
              <Input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} maxLength={500} placeholder="Nhập nội dung ghi chú..." className="!h-10" />
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={onCancel} disabled={loading}
                className="flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-8 text-[16px] font-semibold text-slate-700 hover:bg-slate-50">
                <FaXmark /> Hủy
              </button>
              <button type="button" onClick={xacNhan} disabled={loading}
                className="flex h-11 items-center gap-2 rounded-xl px-10 text-[16px] font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                style={{ background: XANH }}>
                {loading ? <Spin size="small" /> : <FaCheck />} Xác nhận thu
              </button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
