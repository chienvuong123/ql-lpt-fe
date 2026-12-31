import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Checkbox, DatePicker, Empty, Input, InputNumber, Modal, Pagination, Popover, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaSackDollar, FaUsers, FaWallet, FaCircleCheck, FaDatabase, FaRegCalendarDays, FaFileExcel, FaClock,
  FaClipboardList, FaTags, FaGear, FaPrint, FaCreditCard, FaCircleInfo, FaPhone, FaUserTie,
  FaArrowTrendUp, FaArrowTrendDown, FaMoneyBill1, FaBuildingColumns, FaUser, FaMoneyCheckDollar,
  FaHouse, FaCar, FaGraduationCap, FaHeartPulse, FaUserSlash, FaCarSide, FaMotorcycle, FaIdCard, FaCircleDollarToSlot, FaMagnifyingGlass, FaAnglesLeft, FaAnglesRight, FaChevronUp, FaChevronDown, FaArrowsRotate, FaUserPlus,
  FaRegCopy, FaCircleXmark, FaPaperPlane, FaLayerGroup, FaPenToSquare, FaRotateLeft,
} from "react-icons/fa6";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { getKtThongKe, getKtDanhSach, getKtChiTiet, getKtPhieuHoanTac, getKtDot, getKtChuyenHang, ktThuPhi, ktChietKhau, errMsg } from "../../apis/apiTiepSinh";
import { ChietKhauModal, ChietKhauNote } from "../tiep-sinh/ChietKhau";
import DuyetDotModal from "./DuyetDotModal";
import BangGiaModal from "./BangGiaModal";
import ChuyenHangKtModal from "./ChuyenHangKtModal";
import ChonDauMoi from "../tiep-sinh/ChonDauMoi";
import ChiTietHocVienModal from "./ChiTietHocVienModal";
import GopPhieuThuModal from "./GopPhieuThuModal";
import XacNhanThuPhiModal from "./XacNhanThuPhiModal";
import HoanTacThuModal from "./HoanTacThuModal";
import { WEEKDAYS, KHAM_SK_TU_KHAM, TrungCccdIcon, COT_GPLX_KSK, excelGplxKsk, fmtDate, fmtDateTime, fmtTien, useNow } from "../tiep-sinh/tiepSinhShared";
import { tenKhoa, phieuThuHtml, inHtml, maKeToan } from "./phieuThu";
import { chonCotExcel } from "../../components/chonCotExcel";
import banner from "../../assets/ke-toan-banner.webp";

// ─── Bảng màu ─────────────────────────────
const C = {
  sidebar: "#0646A8",
  primary: "#0878F9",
  light: "#2495FF",
  soft: "#DCEBFF",
  title: "#102D62",
  text: "#263B5E",
  sub: "#71839E",
  bg: "#EAF3FF",
  bg2: "#F5F9FF",
  border: "#D7E5F8",
  success: "#16A34A",
  warning: "#F59E0B",
  danger: "#EF4444",
};
const TABLE_HEAD = "#16357a"; // cùng màu tiêu đề bảng bên Tiếp sinh
const SHADOW = "0 4px 16px rgba(30,100,190,0.12)";
const CARD = "rounded-[18px] border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };

// DS học viên = học viên tiếp sinh đã duyệt / cần bổ sung · Đã thu = tiếp sinh trình + KT duyệt thu, hoặc KT tự thu · Chưa thu = còn lại
// (cả 3 mục lọc theo thời gian chọn ở cuốn lịch)
const TABS = [
  { key: "danh_sach", label: "DS học viên" },
  { key: "da_thu", label: "Đã thu" },
  { key: "cong_no", label: "Chưa thu" },
];
const HANG_LOC_OTO = ["B", "B1", "B2", "C1"];
const HANG_LOC_MOTO = ["A1", "A"];

/** Thanh số liệu đầu bảng (theo mẫu): DS học viên | Tiếp sinh: Đã nhập · Chờ thu | Kế toán (thu học phí): Đã thu · Chưa thu | Tất cả */
function ThanhSoLieu({ tab, dem, onTab }) {
  const so = (k) => dem?.[k] ?? 0;
  const chip = (k, label, mau, title) => {
    const on = tab === k;
    return (
      <Tooltip title={title}>
        <button type="button" onClick={() => onTab(k)}
          className="flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border px-3 text-[14.5px] font-bold transition hover:brightness-95"
          style={{ background: mau.bg, color: mau.text, borderColor: on ? mau.text : "transparent", boxShadow: on ? `0 0 0 2px ${mau.text}33` : "none" }}>
          {label}
          <span className="min-w-[26px] rounded-full border bg-white/70 px-1.5 text-center text-[13px]" style={{ borderColor: `${mau.text}66` }}>{so(k)}</span>
        </button>
      </Tooltip>
    );
  };
  const XANH = { bg: "#dcfce7", text: "#15803d" };
  const CAM = { bg: "#ffedd5", text: "#c2410c" };
  const DO = { bg: "#fee2e2", text: "#b91c1c" };
  const nhom = (icon, ten, children) => (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: C.title }}>{icon} {ten}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
  const vach = <span className="hidden h-12 w-px self-center bg-[#D7E5F8] lg:block" />;
  const tatCa = tab === "danh_sach";
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border px-3 py-2" style={{ borderColor: C.border, background: "#F5F9FF" }}>
      <button type="button" onClick={() => onTab("danh_sach")}
        className="flex h-12 items-center gap-2.5 rounded-xl px-4 text-[16px] font-bold text-white transition hover:brightness-105"
        style={{ background: `linear-gradient(180deg, ${C.primary}, ${C.sidebar})`, boxShadow: `0 6px 14px ${C.sidebar}55` }}>
        <FaUsers className="text-[18px]" /> DS học viên
        <span className="min-w-[30px] rounded-full bg-white/90 px-2 text-center text-[14px]" style={{ color: C.sidebar }}>{so("danh_sach")}</span>
      </button>
      {nhom(<FaUserPlus style={{ color: C.primary }} />, "Tiếp sinh", <>
        {chip("ts_da_nhap", "Đã nhập", XANH, "Học viên do Tiếp sinh nhập (đã duyệt / cần bổ sung)")}
        {chip("ts_cho_thu", "Chờ thu", CAM, "Tiếp sinh đã gửi kế toán, chờ kế toán thu")}
      </>)}
      {vach}
      {nhom(<FaWallet style={{ color: C.primary }} />, "Kế toán (thu học phí)", <>
        {chip("da_thu", "Đã thu", XANH, "Kế toán đã thu")}
        {chip("cong_no", "Chưa thu", DO, `Còn chưa thu — gồm ${so("ts_cho_thu")} Tiếp sinh đã gửi chờ thu và ${so("kt_chua_thu")} kế toán thu trực tiếp / Đào tạo gửi`)}
      </>)}
      {vach}
      <button type="button" onClick={() => onTab("danh_sach")}
        className="ml-auto flex h-10 items-center gap-2 rounded-xl border px-3 text-[15px] font-bold transition hover:bg-white"
        style={{ color: C.title, borderColor: tatCa ? C.primary : "transparent" }}>
        <FaUsers style={{ color: C.primary }} /> Tất cả
        <span className="min-w-[28px] rounded-full border bg-white px-2 text-center text-[13px]" style={{ borderColor: C.border }}>{so("danh_sach")}</span>
      </button>
    </div>
  );
}

// Cột ẩn — nhớ theo trình duyệt (bộ cột giống bảng Tiếp sinh)
const COT_AN_KEY = "ke-toan-cot-an-v1";
const COT_AN_MAC_DINH = ["dia_chi"];
const TRANG_THAI_THU = {
  cho_thu: { label: "Chưa thu", bg: "#FFF1DC", color: "#E8730C", icon: <FaWallet /> },
  chua_trinh: { label: "Chưa thu", bg: "#FFF1DC", color: "#E8730C", icon: <FaWallet /> },
  thu_thieu: { label: "Thu thiếu", bg: "#FDE4E4", color: C.danger, icon: <FaWallet /> },
  da_thu: { label: "Đã thu", bg: "#DCF5E5", color: C.success, icon: <FaCircleCheck /> },
  bo_hoc: { label: "Bỏ học", bg: "#FDE4E4", color: C.danger, icon: <FaUserSlash /> },
  bo_hoc_da_duyet: { label: "Bỏ học (KT đã duyệt)", bg: "#FDE4E4", color: C.danger, icon: <FaUserSlash /> },
};
// Bộ lọc kỳ cho "Đã thu" / "Tổng thu" (+ tab Đã thu)
const KY = [
  { key: "hom_nay", label: "Hôm nay", lui: (d) => d },
  { key: "7", label: "7 ngày", lui: (d) => d.subtract(6, "day") },
  { key: "1m", label: "1 tháng", lui: (d) => d.subtract(1, "month").add(1, "day") },
  { key: "3m", label: "3 tháng", lui: (d) => d.subtract(3, "month").add(1, "day") },
  { key: "6m", label: "6 tháng", lui: (d) => d.subtract(6, "month").add(1, "day") },
  { key: "tuy_chon", label: "Tùy chọn" },
];
const TEN_KY = { hom_nay: "hôm nay", 7: "7 ngày", "1m": "1 tháng", "3m": "3 tháng", "6m": "6 tháng" };

const HINH_THUC = [
  { key: "tien_mat", label: "Tiền mặt", icon: <FaMoneyBill1 /> },
  { key: "chuyen_khoan", label: "Chuyển khoản", icon: <FaBuildingColumns /> },
];

// ─── Thành phần giao diện ─────────────────────────────
function Delta({ value, suffix = "%", text }) {
  if (value === null || value === undefined) return <span className="text-[14px]" style={{ color: C.sub }}>{text || "—"}</span>;
  const up = value >= 0;
  return (
    <span className="flex items-center gap-1.5 text-[13px] font-medium" style={{ color: C.text }}>
      <span style={{ color: up ? C.success : C.danger }}>{up ? <FaArrowTrendUp /> : <FaArrowTrendDown />}</span>
      {up ? "+" : ""}{value}{suffix}{text ? ` ${text}` : ""}
    </span>
  );
}

/** Thẻ KPI: ô biểu tượng gradient bóng bên trái, nền nhạt cùng tông, biểu tượng mờ bên phải */
function StatCard({ icon, label, value, delta, color, tile, bg, onClick }) {
  return (
    <div className={`relative flex h-[86px] items-center gap-3 overflow-hidden rounded-2xl border border-white p-1.5 pr-3${onClick ? " cursor-pointer transition hover:brightness-[1.03]" : ""}`}
      style={{ background: bg, boxShadow: SHADOW }} onClick={onClick}>
      <span className="relative flex h-full w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-xl text-[34px] text-white"
        style={{ background: tile, boxShadow: `inset 0 2px 0 rgba(255,255,255,0.35), 0 8px 16px ${color}40` }}>
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
        <span className="relative drop-shadow-[0_3px_4px_rgba(0,0,0,0.18)]">{icon}</span>
      </span>
      <div className="relative z-10 min-w-0">
        <div className="text-[15px] font-bold" style={{ color: C.title }}>{label}</div>
        <div className="truncate text-[26px] font-extrabold leading-[1.15] tabular-nums" style={{ color: C.title }}>{value}</div>
        {delta}
      </div>
      <span className="pointer-events-none absolute bottom-2 right-3 text-[48px]" style={{ color, opacity: 0.2 }}>{icon}</span>
    </div>
  );
}

function TrangThaiTag({ value }) {
  const m = TRANG_THAI_THU[value] || TRANG_THAI_THU.cho_thu;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: m.bg, color: m.color }}>
      {m.icon} {m.label}
    </span>
  );
}

function IconCircle({ children, className = "" }) {
  return (
    <span className={`flex items-center justify-center rounded-full bg-white ${className}`} style={{ boxShadow: SHADOW, color: C.primary }}>
      {children}
    </span>
  );
}

// Hạng mô tô (A, A1, A02...) -> biểu tượng xe máy; ô tô -> biểu tượng ô tô
function IconXe({ hang, ...props }) {
  const moTo = /^A/i.test(String(hang || "").trim()) || !hang;
  return moTo ? <FaMotorcycle {...props} /> : <FaCarSide {...props} />;
}

// ─── Thông tin học viên ───
function KhoaRow({ icon, label, children, hl, first }) {
  return (
    <div className={`flex items-center gap-3 px-3.5 py-2.5 text-[14px] ${first ? "" : "border-t"}`} style={{ borderColor: C.border, background: hl ? C.bg : undefined }}>
      <span className="w-5 shrink-0 text-center text-[16px]" style={{ color: C.sidebar }}>{icon}</span>
      <span className="w-[104px] shrink-0" style={{ color: C.text }}>{label}</span>
      <span className="min-w-0 flex-1 font-bold" style={{ color: C.title }}>{children}</span>
    </div>
  );
}

// Dòng thông tin HV — giống khung "Thông tin học viên" bên Tiếp sinh
function HvRow({ icon, label, value, extra }) {
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      <span className="mt-0.5 w-5 shrink-0 text-center text-[15px]" style={{ color: C.sidebar }}>{icon}</span>
      <span className="w-[104px] shrink-0 font-bold" style={{ color: C.text }}>{label}</span>
      <span className="min-w-0 flex-1 break-words font-semibold" style={{ color: C.title }}>
        {value || <span className="font-normal italic text-red-400">Chưa có</span>} {extra}
      </span>
    </div>
  );
}
const HvChip = ({ children }) => (
  <span className="inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold" style={{ background: C.bg, color: C.title }}>{children}</span>
);

/** Người / thời điểm chiết khấu: "Phòng Tiếp sinh · Administrator · 15:34 29/11/2026" */
const nguonChietKhau = (hs) =>
  [hs?.chiet_khau_phong && `Phòng ${hs.chiet_khau_phong}`, hs?.chiet_khau_nguoi, hs?.chiet_khau_at && dayjs(hs.chiet_khau_at).format("HH:mm DD/MM/YYYY")]
    .filter(Boolean).join(" · ");

const TEN_KHOAN_NO = { hoc_phi: "Học phí", phi_sk: "Phí SK", phi_sh: "Phí SH", phi_gplx: "Phí GPLX", phi_khac: "Phí khác" };

/** Học viên đang chọn (dùng chung cache giữa panel và khu thu phí) */
function useHocVien(id) {
  const q = useQuery({ queryKey: ["kt-hoc-vien", id], queryFn: () => getKtChiTiet(id), enabled: !!id, staleTime: 0 });
  return { ...q, hs: q.data?.data?.id === id ? q.data.data : null };
}

const TAB_HV = [
  { key: "hoc_phi", label: "Học phí & thanh toán" },
  { key: "ho_so", label: "Hồ sơ" },
  { key: "lich_su", label: "Lịch sử" },
  { key: "ghi_chu", label: "Ghi chú" },
];
const TT_HO_SO = {
  bo_hoc: { label: "Bỏ học", bg: "#fee2e2", color: "#b91c1c" },
  can_bo_sung: { label: "Cần bổ sung", bg: "#fef3c7", color: "#a16207" },
};
const ttHoSo = (hs) => TT_HO_SO[hs.trang_thai] || { label: "Hồ sơ hợp lệ", bg: "#dcfce7", color: "#15803d" };

/** Dòng nhỏ trong thẻ HV: "Nhãn: giá trị" */
function DongHv({ label, children }) {
  return (
    <div className="flex items-baseline gap-1.5 text-[13.5px] leading-6">
      <span className="shrink-0" style={{ color: C.text }}>{label}:</span>
      <span className="min-w-0 truncate font-semibold" style={{ color: C.title }}>{children || <i className="font-normal text-slate-400">—</i>}</span>
    </div>
  );
}

/** Nút nhỏ hàng dưới (Chia đợt thu / Điều chỉnh phí / Miễn-giảm / Hoàn tiền) */
function NutNho({ icon, label, onClick, disabled, danger }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border bg-white px-2 text-[13px] font-semibold transition hover:bg-[#F5F9FF] disabled:cursor-not-allowed disabled:opacity-45"
      style={{ borderColor: C.border, color: danger ? "#c81e1e" : C.title }}>
      <span style={{ color: danger ? "#c81e1e" : C.primary }}>{icon}</span>{label}
    </button>
  );
}

/** Khung "Thông tin học viên" (theo mẫu): thẻ HV + tab Học phí / Hồ sơ / Lịch sử / Ghi chú + nút thao tác */
function ThongTinHocVien({ id, onChanged, tp, onChiTiet }) {
  const qc = useQueryClient();
  const { hs, isFetching } = useHocVien(id);
  const [tabHv, setTabHv] = useState("hoc_phi");
  const [moCk, setMoCk] = useState(false);
  const [moHoanTac, setMoHoanTac] = useState(0);
  const [chiaDot, setChiaDot] = useState(null); // số tiền thu đợt này
  const { data: htRes } = useQuery({ queryKey: ["kt-hoan-tac", id], queryFn: () => getKtPhieuHoanTac(id), enabled: !!id && tabHv === "lich_su", staleTime: 0 });
  if (!id) return <Empty className="py-10" description="Chọn một học viên trong danh sách" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  if (!hs) return <div className="py-10 text-center"><Spin /></div>;

  const tt = ttHoSo(hs);
  const phieu = hs.phieu_thu || [];
  const daHoanTac = htRes?.data || [];
  const thuDuoc = hs.trang_thai_thu !== "da_thu" && hs.trang_thai !== "bo_hoc" && !!hs.con_lai;
  const lamMoi = () => { qc.invalidateQueries({ queryKey: ["kt-hoc-vien", id] }); qc.invalidateQueries({ queryKey: ["kt-hoan-tac", id] }); onChanged?.(); };
  const tongHp = hs.phai_thu === null ? null : hs.phai_thu + (Number(hs.chiet_khau) || 0);
  // Ô tô: "khoá học" mặc định của hồ sơ có thể là chữ mô tô -> hiện theo hạng / loại hình
  const laOto = ["B", "B1", "B2", "C", "C1"].includes(String(hs.hang || "").toUpperCase());
  const khoaHien = laOto && (!hs.khoa_hoc || /mô tô|mo to/i.test(hs.khoa_hoc)) ? `Đào tạo lái xe ô tô hạng ${hs.hang}` : hs.khoa_hoc;
  const guiBienLai = async () => {
    const p = phieu[0];
    if (!p) return message.info("Học viên chưa có phiếu thu");
    const txt = [
      `BIÊN LAI THU HỌC PHÍ — phiếu ${p.so_phieu} (${dayjs(p.created_at).format("HH:mm DD/MM/YYYY")})`,
      `Học viên: ${hs.ho_ten} — mã ${hs.ma_ho_so}${hs.loai_hinh ? ` — ${hs.loai_hinh}` : ""}`,
      `Số tiền: ${fmtTien(p.so_tien)}${p.nguoi_nop ? ` — người nộp: ${p.nguoi_nop}` : ""}`,
      `Tổng đã thu: ${fmtTien(hs.da_thu || 0)}${hs.con_lai > 0 ? ` — còn phải thu: ${fmtTien(hs.con_lai)}` : " — đã đóng đủ"}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(txt);
      message.success("Đã sao chép biên lai — dán vào Zalo / tin nhắn để gửi học viên");
    } catch {
      Modal.info({ title: "Biên lai", content: <pre className="whitespace-pre-wrap text-[13px]">{txt}</pre> });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Phần thông tin cuộn riêng; hàng nút cố định ở đáy */}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-3.5 pt-3.5">
      {isFetching && <span className="absolute left-1.5 top-1.5 z-10"><Spin size="small" /></span>}
      {/* Thẻ học viên */}
      <div className="relative rounded-2xl border p-3" style={{ borderColor: C.border, background: `linear-gradient(180deg, #fff, ${C.bg2})` }}>
        <div className="flex gap-3">
          {hs.anh_chan_dung ? (
            <img src={hs.anh_chan_dung} alt={hs.ho_ten} className="h-[124px] w-[96px] shrink-0 rounded-xl object-cover object-top" style={{ boxShadow: SHADOW }} />
          ) : (
            <span className="flex h-[124px] w-[96px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl text-4xl" style={{ background: C.bg, color: "#9cc3f5" }}>
              <FaUser /><span className="text-[11px]" style={{ color: C.sub }}>Chưa có ảnh</span>
            </span>
          )}
          <div className="min-w-0 flex-1">
            <span className="mb-1 inline-block rounded-lg border px-2 py-0.5 text-[12px] font-bold" style={{ background: tt.bg, color: tt.color, borderColor: `${tt.color}55` }}>{tt.label}</span>
            <button type="button" onClick={() => onChiTiet?.(hs.id)} className="mb-0.5 block max-w-full truncate text-left text-[18px] font-bold leading-snug hover:underline" style={{ color: C.title }}>{hs.ho_ten}</button>
            <DongHv label="Mã HV">{hs.ma_ho_so}</DongHv>
            <DongHv label="CCCD">{hs.cccd && (
              <span className="inline-flex items-center gap-1">{hs.cccd}<TrungCccdIcon hs={hs} />
                <Tooltip title="Sao chép CCCD"><button type="button" aria-label="Sao chép CCCD" className="text-[12px]" style={{ color: C.primary }}
                  onClick={() => navigator.clipboard?.writeText(hs.cccd).then(() => message.success("Đã sao chép CCCD"))}><FaRegCopy /></button></Tooltip>
              </span>
            )}</DongHv>
            <DongHv label="Ngày sinh">{fmtDate(hs.ngay_sinh)}</DongHv>
            <DongHv label="Điện thoại">{hs.dien_thoai && (
              <a href={`tel:${hs.dien_thoai}`} className="inline-flex items-center gap-1.5" style={{ color: C.title }}>{hs.dien_thoai} <FaPhone className="text-[12px]" style={{ color: C.primary }} /></a>
            )}</DongHv>
          </div>
        </div>
        <div className="mt-1.5 border-t pt-1.5" style={{ borderColor: C.border }}>
          <DongHv label="Khóa">{khoaHien}</DongHv>
          <DongHv label="Hạng">{hs.hang ? `${hs.hang}${hs.loai_hinh && hs.loai_hinh.includes(" - ") ? ` (${hs.loai_hinh.split(" - ").slice(1).join(" - ")})` : ""}` : null}</DongHv>
        </div>
        <DongHv label="Giáo viên">{hs.dau_moi && hs.dau_moi !== "TT" ? `${hs.dau_moi}${hs.ctv ? ` · CTV: ${hs.ctv}` : ""}` : "TT (trung tâm)"}</DongHv>
      </div>

      {/* Tab */}
      <div className="mt-2.5 grid grid-cols-[auto_1fr_1fr_1fr] gap-1 rounded-xl p-1" style={{ background: C.bg }}>
        {TAB_HV.map((t) => (
          <button key={t.key} type="button" onClick={() => setTabHv(t.key)}
            className="h-8 whitespace-nowrap rounded-lg px-2 text-[12.5px] font-bold transition"
            style={tabHv === t.key ? { background: `linear-gradient(180deg, ${C.primary}, ${C.sidebar})`, color: "#fff" } : { color: C.title }}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-2.5 pb-3">
        {tabHv === "hoc_phi" && (
          <div className="overflow-hidden rounded-2xl border" style={{ borderColor: C.border }}>
            <KhoaRow icon={<FaCircleDollarToSlot />} label="Tổng học phí" hl first>
              {tongHp === null ? <span className="font-normal" style={{ color: C.sub }}>Chưa có giá</span> : <span className="text-[16px]">{fmtTien(tongHp)}</span>}
              <span className="ml-1 text-[12px] font-normal" style={{ color: C.sub }}>(theo biểu giá)</span>
            </KhoaRow>
            {hs.ts_phai_thu !== undefined && (
              <div className="px-3.5 pb-1.5 text-[12px]" style={{ color: C.sub }}>Học phí theo mã {hs.ma_tinh_tien || ""} · TSHS + TSSK do Tiếp sinh thu: {fmtTien(hs.ts_phai_thu)}</div>
            )}
            {hs.chiet_khau > 0 && (
              <KhoaRow icon={<FaTags />} label="Miễn / giảm">
                <span style={{ color: "#A21CAF" }}>− {fmtTien(hs.chiet_khau)}</span>
                {nguonChietKhau(hs) && <div className="text-[12px] font-normal" style={{ color: "#A21CAF" }}>{nguonChietKhau(hs)}</div>}
              </KhoaRow>
            )}
            <KhoaRow icon={<FaCircleCheck className="text-green-600" />} label={`Đã thu (${phieu.length} lần)`}>
              <span className="text-[16px]" style={{ color: C.success }}>{fmtTien(hs.da_thu || 0)}</span>
            </KhoaRow>
            <KhoaRow icon={<FaCircleXmark className="text-red-500" />} label="Còn phải thu">
              {hs.trang_thai_thu === "da_thu" ? <span style={{ color: C.success }}>Đã đóng đủ</span>
                : hs.con_lai === null ? <span className="font-normal" style={{ color: C.sub }}>Chưa có giá</span>
                : <span className="text-[18px]" style={{ color: C.danger }}>{fmtTien(hs.con_lai)}</span>}
              {hs.con_lai > 0 && hs.con_no_khoan && hs.da_thu > 0 && (
                <div className="text-[12px] font-normal" style={{ color: C.danger }}>
                  {Object.entries(TEN_KHOAN_NO).filter(([k]) => hs.con_no_khoan[k] > 0).map(([k, t]) => `${t} ${fmtTien(hs.con_no_khoan[k])}`).join(" · ")}
                </div>
              )}
            </KhoaRow>
            {hs.trang_thai === "bo_hoc" && (
              <div className="border-t border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">
                <div className="flex items-center gap-2 font-bold"><FaUserSlash /> Bỏ học{hs.ly_do_bo_hoc ? ` - ${hs.ly_do_bo_hoc}` : ""}</div>
                {hs.kt_bo_hoc_at ? <div>Kế toán đã duyệt {fmtDateTime(hs.kt_bo_hoc_at)}{hs.kt_bo_hoc_nguoi ? ` · ${hs.kt_bo_hoc_nguoi}` : ""}</div> : <div>Chờ kế toán duyệt bỏ học (mục Tiếp sinh)</div>}
              </div>
            )}
          </div>
        )}

        {tabHv === "ho_so" && (
          <div className="rounded-2xl border px-3 py-1 text-[13.5px]" style={{ borderColor: C.border }}>
            <HvRow icon={<FaHouse />} label="Địa chỉ" value={hs.dia_chi} />
            <HvRow icon={<FaCar />} label="Hạng đăng ký" value={hs.loai_hinh || (hs.hang && `Hạng ${hs.hang}`)} />
            <HvRow icon={<FaHeartPulse />} label="Khám sức khoẻ" value={hs.kham_suc_khoe}
              extra={hs.kham_suc_khoe === KHAM_SK_TU_KHAM ? <div className="text-xs font-medium" style={{ color: C.text }}>Ngày khám: {hs.ngay_kham ? <b>{fmtDate(hs.ngay_kham)}</b> : <i className="text-red-400">chưa nhập</i>}</div>
                : hs.kham_nhan_phieu_at ? <div className="text-xs font-medium text-green-700">Đã nhận phiếu {dayjs(hs.kham_nhan_phieu_at).format("HH:mm DD/MM/YYYY")}</div> : null} />
            <HvRow icon={<FaIdCard />} label="Đã có GPLX" value={hs.gplx_hang || hs.gplx_so
              ? `Hạng ${hs.gplx_hang || "?"}${hs.gplx_so ? ` · số ${hs.gplx_so}` : ""}${hs.gplx_ngay_cap ? ` · cấp ${fmtDate(hs.gplx_ngay_cap)}` : ""}` : "Chưa có"} />
            <HvRow icon={<FaUserTie />} label="Đầu mối" value={`${hs.dau_moi || "TT"}${hs.loai_dau_moi ? ` (${hs.loai_dau_moi})` : ""}`} />
            <HvRow icon={<FaUsers />} label="CTV" value={hs.ctv || "Không"} />
            <HvRow icon={<FaClock />} label="Gửi kế toán" value={hs.nop_kt_at ? fmtDateTime(hs.nop_kt_at) : "Tiếp sinh chưa gửi"} />
            <HvRow icon={<FaCircleCheck />} label="Tiếp sinh duyệt" value={hs.duyet_at ? `${fmtDateTime(hs.duyet_at)}${hs.nguoi_duyet ? ` · ${hs.nguoi_duyet}` : ""}` : "—"} />
          </div>
        )}

        {tabHv === "lich_su" && (
          <div className="flex flex-col gap-2">
            {!phieu.length && !daHoanTac.length && !(hs.chuyen_tien || []).length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa phát sinh thu" />}
            {phieu.map((p) => (
              <div key={p.id} className="rounded-xl border px-3 py-2 text-[13px]" style={{ borderColor: C.border }}>
                <div className="flex items-center justify-between gap-2">
                  <b style={{ color: C.title }}>{p.so_phieu}</b>
                  <b className="text-[14px]" style={{ color: C.success }}>+{fmtTien(p.so_tien)}</b>
                </div>
                <div style={{ color: C.text }}>{dayjs(p.created_at).format("HH:mm DD/MM/YYYY")}{p.nguoi_thu ? ` · thu bởi ${p.nguoi_thu}` : ""}{p.nguoi_nop ? ` · nộp: ${p.nguoi_nop}` : ""}</div>
                {p.ghi_chu && <div className="italic text-slate-500">{p.ghi_chu}</div>}
              </div>
            ))}
            {(hs.chuyen_tien || []).map((c) => (
              <div key={`ct${c.id}`} className="rounded-xl border border-dashed px-3 py-2 text-[13px]" style={{ borderColor: C.border, color: C.text }}>
                {dayjs(c.created_at).format("HH:mm DD/MM/YYYY")} · {c.noi_dung}
              </div>
            ))}
            {daHoanTac.length > 0 && <div className="mt-1 text-[12px] font-bold uppercase text-red-500">Đã hoàn tác</div>}
            {daHoanTac.map((p) => (
              <div key={`ht${p.id}`} className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                <div className="flex items-center justify-between gap-2"><b className="line-through">{p.so_phieu}</b><b className="line-through">{fmtTien(p.so_tien)}</b></div>
                <div>Hoàn tác {dayjs(p.hoan_tac_at).format("HH:mm DD/MM/YYYY")}{p.nguoi_hoan_tac ? ` · ${p.nguoi_hoan_tac}` : ""}</div>
                <div>Lý do: <b>{p.ly_do}</b></div>
              </div>
            ))}
          </div>
        )}

        {tabHv === "ghi_chu" && (
          <div className="flex flex-col gap-2 text-[13.5px]">
            <div className="rounded-xl border px-3 py-2" style={{ borderColor: C.border }}>
              <div className="text-[12px] font-bold uppercase" style={{ color: C.sub }}>Ghi chú hồ sơ (Tiếp sinh)</div>
              <div style={{ color: C.title }}>{hs.ghi_chu_hs || <i className="text-slate-400">Không có</i>}</div>
            </div>
            {phieu.filter((p) => p.ghi_chu).map((p) => (
              <div key={p.id} className="rounded-xl border px-3 py-2" style={{ borderColor: C.border }}>
                <div className="text-[12px] font-bold uppercase" style={{ color: C.sub }}>Phiếu {p.so_phieu}</div>
                <div style={{ color: C.title }}>{p.ghi_chu}</div>
              </div>
            ))}
            {hs.kt_bo_hoc_ghi_chu && (
              <div className="rounded-xl border px-3 py-2" style={{ borderColor: C.border }}>
                <div className="text-[12px] font-bold uppercase" style={{ color: C.sub }}>Ghi chú bỏ học (KT)</div>
                <div style={{ color: C.title }}>{hs.kt_bo_hoc_ghi_chu}</div>
              </div>
            )}
          </div>
        )}
      </div>

      </div>

      {/* Nút thao tác — cố định ở đáy, không cuộn */}
      <div className="shrink-0 border-t bg-white px-3.5 pb-3 pt-2.5" style={{ borderColor: C.border }}>
        <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-2">
          <button type="button" onClick={tp.thuNhanh} disabled={!thuDuoc || tp.saving}
            className="flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-bold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)", boxShadow: "0 6px 14px rgba(22,163,74,0.3)" }}>
            <FaWallet /> Thu tiền
          </button>
          <button type="button" onClick={() => tp.inPhieu()} disabled={!phieu.length}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border bg-white text-[14px] font-bold transition hover:bg-[#F5F9FF] disabled:opacity-45"
            style={{ borderColor: C.border, color: C.title }}>
            <FaPrint style={{ color: C.primary }} /> In phiếu thu
          </button>
          <button type="button" onClick={guiBienLai} disabled={!phieu.length}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border bg-white text-[14px] font-bold transition hover:bg-[#F5F9FF] disabled:opacity-45"
            style={{ borderColor: C.border, color: C.title }}>
            <FaPaperPlane style={{ color: C.primary }} /> Gửi biên lai
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <NutNho icon={<FaLayerGroup />} label="Chia đợt thu" disabled={!thuDuoc} onClick={() => setChiaDot(Math.round((hs.con_lai || 0) / 2 / 1000) * 1000 || null)} />
          <NutNho icon={<FaPenToSquare />} label="Điều chỉnh phí" onClick={() => onChiTiet?.(hs.id)} />
          <NutNho icon={<FaTags />} label="Miễn/giảm" disabled={hs.trang_thai === "bo_hoc"} onClick={() => setMoCk(true)} />
          <NutNho icon={<FaRotateLeft />} label="Hoàn tiền" danger disabled={!phieu.length || !!hs.lop_id || !!hs.khai_giang_at} onClick={() => setMoHoanTac((n) => n + 1)} />
        </div>
      </div>

      <ChietKhauModal hs={hs} open={moCk} onClose={() => setMoCk(false)} save={ktChietKhau}
        onDone={() => { setMoCk(false); lamMoi(); }} />
      <HoanTacThuModal key={`ht${moHoanTac}`} open={moHoanTac > 0} hs={hs}
        onClose={() => setMoHoanTac(0)} onDone={() => { setMoHoanTac(0); lamMoi(); }} />
      <Modal open={chiaDot !== null} title="Chia đợt thu — thu một phần học phí" okText="Tiếp tục" cancelText="Huỷ" destroyOnHidden
        onCancel={() => setChiaDot(null)}
        onOk={() => {
          if (!chiaDot || chiaDot <= 0) return message.warning("Nhập số tiền thu đợt này");
          if (chiaDot > hs.con_lai) return message.warning(`Không vượt quá số còn phải thu (${fmtTien(hs.con_lai)})`);
          const st = chiaDot;
          setChiaDot(null);
          tp.thu(st);
        }}>
        <div className="mb-1">Còn phải thu: <b style={{ color: C.danger }}>{fmtTien(hs.con_lai)}</b></div>
        <div className="mb-1 font-semibold">Số tiền thu đợt này</div>
        <InputNumber className="!w-full" size="large" min={1000} max={hs.con_lai || undefined} step={500000} value={chiaDot} onChange={setChiaDot}
          formatter={(v) => (v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "")} parser={(v) => Number(String(v).replace(/[^\d]/g, "")) || 0} addonAfter="đ" />
        <div className="mt-1 text-[12.5px]" style={{ color: C.sub }}>Phần còn lại chuyển công nợ, thu ở lần sau.</div>
      </Modal>
    </div>
  );
}

// ─── Thu phí: logic dùng chung cho nút thao tác trên bảng và phím tắt F2–F4 ───
function useThuPhi({ id, hinhThuc, onDone, onXemCongNo }) {
  const qc = useQueryClient();
  const { hs } = useHocVien(id);
  const [saving, setSaving] = useState(false);
  const [xacNhan, setXacNhan] = useState(null); // { h, st } đang chờ xác nhận thu
  const dangHoi = useRef(false);

  // Lấy chi tiết hồ sơ theo id (dùng cache nếu là học viên đang chọn) — cho nút thao tác trên từng dòng
  const layHs = async (rid) => {
    if (rid === hs?.id) return hs;
    const r = await qc.fetchQuery({ queryKey: ["kt-hoc-vien", rid], queryFn: () => getKtChiTiet(rid), staleTime: 0 });
    return r?.data?.id === rid ? r.data : null;
  };

  const thu = (st, h = hs) => {
    if (dangHoi.current || saving || xacNhan) return;
    if (!h) return message.warning("Chọn một học viên trong danh sách");
    if (h.trang_thai_thu === "da_thu") return message.info("Học viên đã đóng đủ học phí");
    if (h.trang_thai === "bo_hoc") return message.warning("Học viên đã bỏ học — không thu phí");
    if (!st || st <= 0) return message.warning("Nhập số tiền thu");
    // Mở cửa sổ "Xác nhận thu phí" (thông tin học viên + giáo viên nộp hồ sơ)
    setXacNhan({ h, st });
  };
  const xacNhanThu = async ({ nguoi_nop, nguoi_nop_gv_id, ghi_chu }) => {
    const { h, st } = xacNhan || {};
    if (!h) return;
    setSaving(true);
    try {
      const r = await ktThuPhi(h.id, { so_tien: st, hinh_thuc: hinhThuc, nguoi_nop, nguoi_nop_gv_id, ghi_chu });
      message.success(`Đã thu phí — phiếu ${r.data.phieu.so_phieu}`);
      inHtml(phieuThuHtml(r.data.ho_so, r.data.phieu));
      qc.invalidateQueries({ queryKey: ["kt-hoc-vien", h.id] });
      setXacNhan(null);
      onDone?.();
    } catch (e) {
      message.error(errMsg(e, "Thu phí thất bại"));
    } finally {
      setSaving(false);
    }
  };
  const xacNhanModal = (
    <XacNhanThuPhiModal key={xacNhan ? `${xacNhan.h.id}-${xacNhan.st}` : "dong"} open={!!xacNhan} hs={xacNhan?.h} soTien={xacNhan?.st} loading={saving}
      tenHinhThuc={HINH_THUC.find((x) => x.key === hinhThuc)?.label}
      onCancel={() => !saving && setXacNhan(null)} onOk={xacNhanThu} />
  );

  const inPhieu = (h = hs) => {
    if (!h) return message.warning("Chọn một học viên trong danh sách");
    const p = h.phieu_thu?.[0];
    if (!p) return message.info("Học viên chưa có phiếu thu");
    inHtml(phieuThuHtml(h, p));
  };
  const thuNhanh = () => thu(hs?.con_lai);
  // Nút trên từng dòng của bảng
  const chayTheoDong = async (rid, fn) => {
    try {
      fn(await layHs(rid));
    } catch (e) {
      message.error(errMsg(e, "Không tải được hồ sơ"));
    }
  };
  const inPhieuDong = (rid) => chayTheoDong(rid, (h) => inPhieu(h));
  const thuNhanhDong = (rid) => chayTheoDong(rid, (h) => thu(h?.con_lai, h));

  // Phím tắt F2–F4 (chặn hành vi mặc định của trình duyệt)
  const hanhDong = useRef({});
  hanhDong.current = { F2: inPhieu, F3: thuNhanh, F4: onXemCongNo };
  useEffect(() => {
    const onKey = (e) => {
      const fn = hanhDong.current[e.key];
      if (!fn) return;
      e.preventDefault();
      fn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return { hs, saving, thu, inPhieu, thuNhanh, inPhieuDong, thuNhanhDong, xacNhanModal };
}

function NutLon({ icon, label, phim, from, to, color, onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex h-[54px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-[15px] font-bold text-white transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
      style={{ background: `linear-gradient(180deg, ${from}, ${to})`, color: "#fff", boxShadow: `0 6px 16px ${color}55, inset 0 1px 0 rgba(255,255,255,0.3)` }}>
      <span className="text-[20px]">{icon}</span>
      {label} ({phim})
    </button>
  );
}

function Dong({ label, hv, tien }) {
  return (
    <div className="grid grid-cols-[104px_minmax(84px,auto)_1fr] items-baseline gap-x-3 py-[2px] text-[14px]" style={{ color: C.text }}>
      <span>{label}</span>
      <span>{hv ?? 0} học viên</span>
      <span className="text-right text-[15px] font-bold tabular-nums" style={{ color: C.title }}>{fmtTien(tien ?? 0)}</span>
    </div>
  );
}

/** Nút trong cột "Thao tác" của từng dòng: In phiếu thu (F2) · Thu phí nhanh (F3) */
function ThaoTacDong({ r, tp }) {
  const coPhieu = (r.da_thu || 0) > 0;
  const thuDuoc = r.trang_thai_thu !== "da_thu" && r.trang_thai !== "bo_hoc" && !!r.con_lai;
  const nut = "flex h-8 w-8 items-center justify-center rounded-lg text-[14px] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35";
  const chan = (fn) => (e) => { e.stopPropagation(); fn(r.id); };
  return (
    <div className="flex items-center justify-center gap-1.5">
      <Tooltip title={coPhieu ? "In phiếu thu (F2)" : "Chưa có phiếu thu"}>
        <button type="button" aria-label="In phiếu thu" onClick={chan(tp.inPhieuDong)} disabled={!coPhieu} className={nut}
          style={{ background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, color: "#fff", boxShadow: `0 2px 6px ${C.primary}40` }}>
          <FaPrint />
        </button>
      </Tooltip>
      <Tooltip title={thuDuoc ? `Thu phí nhanh ${fmtTien(r.con_lai)} (F3)` : "Đã đóng đủ / chưa có giá"}>
        <button type="button" aria-label="Thu phí nhanh" onClick={chan(tp.thuNhanhDong)} disabled={!thuDuoc || tp.saving} className={nut}
          style={{ background: "linear-gradient(180deg, #2fc46c, #16A34A)", color: "#fff", boxShadow: "0 2px 6px rgba(22,163,74,0.3)" }}>
          <FaCreditCard />
        </button>
      </Tooltip>
    </div>
  );
}

/** Sóng xanh nhạt trang trí đáy trang */
function SongNen() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[220px] w-full" viewBox="0 0 1440 220" preserveAspectRatio="none">
      <path d="M0 120 C 260 60, 520 180, 820 120 S 1260 40, 1440 90 V220 H0Z" fill="#DCEBFF" opacity="0.7" />
      <path d="M0 160 C 300 110, 600 210, 900 160 S 1300 110, 1440 140 V220 H0Z" fill="#cfe3fd" opacity="0.6" />
      <path d="M0 195 C 360 160, 700 225, 1040 190 S 1380 170, 1440 185 V220 H0Z" fill="#c2dbfb" opacity="0.5" />
    </svg>
  );
}

// ─── Trang ─────────────────────────────
/** Phòng Kế toán — tách 2 màn: Mô-tô (mặc định, /ke-toan) và Ô-tô (oto, /ke-toan-o-to); mọi số liệu chỉ tính hồ sơ của loại xe đó */
export default function PhongKeToan({ oto = false }) {
  const loai = oto ? "oto" : "moto";
  const qc = useQueryClient();
  const now = useNow();
  const [tab, setTab] = useState("danh_sach");
  // mở từ "Quản lý đầu mối" -> Cập nhật thu phí: /ke-toan?search=...&dau_moi=...
  const [urlLoc] = useState(() => new URLSearchParams(window.location.search));
  const [searchText, setSearchText] = useState(() => urlLoc.get("search") || "");
  const [search, setSearch] = useState(() => urlLoc.get("search") || "");
  const [dauMoi, setDauMoi] = useState(() => urlLoc.get("dau_moi") || undefined);
  const [benGui, setBenGui] = useState(); // tiep_sinh | dao_tao
  const [hang, setHang] = useState();
  const [page, setPage] = useState({ page: 1, limit: 10 });
  const [checked, setChecked] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [chiTietId, setChiTietId] = useState(null);
  const [thuGon, setThuGon] = useState(false); // thu gọn ô thông tin học viên
  // Trang cố định 1 màn hình: đo chiều cao vùng bảng để chỉ bảng cuộn
  const bangRef = useRef(null);
  const [caoBang, setCaoBang] = useState(400);
  useEffect(() => {
    const el = bangRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setCaoBang(Math.floor(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [cotAn, setCotAn] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(COT_AN_KEY));
      return Array.isArray(v) ? v : COT_AN_MAC_DINH;
    } catch {
      return COT_AN_MAC_DINH;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(COT_AN_KEY, JSON.stringify(cotAn));
    } catch {
      /* bỏ qua */
    }
  }, [cotAn]);
  const hinhThuc = "tien_mat"; // panel mới không còn chọn hình thức thu -> mặc định tiền mặt

  const [ky, setKy] = useState("1m"); // mặc định 1 tháng
  const [kyTuChon, setKyTuChon] = useState(null); // [dayjs, dayjs]
  const [moLoc, setMoLoc] = useState(false);
  const khoang = useMemo(() => {
    if (ky === "tuy_chon") return kyTuChon ? { tu: kyTuChon[0].format("YYYY-MM-DD"), den: kyTuChon[1].format("YYYY-MM-DD") } : null;
    const homNay = dayjs();
    return { tu: KY.find((k) => k.key === ky).lui(homNay).format("YYYY-MM-DD"), den: homNay.format("YYYY-MM-DD") };
  }, [ky, kyTuChon]);
  const tenKy = ky === "tuy_chon"
    ? khoang ? `${dayjs(khoang.tu).format("DD/MM")} – ${dayjs(khoang.den).format("DD/MM/YYYY")}` : "chọn khoảng"
    : TEN_KY[ky];
  const { data: tkRes } = useQuery({
    queryKey: ["kt-thong-ke", khoang, benGui, loai], queryFn: () => getKtThongKe({ ...(khoang || {}), nguon: benGui, loai }), refetchInterval: 15000, staleTime: 0, placeholderData: keepPreviousData,
  });
  // Đợt gửi từ tiếp sinh còn học viên chờ kế toán duyệt
  const [dotOpen, setDotOpen] = useState(false);
  const [giaOpen, setGiaOpen] = useState(false);
  const [chOpen, setChOpen] = useState(false);
  // Chuyển hạng tiếp sinh gửi lên chờ kế toán duyệt
  const { data: chRes } = useQuery({ queryKey: ["kt-chuyen-hang", "cho_duyet", loai], queryFn: () => getKtChuyenHang({ trang_thai: "cho_duyet", loai }), refetchInterval: 15000, staleTime: 0 });
  const chCho = chRes?.data?.cho_duyet || 0;
  const { data: dotRes } = useQuery({ queryKey: ["kt-dot", loai], queryFn: () => getKtDot({ loai }), refetchInterval: 15000, staleTime: 0 });
  const dotChoDuyet = (dotRes?.data || []).filter((d) => d.cho_duyet > 0);
  // Số HV chờ duyệt theo bên gửi: Tiếp sinh / Đào tạo (nhập DS hàng loạt ở Vào khóa)
  const choTheoBen = (b) => dotChoDuyet.filter((d) => (d.nguon || "tiep_sinh") === b);
  const BEN_GUI = [
    { key: "tiep_sinh", label: "Tiếp sinh", dots: choTheoBen("tiep_sinh"), mau: [C.light, C.primary] },
    { key: "dao_tao", label: "Đào tạo", dots: choTheoBen("dao_tao"), mau: ["#9B5CF6", "#7C3AED"] },
  ].map((b) => ({ ...b, hv: b.dots.reduce((s, d) => s + d.cho_duyet, 0) }));
  const hvChoDuyet = dotChoDuyet.reduce((s, d) => s + d.cho_duyet, 0);
  const tk = tkRes?.data || {};

  const params = useMemo(() => ({ loai, tab, search: search || undefined, dau_moi: dauMoi, nguon: benGui, hang, ...(khoang || {}), ...page }), [loai, tab, search, dauMoi, benGui, hang, page, khoang]);
  const { data: listRes, isLoading, isFetching, isPlaceholderData } = useQuery({
    queryKey: ["kt-danh-sach", params],
    queryFn: () => getKtDanhSach(params),
    refetchInterval: 15000,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
  const rows = useMemo(() => listRes?.data || [], [listRes]);
  const dem = listRes?.dem || {};
  const total = listRes?.pagination?.total || 0;
  const soTrang = Math.max(1, Math.ceil(total / page.limit));

  useEffect(() => {
    if (rows.length && !rows.some((r) => r.id === selectedId)) setSelectedId(rows[0].id);
  }, [rows, selectedId]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["kt-thong-ke"] });
    qc.invalidateQueries({ queryKey: ["kt-danh-sach"] });
  };
  const doiTab = (k) => {
    setTab(k);
    setPage((p) => ({ ...p, page: 1 }));
    setChecked([]);
  };
  const doSearch = () => {
    setSearch(searchText.trim());
    setPage((p) => ({ ...p, page: 1 }));
  };
  const xemChuaThu = () => doiTab("cong_no");
  const tp = useThuPhi({ id: selectedId, hinhThuc, onDone: refresh, onXemCongNo: xemChuaThu });
  const [gopMo, setGopMo] = useState(0); // >0: mở Gộp phiếu thu (đổi key = làm mới)

  // Xuất Excel: dòng đã tick, không tick thì toàn bộ danh sách của tab hiện tại
  const xuatExcel = async () => {
    const hide = message.loading("Đang xuất Excel...", 0);
    try {
      let list;
      if (checked.length) list = rows.filter((r) => checked.includes(r.id));
      else {
        list = [];
        for (let p = 1; ; p++) {
          const res = await getKtDanhSach({ ...params, page: p, limit: 500 });
          list.push(...(res?.data || []));
          if (p >= (res?.pagination?.totalPages || 1)) break;
        }
      }
      if (!list.length) return message.info("Không có dữ liệu để xuất");
      const tatCa = list.map((r, i) => ({
        STT: i + 1,
        "Mã hồ sơ": r.ma_ho_so,
        "Họ và tên": r.ho_ten,
        CCCD: r.cccd || "",
        "Mã kế toán": maKeToan(r),
        "Điện thoại": r.dien_thoai || "",
        Hạng: r.hang || "",
        ...excelGplxKsk(r),
        "Năm sinh": fmtDate(r.ngay_sinh),
        "Địa chỉ": r.dia_chi || "",
        "Loại hình": r.loai_hinh || "",
        "Đầu mối": r.dau_moi || "",
        "Bên gửi": r.nguon_gui === "dao_tao" ? "ĐT" : "TS",
        "Khoá học": tenKhoa(r),
        "Số tiền phải thu": r.phai_thu ?? "",
        "Đã thu": r.da_thu || 0,
        "Còn phải thu": r.con_lai ?? "",
        "Thời gian nộp": r.thoi_gian_khai ? dayjs(r.thoi_gian_khai).format("HH:mm DD/MM/YYYY") : "",
        "Thời gian duyệt": r.duyet_at ? dayjs(r.duyet_at).format("HH:mm DD/MM/YYYY") : "",
        "Ngày nộp KT": r.nop_kt_at ? dayjs(r.nop_kt_at).format("HH:mm DD/MM/YYYY") : "",
        "Trạng thái": TRANG_THAI_THU[r.trang_thai_thu]?.label || "",
        "Người duyệt": r.nguoi_duyet || "",
      }));
      hide();
      // admin: chọn cột xuất (lưu lựa chọn cho lần sau)
      const data = await chonCotExcel(tatCa, "ke-toan");
      if (!data) return;
      const ws = XLSX.utils.json_to_sheet(data);
      ws["!cols"] = Object.keys(data[0]).map((k) => ({ wch: Math.min(40, Math.max(k.length + 2, ...data.map((d) => String(d[k] ?? "").length + 1))) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Thu phi");
      XLSX.writeFile(wb, `ke-toan-${tab}-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`);
    } catch (e) {
      message.error(errMsg(e, "Xuất Excel thất bại"));
    } finally {
      hide();
    }
  };

  // Cùng bộ cột với bảng Tiếp sinh (+ Thao tác); cột không "always" bật/tắt được
  const nowrap = (v) => <span className="whitespace-nowrap">{v}</span>;
  const COT = [
    { key: "stt", title: "STT", width: 52, align: "center", always: true, render: (_, __, i) => (page.page - 1) * page.limit + i + 1 },
    { key: "thoi_gian_khai", title: "Thời gian nộp", width: 140, render: (v) => nowrap(fmtDateTime(v) || "—") },
    { key: "duyet_at", title: "Thời gian duyệt", width: 140, render: (v) => nowrap(fmtDateTime(v) || "—") },
    { key: "ma_ho_so", title: "Mã hồ sơ", width: 150 },
    {
      key: "nguon_gui", title: "Bên gửi", width: 84, align: "center",
      render: (v) => (
        <Tooltip title={v === "dao_tao" ? "Đào tạo gửi (nhập DS hàng loạt ở Vào khóa)" : "Tiếp sinh gửi"}>
          <span className="inline-block min-w-[36px] rounded-full px-2 py-0.5 text-[12px] font-extrabold"
            style={v === "dao_tao" ? { background: "#F1EAFF", color: "#7C3AED" } : { background: "#DCEBFF", color: "#0646A8" }}>
            {v === "dao_tao" ? "ĐT" : "TS"}
          </span>
        </Tooltip>
      ),
    },
    {
      key: "ho_ten", title: "Họ và tên", width: 160, ellipsis: true, always: true,
      render: (v, r) => (
        <Tooltip title="Xem chi tiết học viên">
          <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedId(r.id); setChiTietId(r.id); }}
            className="max-w-full truncate text-left font-semibold underline-offset-2 hover:underline" style={{ color: C.sidebar }}>
            {v}
          </button>
        </Tooltip>
      ),
    },
    { key: "ngay_sinh", title: "Năm sinh", width: 100, render: (v) => nowrap(fmtDate(v)) },
    { key: "cccd", title: "CCCD", width: 140, render: (v, r) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap">{v}<TrungCccdIcon hs={r} /></span> },
    { key: "ma_ke_toan", title: "Mã kế toán", width: 150, render: (_, r) => <span className="whitespace-nowrap font-semibold">{maKeToan(r) || "—"}</span> },
    { key: "dien_thoai", title: "Điện thoại", width: 112, render: nowrap },
    { key: "dia_chi", title: "Địa chỉ", width: 200, ellipsis: { showTitle: true } },
    { key: "loai_hinh", title: "Loại hình", width: 150, ellipsis: { showTitle: true } },
    { key: "dau_moi", title: "Đầu mối", width: 170, ellipsis: { showTitle: true } },
    { key: "hang", title: "Hạng", width: 62, align: "center" },
    ...COT_GPLX_KSK,
    {
      key: "phai_thu", title: "Phải thu", width: 130, align: "right",
      render: (v, r) => (v === null ? <span style={{ color: C.sub }}>Chưa có giá</span> : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {r.chiet_khau > 0 && (
            <Tooltip title={`Học viên này được giảm trừ lệ phí ${fmtTien(r.chiet_khau)}${r.chiet_khau_phong ? ` (Phòng ${r.chiet_khau_phong})` : ""}`}>
              <FaTags className="text-[13px]" style={{ color: "#A21CAF" }} />
            </Tooltip>
          )}
          {fmtTien(v)}
        </span>
      )),
    },
    { key: "trang_thai", title: "Trạng thái", width: 130, align: "center", render: (_, r) => <TrangThaiTag value={r.trang_thai_thu} /> },
    { key: "nguoi_duyet", title: "Người duyệt", width: 170, ellipsis: { showTitle: true } },
  ];
  const columns = [
    ...COT.filter((c) => c.always || !cotAn.includes(c.key)).map((c) => ({ ...c, always: undefined, xuat: undefined, dataIndex: c.key === "stt" || c.key === "trang_thai" ? undefined : c.key })),
    { key: "thao_tac", title: "Thao tác", width: 96, align: "center", fixed: "right", render: (_, r) => <ThaoTacDong r={r} tp={tp} /> },
  ];
  const tableWidth = columns.reduce((t, c) => t + (c.width || 100), 44);

  const navBtn = "flex h-8 w-8 items-center justify-center rounded-md border bg-white text-[12px] transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="relative -m-4 flex h-[calc(100vh-64px)] min-h-[640px] flex-col gap-4 overflow-hidden px-4 pb-4 pt-3 sm:px-5"
      style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      {/* Ảnh nền khuôn viên phía sau tiêu đề + sóng đáy trang */}
      <img src={banner} alt="" aria-hidden
        className="pointer-events-none absolute -top-[4px] left-1/2 hidden h-[128px] w-auto max-w-none -translate-x-1/2 select-none lg:block"
        style={{ WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", WebkitMaskComposite: "source-in", maskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", maskComposite: "intersect", opacity: 0.8 }} />
      <SongNen />

      {/* Tiêu đề */}
      <div className="relative flex min-h-[64px] flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <IconCircle className="h-[58px] w-[58px] text-[28px]">
            <FaSackDollar style={{ color: C.primary, filter: "drop-shadow(0 3px 4px rgba(8,120,249,0.35))" }} />
          </IconCircle>
          <div>
            <div className="text-[26px] font-extrabold leading-tight" style={{ color: C.title }}>
              Phòng Kế toán{" "}
              <span className={`ml-1 rounded-lg px-2.5 py-0.5 align-middle text-[16px] ${oto ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>{oto ? "Ô-TÔ" : "MÔ-TÔ"}</span>
            </div>
            <div className="text-[15px]" style={{ color: C.text }}>Quản lý thu học phí và công nợ học viên</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {BEN_GUI.map((b) => (
            <Tooltip key={b.key} title={b.dots.length ? `${b.dots.length} đợt gửi — ${b.hv} học viên chờ duyệt thu` : `Xem các đợt gửi từ Phòng ${b.label}`}>
              <Badge count={b.hv} overflowCount={999}>
                <button type="button" onClick={() => setDotOpen(b.key)}
                  className="flex h-10 items-center gap-2 rounded-xl px-3.5 text-[14px] font-bold text-white transition hover:brightness-110"
                  style={{ background: `linear-gradient(180deg, ${b.mau[0]}, ${b.mau[1]})`, color: "#fff", boxShadow: `0 6px 16px ${b.mau[1]}55` }}>
                  {b.key === "dao_tao" ? <FaGraduationCap className="text-[16px]" /> : <FaClipboardList className="text-[16px]" />} {b.label}
                </button>
              </Badge>
            </Tooltip>
          ))}
          <Tooltip title={chCho ? `${chCho} học viên chuyển hạng chờ duyệt${chRes?.data?.cho_thu_hoan ? ` (${chRes.data.cho_thu_hoan} cần thu thêm / hoàn tiền)` : ""}` : "Chuyển hạng, chuyển học phí, bỏ học, vào khóa — ô tô + mô tô, lịch sử theo từng học viên"}>
            <Badge count={chCho} overflowCount={999}>
              <button type="button" onClick={() => setChOpen(true)}
                className="flex h-10 items-center gap-2 rounded-xl px-3.5 text-[14px] font-bold text-white transition hover:brightness-110"
                style={{ background: "linear-gradient(180deg, #F59E0B, #EA7A0C)", color: "#fff", boxShadow: "0 6px 16px #EA7A0C55" }}>
                <FaArrowsRotate className="text-[16px]" /> Chuyển/Bỏ học
              </button>
            </Badge>
          </Tooltip>
          <Tooltip title="Bảng giá học phí, phí khám sức khoẻ theo thời gian áp dụng">
            <button type="button" onClick={() => setGiaOpen(true)}
              className="flex h-10 items-center gap-2 rounded-xl border-2 bg-white px-3.5 text-[14px] font-bold transition hover:brightness-95"
              style={{ borderColor: C.primary, color: C.primary }}>
              <FaTags className="text-[16px]" /> Cài đặt giá
            </button>
          </Tooltip>
        </div>
        <div className="flex items-center gap-3">
          {/* Bấm cuốn lịch: chọn kỳ cho thẻ KPI (trừ Thu hôm nay) và cả 3 mục danh sách */}
          <Popover trigger="click" placement="bottomRight" open={moLoc} onOpenChange={setMoLoc}
            content={(
              <div className="flex w-[260px] flex-col gap-2">
                <div className="text-[13px] font-bold" style={{ color: C.title }}>Thời gian thống kê</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {KY.map((k) => (
                    <button key={k.key} type="button" onClick={() => { setKy(k.key); if (k.key !== "tuy_chon") setMoLoc(false); }}
                      className="h-8 rounded-lg border text-[13px] font-semibold transition"
                      style={ky === k.key ? { background: C.primary, color: "#fff", borderColor: C.primary } : { background: "#fff", color: C.title, borderColor: C.border }}>
                      {k.label}
                    </button>
                  ))}
                </div>
                {ky === "tuy_chon" && (
                  <DatePicker.RangePicker format="DD/MM/YYYY" value={kyTuChon} allowClear={false} placeholder={["Từ ngày", "Đến ngày"]}
                    onChange={(v) => { setKyTuChon(v); if (v) setMoLoc(false); }} disabledDate={(d) => d.isAfter(dayjs(), "day")} />
                )}
              </div>
            )}>
            <Tooltip title={`Thời gian thống kê: ${tenKy}`}>
              <button type="button" aria-label="Chọn thời gian thống kê" className="relative">
                <IconCircle className="h-[44px] w-[44px] text-[20px] transition hover:brightness-95"><FaRegCalendarDays /></IconCircle>
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold text-white"
                  style={{ background: C.primary }}>{KY.find((k) => k.key === ky)?.label}</span>
              </button>
            </Tooltip>
          </Popover>
          <div className="leading-tight" style={{ color: C.title }}>
            <div className="text-[14px]">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
            <div className="text-[22px] font-extrabold tabular-nums">{now.format("HH:mm:ss")}</div>
          </div>
          <span className="mx-1 h-9 w-px" style={{ background: C.border }} />
          <IconCircle className="h-[44px] w-[44px] text-[20px]"><FaUserTie /></IconCircle>
        </div>
      </div>

      {/* Thẻ KPI */}
      <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={<FaUsers />} label="Chờ thu phí" value={benGui ? BEN_GUI.find((b) => b.key === benGui)?.hv || 0 : hvChoDuyet} color="#1684F5"
          onClick={() => setDotOpen(benGui || BEN_GUI.find((b) => b.hv)?.key || "tiep_sinh")}
          bg="linear-gradient(100deg, #DDEBFF 0%, #EEF5FF 65%, #E2EEFF 100%)" tile="linear-gradient(160deg,#4FA3FF,#1684F5 55%,#0A62D6)"
          delta={<span className="truncate text-[13px] font-medium" style={{ color: C.text }}>{benGui === "dao_tao" ? "Đào tạo gửi" : benGui ? "Tiếp sinh gửi" : "Tiếp sinh + Đào tạo gửi"}, chờ KT duyệt</span>} />
        <StatCard icon={<FaCircleCheck />} label="Đã thu" value={tk.hv_thu_ky ?? 0} color="#16B85B"
          bg="linear-gradient(100deg, #DDF6E7 0%, #EFFBF3 65%, #DCF5E6 100%)" tile="linear-gradient(160deg,#4AD683,#16B85B 55%,#0E9446)"
          delta={<Delta value={tk.pct_hv_thu} text="so với kỳ trước" />} />
        <StatCard icon={<FaWallet />} label="Chưa thu" value={tk.cho_thu_ky ?? 0} color="#FF8B18"
          bg="linear-gradient(100deg, #FFEBD6 0%, #FFF5EA 65%, #FFE9D2 100%)" tile="linear-gradient(160deg,#FFB05A,#FF8B18 55%,#EC6A00)"
          delta={<span className="truncate text-[13px] font-medium" style={{ color: C.text }}>Cần thu: <b className="text-[14px]" style={{ color: "#EC6A00" }}>{fmtTien(tk.tien_cho_thu_ky ?? 0)}</b></span>} />
        <StatCard icon={<FaDatabase />} label="Tổng thu" value={fmtTien(tk.tien_ky ?? 0)} color="#873FF0"
          bg="linear-gradient(100deg, #EDE3FF 0%, #F6F0FF 65%, #EAE0FE 100%)" tile="linear-gradient(160deg,#A874FF,#873FF0 55%,#6A22D6)"
          delta={<Delta value={tk.pct_tien} text="so với kỳ trước" />} />
        <StatCard icon={<FaMoneyBill1 />} label="Thu hôm nay" value={fmtTien(tk.tien_hom_nay ?? 0)} color="#0D9C9C"
          bg="linear-gradient(100deg, #D6F4F2 0%, #ECFAF9 65%, #D3F1EF 100%)" tile="linear-gradient(160deg,#3FD1C9,#12AFA8 55%,#0A8A85)"
          delta={<span className="text-[13px] font-medium" style={{ color: C.text }}>{tk.hv_thu_hom_nay ?? 0} học viên đã đóng</span>} />
      </div>

      {/* Cột trái: danh sách + tổng quan/nút · Cột phải: thông tin học viên + nhập tiền */}
      <div className="relative grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className={`${CARD} flex min-h-0 min-w-0 flex-1 flex-col p-3`} style={cardStyle}>
            {/* Thanh số liệu: tách Tiếp sinh (đã nhập / chờ thu) và Kế toán (đã thu / chưa thu) */}
            <ThanhSoLieu tab={tab} dem={dem} onTab={doiTab} />
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Select allowClear placeholder="Tiếp sinh / Đào tạo" value={benGui} style={{ width: 170, height: 40 }}
                  onChange={(v) => { setBenGui(v); setPage((p) => ({ ...p, page: 1 })); }}
                  options={[{ value: "tiep_sinh", label: "Tiếp sinh" }, { value: "dao_tao", label: "Đào tạo" }]} />
                <ChonDauMoi style={{ width: 180, height: 40 }} value={dauMoi}
                  onChange={(v) => { setDauMoi(v); setPage((p) => ({ ...p, page: 1 })); }} />
                <Select allowClear placeholder="Tất cả hạng" value={hang} style={{ width: 140, height: 40 }}
                  onChange={(v) => { setHang(v); setPage((p) => ({ ...p, page: 1 })); }}
                  options={(oto ? HANG_LOC_OTO : HANG_LOC_MOTO).map((h) => ({ value: h, label: `Hạng ${h}` }))} />
                <div className="flex h-10 min-w-[240px] flex-1 overflow-hidden rounded-lg border bg-white transition focus-within:border-[#0878F9]" style={{ borderColor: C.border }}>
                  <Input variant="borderless" allowClear placeholder="Tìm theo tên, CCCD, mã hồ sơ..." value={searchText}
                    className="!h-full flex-1 !text-[14px]"
                    onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) { setSearch(""); setPage((p) => ({ ...p, page: 1 })); } }}
                    onPressEnter={doSearch} />
                  <button type="button" onClick={doSearch} aria-label="Tìm kiếm"
                    className="flex w-11 shrink-0 items-center justify-center text-[16px] text-white transition hover:brightness-110"
                    style={{ background: C.primary, color: "#fff" }}>
                    <FaMagnifyingGlass />
                  </button>
                </div>
                <Popover trigger="click" placement="bottomRight" title="Hiển thị cột"
                  content={(
                    <div className="flex w-48 flex-col gap-1">
                      {COT.filter((c) => !c.always).map((c) => (
                        <Checkbox key={c.key} checked={!cotAn.includes(c.key)}
                          onChange={(e) => setCotAn((a) => (e.target.checked ? a.filter((k) => k !== c.key) : [...a, c.key]))}>
                          {c.title}
                        </Checkbox>
                      ))}
                      <button type="button" className="mt-1 text-left text-[13px] font-semibold disabled:opacity-40" style={{ color: C.primary }}
                        disabled={!cotAn.length} onClick={() => setCotAn([])}>Hiện tất cả</button>
                    </div>
                  )}>
                  <button type="button"
                    className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border bg-white px-3.5 text-[14px] font-semibold transition hover:border-blue-400"
                    style={{ borderColor: C.border, color: C.title }}>
                    <FaGear className="text-[15px]" style={{ color: C.primary }} /> Cột{cotAn.length ? ` (ẩn ${cotAn.length})` : ""}
                  </button>
                </Popover>
                <Tooltip title={checked.length ? `Lập 1 phiếu thu cho ${checked.length} học viên đã tick` : "Tick học viên, hoặc thu gộp theo đầu mối"}>
                  <button type="button" onClick={() => setGopMo((n) => n + 1)}
                    className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border bg-white px-3.5 text-[14px] font-semibold transition hover:border-blue-400"
                    style={{ borderColor: C.border, color: C.title }}>
                    <FaLayerGroup className="text-[16px]" style={{ color: C.primary }} /> Gộp phiếu thu{checked.length ? ` (${checked.length})` : ""}
                  </button>
                </Tooltip>
                <Tooltip title={checked.length ? `Xuất ${checked.length} dòng đã chọn` : "Xuất toàn bộ danh sách của mục đang xem"}>
                  <button type="button" onClick={xuatExcel}
                    className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border bg-white px-3.5 text-[14px] font-semibold transition hover:border-green-500"
                    style={{ borderColor: C.border, color: C.title }}>
                    <FaFileExcel className="text-[20px] text-green-600" /> Xuất Excel{checked.length ? ` (${checked.length})` : ""}
                  </button>
                </Tooltip>
              </div>
            </div>
            <div ref={bangRef} className="min-h-0 flex-1">
            <Table
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={rows}
              loading={isLoading || (isFetching && isPlaceholderData)}
              scroll={{ x: tableWidth, y: Math.max(120, caoBang - 44) }}
              rowSelection={{ selectedRowKeys: checked, onChange: setChecked, columnWidth: 44 }}
              // bấm dòng = chọn học viên; bấm vào tên mới mở chi tiết
              onRow={(r) => ({ onClick: () => setSelectedId(r.id), className: "cursor-pointer" })}
              // đã thu tiền -> nền xanh lá; đang chọn -> xanh dương
              rowClassName={(r) => {
                // bỏ học -> tô đỏ
                if (r.trang_thai === "bo_hoc") return r.id === selectedId ? "[&>td]:!bg-red-200" : "[&>td]:!bg-red-100 hover:[&>td]:!bg-red-200";
                const daThu = r.trang_thai_thu === "da_thu" || r.trang_thai_thu === "thu_thieu";
                if (daThu) return r.id === selectedId ? "[&>td]:!bg-[#7FCF9C]" : "[&>td]:!bg-[#A8E0BC] hover:[&>td]:!bg-[#95D8AD]";
                return r.id === selectedId ? "[&>td]:!bg-[#EAF3FF]" : "";
              }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có học viên — học viên được tiếp sinh duyệt sẽ hiện ở đây" /> }}
              components={{
                header: {
                  cell: (props) => (
                    <th {...props} style={{ ...props.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 14, whiteSpace: "nowrap", padding: "7px 8px", borderColor: TABLE_HEAD, borderInlineEnd: "1px solid rgba(255,255,255,0.18)" }} />
                  ),
                },
              }}
              className="overflow-hidden rounded-xl border [&_.ant-table-tbody_td]:!border-[#E6EEF9] [&_.ant-table-tbody>tr.ant-table-row>td]:!py-[9px] [&_.ant-table-tbody_td]:!text-[15px] [&_.ant-table-tbody_td]:!text-[#263B5E] [&_.ant-table-tbody_td]:!whitespace-nowrap [&_.ant-table-tbody_td+td]:!border-l"
              style={{ borderColor: C.border }}
              pagination={false}
            />
            </div>
            {/* Nút thao tác + phân trang */}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-[15px]" style={{ color: C.text }}>
                Hiển thị {total ? (page.page - 1) * page.limit + 1 : 0} - {Math.min(page.page * page.limit, total)} trong tổng số {total} hồ sơ
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={page.page <= 1} onClick={() => setPage((p) => ({ ...p, page: 1 }))}><FaAnglesLeft /></button>
                <Pagination size="small" current={page.page} pageSize={page.limit} total={total} showSizeChanger={false}
                  onChange={(p) => setPage((s) => ({ ...s, page: p }))}
                  className="[&_.ant-pagination-item]:!h-8 [&_.ant-pagination-item]:!min-w-8 [&_.ant-pagination-item]:!rounded-md [&_.ant-pagination-item]:!border-[#D7E5F8] [&_.ant-pagination-item]:!leading-[30px] [&_.ant-pagination-item-active]:!border-[#0878F9] [&_.ant-pagination-item-active]:!bg-[#0878F9] [&_.ant-pagination-item-active_a]:!text-white [&_.ant-pagination-next]:!h-8 [&_.ant-pagination-next]:!min-w-8 [&_.ant-pagination-next]:!rounded-md [&_.ant-pagination-next]:!border [&_.ant-pagination-next]:!border-[#D7E5F8] [&_.ant-pagination-prev]:!h-8 [&_.ant-pagination-prev]:!min-w-8 [&_.ant-pagination-prev]:!rounded-md [&_.ant-pagination-prev]:!border [&_.ant-pagination-prev]:!border-[#D7E5F8]" />
                <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={page.page >= soTrang} onClick={() => setPage((p) => ({ ...p, page: soTrang }))}><FaAnglesRight /></button>
                <Select value={page.limit} onChange={(l) => setPage({ page: 1, limit: l })} className="ml-1 w-[104px]"
                  options={[10, 20, 50, 100].map((n) => ({ value: n, label: `${n} / trang` }))} />
              </div>
            </div>
          </div>

        </div>

        <div className="flex min-h-0 min-w-0 flex-col">
          {/* Cao bằng khung bảng bên trái; nội dung dài thì cuộn trong khung */}
          <div className={`${CARD} flex min-h-0 flex-col overflow-hidden ${thuGon ? "" : "flex-1"}`} style={cardStyle}>
            <button type="button" onClick={() => setThuGon((v) => !v)}
              className="flex items-center gap-2.5 px-4 py-3 text-left text-[17px] font-bold text-white"
              style={{ background: `linear-gradient(90deg, ${C.sidebar}, ${C.primary} 70%, ${C.light})`, color: "#fff" }}>
              <FaSackDollar className="text-[20px]" />
              <span className="flex-1">Thông tin học viên</span>
              {thuGon ? <FaChevronDown /> : <FaChevronUp />}
            </button>
            {!thuGon && (
              <div className="flex min-h-0 flex-1 flex-col">
                <ThongTinHocVien id={selectedId} onChanged={refresh} tp={tp} onChiTiet={setChiTietId} />
              </div>
            )}
          </div>
        </div>
      </div>

      <GopPhieuThuModal key={`gop${gopMo}`} open={gopMo > 0} loai={loai} dsChon={rows.filter((r) => checked.includes(r.id))}
        onClose={() => setGopMo(0)} onDone={() => { setGopMo(0); setChecked([]); refresh(); }} />
      <ChiTietHocVienModal id={chiTietId} open={!!chiTietId} onClose={() => setChiTietId(null)} onChanged={refresh}
        onThu={(h) => { setChiTietId(null); tp.thu(h.con_lai, h); }} />
      <BangGiaModal open={giaOpen} onClose={() => setGiaOpen(false)} chiLoai={loai} />
      <ChuyenHangKtModal open={chOpen} onClose={() => setChOpen(false)} loai={loai} />
      {tp.xacNhanModal}
      <DuyetDotModal open={!!dotOpen} nguon={dotOpen || "tiep_sinh"} loai={loai} onClose={() => setDotOpen(false)} onChanged={refresh} />
    </div>
  );
}
