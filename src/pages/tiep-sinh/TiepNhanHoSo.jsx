import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AutoComplete, Button, Checkbox, DatePicker, Dropdown, Empty, Form, Image, Input, Modal, Select, Spin, Tag, Tooltip, message,
} from "antd";
import {
  CheckOutlined, CameraFilled, ReloadOutlined, PictureOutlined, SearchOutlined, ScanOutlined,
  FileTextOutlined, RollbackOutlined, RightOutlined, CheckCircleFilled, CloseCircleFilled,
  PrinterOutlined, PlusOutlined, IdcardOutlined, UserOutlined, ExclamationCircleFilled,
  SafetyCertificateFilled, ArrowLeftOutlined, ThunderboltFilled, UndoOutlined,
  SyncOutlined, QrcodeOutlined, SettingOutlined, CloseOutlined, FileWordOutlined, LeftOutlined, DownOutlined,
  DownloadOutlined, DeleteOutlined, FolderOpenOutlined,
  LockOutlined,
} from "@ant-design/icons";
import {
  FaUser, FaRegCalendarAlt, FaRegIdCard, FaPhoneAlt, FaHome, FaGraduationCap, FaCar,
  FaPrint, FaCamera, FaCheck, FaClipboardCheck, FaMoneyBillWave, FaHeartbeat, FaIdCard, FaSitemap, FaUsers, FaRegCommentDots, FaRegClock,
} from "react-icons/fa";
import dayjs from "dayjs";
import {
  getChiTietHoSo, taoHoSo, capNhatHoSo, capNhatAnhHoSo, duyetHoSo, traBoSungHoSo, moLaiHoSo,
  ghiNhanInHoSo, xoaHoSo, getDanhSachHoSo, getThongKeTiepSinh, getCauHinhTiepSinh, getDauMoiTiepSinh, errMsg,
} from "../../apis/apiTiepSinh";
import {
  BLUE, BLUE_DARK, LOAI_HINH_OPTIONS, LuongTsContext, useLuongOto, loaiHinhTheoLuong, khoaHocTheoLuong, loaiLuong, KHAM_SK_OPTIONS, KHAM_SK_TU_KHAM, tinhPhaiThu, fmtTien, hangTuLoaiHinh, NGUON_META, TRANG_THAI_HIEN_THI, trangThaiHienThi, chiTietTrangThai, WEEKDAYS, useNow, StatusTag, CccdScanModal,
  HoSoDetailModal, TraBoSungModal, fmtDate, fmtDateTime, toPortraitDataUrl, fileToPortraitDataUrl, taiAnhHoSo,
  DAU_MOI_MAC_DINH, goiYDauMoi, kiemTraSo, KHAM_SK_TRUNG_TAM,
} from "./tiepSinhShared";
import { CauHinhModal, DongBoModal, QrKhaiModal } from "./tiepSinhModals";
import OcrCccdModal from "./OcrCccdModal";
import { NghiepVuButtons, coNghiepVu } from "./NghiepVuHoSo";
import { DauMoiGiaoVienInput } from "./DauMoiGiaoVien";
import { ChietKhauNote } from "./ChietKhau";
import { CaiDatChupAnhModal, camConstraints, docCaiDatCamera, luuAnhVaoThuMuc, useThuMuc } from "./CaiDatChupAnh";
import CaiDatBieuMauModal from "./CaiDatBieuMauModal";
import { mauTheoHang, mauMacDinh, dsMauIn, renderForms, printForms, downloadWord, ngayLamDonMacDinh, laHoSoOto } from "./mauDon";

const STEPS = [
  { title: "Thông tin học viên", icon: <FaUser /> },
  { title: "Chụp ảnh", icon: <FaCamera /> },
  { title: "Duyệt hồ sơ", icon: <FaClipboardCheck /> },
  { title: "In hồ sơ", icon: <FaPrint /> },
];

// 0 Thông tin · 1 Chụp ảnh · 2 Duyệt · 3 In
function suggestStep(hs) {
  if (!hs) return 0;
  if (hs.trang_thai === "da_duyet" || hs.trang_thai === "da_in") return 3;
  // hồ sơ chờ duyệt / cần bổ sung: mở ở bước Thông tin học viên để NV kiểm tra trước
  return 0;
}

/** Danh sách đầu mối chuẩn (NV đã nhập trước đây) */
function useDauMoi() {
  const { data } = useQuery({ queryKey: ["tiep-sinh-dau-moi"], queryFn: getDauMoiTiepSinh, staleTime: 60000 });
  return data?.data || [];
}

const LOAI_DM = [
  { v: "LK", label: "LK", icon: <FaUser />, mo_ta: "Từ giáo viên liên kết (ưu tiên)" },
  { v: "TT", label: "TT", icon: <FaHome />, mo_ta: "Trung tâm (mặc định nếu không có thông tin)" },
  { v: "CBNV", label: "CBNV", icon: <FaUsers />, mo_ta: "Cán bộ nhân viên — chọn khi NV sửa (chuyển từ LK nếu cần)" },
];

/**
 * Thông tin tuyển sinh (luồng ô tô, nằm ở khung "Thông tin học viên"): khoá học, đầu mối LK / TT / CBNV,
 * giáo viên liên kết / CBNV, ghi chú. Giá trị trong ( ) là thông tin HV đã khai / mặc định — NV xác nhận hoặc sửa.
 * Các ô gắn vào form chính (Form.Item ẩn) qua form.setFieldsValue.
 */
/** Chọn loại hình đầu mối LK / TT / CBNV (Form.Item "loai_dau_moi") */
function LoaiDauMoiInput({ value, onChange, disabled }) {
  const loai = value || "TT";
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {LOAI_DM.map((o) => {
        const on = loai === o.v;
        return (
          <Tooltip key={o.v} title={o.mo_ta}>
            <button type="button" disabled={disabled} onClick={() => onChange?.(o.v)}
              className="flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[14px] font-bold transition disabled:cursor-not-allowed disabled:opacity-60"
              style={on ? { borderColor: BLUE, background: "#EEF4FF", color: BLUE } : { borderColor: "#d7dde8", color: "#334155" }}>
              <span className="flex h-4 w-4 items-center justify-center rounded-full border-2" style={{ borderColor: on ? BLUE : "#94a3b8" }}>
                {on && <span className="h-2 w-2 rounded-full" style={{ background: BLUE }} />}
              </span>
              {o.icon} {o.label}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

/**
 * Thông tin tuyển sinh (luồng ô tô, hiển thị ở khung "Thông tin học viên" qua portal): khoá học, đầu mối LK / TT / CBNV,
 * giáo viên liên kết / CBNV, ghi chú. Các ô là Form.Item thật của form chính (gõ tiếng Việt không bị lỗi).
 * Giá trị trong ( ) là thông tin HV đã khai / mặc định — NV xác nhận hoặc sửa.
 */
function TuyenSinhCard({ hs, khoa, form }) {
  const khaiDm = hs?.dau_moi_khai;
  const nhan = "mb-1 font-bold text-slate-800";
  return (
    <div className="flex shrink-0 flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white text-[14px] shadow-sm">
      <div className="flex shrink-0 items-center gap-2.5 bg-blue-50/70 px-3 py-1.5">
        <FaSitemap className="text-[16px]" style={{ color: BLUE }} />
        <span className="font-extrabold" style={{ color: BLUE_DARK }}>Thông tin tuyển sinh</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 py-2 [&_.ant-form-item]:!mb-0">
        {/* khoá học không hiện: giữ giá trị (mặc định theo luồng) để lưu cùng hồ sơ */}
        <Form.Item name="khoa_hoc" hidden><Input /></Form.Item>
        <Form.Item name="dau_moi_gv_id" hidden><Input /></Form.Item>
        <div className="grid grid-cols-1 items-start gap-x-3 gap-y-2 xl:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)]">
          <div>
            <div className={`${nhan} flex h-6 items-center`}>Loại hình</div>
            <Form.Item name="loai_dau_moi">
              <LoaiDauMoiInput disabled={khoa} />
            </Form.Item>
          </div>
          {/* tên đầu mối luôn hiện, với cả TT / LK / CBNV */}
          <div className="min-w-0">
            <div className={`${nhan} flex h-6 items-center gap-x-2 overflow-hidden whitespace-nowrap`} style={{ color: BLUE_DARK }}>
              <span className="flex items-center gap-1.5"><FaUser style={{ color: BLUE }} /> Đầu mối tuyển sinh</span>
              {khaiDm && <span className="font-normal italic text-slate-500">HV khai: ({khaiDm})</span>}
            </div>
            <Form.Item name="dau_moi">
              <DauMoiGiaoVienInput disabled={khoa} form={form} />
            </Form.Item>
          </div>
          {/* CTV của thầy nộp hồ sơ hộ — để trống, tiếp sinh tự nhập nếu có */}
          <div className="min-w-0">
            <div className={`${nhan} flex h-6 items-center gap-1.5 whitespace-nowrap`} style={{ color: BLUE_DARK }}>
              <FaUsers style={{ color: BLUE }} /> CTV <span className="font-normal italic text-slate-500">(nếu có)</span>
            </div>
            <Form.Item name="ctv">
              <Input placeholder="Nhập tên CTV" maxLength={255} allowClear />
            </Form.Item>
          </div>
        </div>
        {/* mã tính tiền không hiện: tự sinh theo hạng + loại đầu mối */}
        <div>
          <div className={`${nhan} flex items-center gap-1.5`}><FaRegCommentDots style={{ color: BLUE }} /> Ghi chú</div>
          <Form.Item name="ghi_chu">
            <Input placeholder="Nhập ghi chú (nếu có)" />
          </Form.Item>
        </div>
      </div>
    </div>
  );
}

/**
 * Ô tô: "Số tiền phải thu" ở tiếp sinh = TSHS (+ TSSK khi khám theo lịch trung tâm), tính ngay theo form đang nhập.
 * Học phí theo mã do kế toán thu -> không hiện ở đây.
 */
function GiaTienOto({ form, hs }) {
  const { data } = useQuery({ queryKey: ["tiep-sinh-cau-hinh"], queryFn: getCauHinhTiepSinh, staleTime: 60000 });
  const loai_hinh = Form.useWatch("loai_hinh", form);
  const kham_suc_khoe = Form.useWatch("kham_suc_khoe", form);
  const loai_dau_moi = Form.useWatch("loai_dau_moi", form);
  const dau_moi = Form.useWatch("dau_moi", form);
  const t = tinhPhaiThu({
    loai_hinh, kham_suc_khoe, loai_dau_moi, dau_moi, thoi_gian_khai: hs?.thoi_gian_khai,
    tong_thu: hs?.tong_thu, tien_duoc_chuyen: hs?.tien_duoc_chuyen, chiet_khau: hs?.chiet_khau, trang_thai: hs?.trang_thai,
  }, data?.data || {});
  if (!t) return null;
  const chiTiet = [t.phiKhac ? `TSHS ${fmtTien(t.phiKhac)}` : null, t.phiKham ? `TSSK ${fmtTien(t.phiKham)}` : null].filter(Boolean).join(" + ")
    + (t.duocChuyen ? ` − được chuyển ${fmtTien(t.duocChuyen)}` : "") + (t.chietKhau ? ` − chiết khấu ${fmtTien(t.chietKhau)}` : "");
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-orange-700"><FaMoneyBillWave /> Số tiền phải thu</div>
        {t.boHoc ? (
          <div className="truncate text-xs text-slate-500">Học viên bỏ học</div>
        ) : chiTiet && <div className="truncate text-xs text-slate-500">{chiTiet}</div>}
      </div>
      <div className="shrink-0 text-xl font-extrabold text-orange-600">
        {t.boHoc ? fmtTien(0) : !loai_hinh ? <span className="text-sm font-semibold italic text-red-500">Chưa chọn hạng</span>
          : t.tong === null ? <span className="text-sm font-semibold italic text-red-500">Chưa cài bảng giá (Cài đặt giá)</span>
          : fmtTien(Math.max(0, t.conLai))}
      </div>
    </div>
  );
}

/** Dòng trạng thái KT / Khoá: có -> nội dung (xanh), chưa -> X (đỏ) */
function DongTrangThai({ label, children, title }) {
  return (
    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-700" title={title}>
      <span className="shrink-0">{label}:</span>
      {children ? (
        <span className="flex min-w-0 items-center gap-1 truncate font-bold text-green-700"><CheckCircleFilled className="shrink-0" /> {children}</span>
      ) : (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-red-100 text-[12px] font-extrabold text-red-500">X</span>
      )}
    </div>
  );
}

/** Tên khoá HV đã vào (Đào tạo xếp lớp) */
const tenKhoaDaVao = (hs) => {
  const l = hs?.lop_vao_khoa || {};
  return [l.hang, l.khoa].filter(Boolean).join(" - ") || (hs?.vao_khoa || hs?.lop_id ? "Đã vào khoá" : "");
};

// ─── Khung có tiêu đề nền xanh (như ảnh mẫu) ─────────────────────
function BluePanel({ title, icon, extra, children, className = "", bodyClassName = "p-4" }) {
  return (
    <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_6px_24px_rgba(23,64,140,0.10)] ${className}`}>
      <div className="flex items-center justify-between gap-2 px-5 py-3 text-white" style={{ background: "linear-gradient(90deg, #1b56c9 0%, #2f74ea 60%, #5a95f2 100%)" }}>
        <div className="flex items-center gap-3 text-[19px] font-bold">
          <span className="text-[22px]">{icon}</span>
          {title}
        </div>
        {extra}
      </div>
      <div className={`min-h-0 flex-1 overflow-auto ${bodyClassName}`}>{children}</div>
    </div>
  );
}

function IntakeHeader({ menu }) {
  const now = useNow();
  const oto = useLuongOto();
  const name = sessionStorage.getItem("name") || sessionStorage.getItem("username") || "Nhân viên";
  return (
    <div className="relative shrink-0 overflow-hidden rounded-2xl px-5 py-3 text-white shadow-md"
      style={{ background: "linear-gradient(100deg, #0e3b9c 0%, #1d5fd6 45%, #4b8cf3 100%)" }}>
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #fff 0%, transparent 70%)" }} />
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-5">
          <div className="flex flex-col items-center">
            <img src="/logo.png" alt="Lập Phương Thành" className="h-12 w-auto object-contain" />
            <span className="mt-0.5 text-[11px] font-medium tracking-wide text-blue-100">Trung tâm GDNN&amp;SHLX</span>
          </div>
          <div className="h-14 w-px bg-white/40" />
          <div>
            <div className="text-[26px] font-extrabold leading-tight">
              Hệ thống tiếp nhận hồ sơ học viên{" "}
              {oto !== null && <span className="ml-1 rounded-lg bg-white/20 px-2.5 py-0.5 align-middle text-[16px]">{oto ? "Ô TÔ" : "MÔ TÔ"}</span>}
            </div>
            <div className="text-[15px] italic text-blue-100">Nhanh chóng <span className="mx-1">•</span> Chính xác <span className="mx-1">•</span> Thân thiện</div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-5">
          <div className="flex items-center gap-3">
            <FaRegCalendarAlt className="text-[34px]" />
            <div className="leading-tight">
              <div className="text-[15px] text-blue-50">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
              <div className="text-[26px] font-bold tabular-nums">{now.format("HH:mm:ss")}</div>
            </div>
          </div>
          <div className="h-12 w-px bg-white/40" />
          <Dropdown trigger={["click"]} menu={menu}>
            <button type="button" className="flex items-center gap-3 rounded-xl px-2 py-1 text-left hover:bg-white/10">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl" style={{ color: BLUE }}>
                <UserOutlined />
              </span>
              <span className="leading-tight">
                <span className="block text-[16px] font-bold">{name}</span>
                <span className="block text-[13px] text-blue-100">Nhân viên tiếp sinh</span>
              </span>
              <DownOutlined className="text-sm" />
            </button>
          </Dropdown>
        </div>
      </div>
    </div>
  );
}

// ─── Thanh các bước ─────────────────────────────────────
function StepBar({ step, maxStep, onChange }) {
  return (
    <div className="flex shrink-0 items-center gap-1 overflow-x-auto rounded-2xl bg-white/70 px-3 py-3 shadow-sm backdrop-blur">
      <button type="button" disabled={step === 0} onClick={() => onChange(step - 1)}
        className="mr-1 flex h-8 w-6 shrink-0 items-center justify-center text-lg text-blue-300 hover:text-blue-600 disabled:opacity-30">
        <LeftOutlined />
      </button>
      {STEPS.map((s, i) => {
        const done = i < step;
        const active = i === step;
        const enabled = i <= maxStep;
        return (
          <div key={s.title} className="flex min-w-0 flex-1 items-center gap-1">
            <button
              type="button"
              disabled={!enabled}
              onClick={() => onChange(i)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[16px] transition ${
                active ? "border-2 bg-white shadow-md" : "border-2 border-transparent"
              } ${enabled ? "cursor-pointer hover:bg-blue-50" : "cursor-not-allowed opacity-60"}`}
              style={active ? { borderColor: BLUE } : undefined}
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ background: done || active ? BLUE : "#c7d2e0" }}
              >
                {done ? <CheckOutlined /> : active ? i + 1 : <span className="text-[13px]">{s.icon}</span>}
              </span>
              <span
                className="hidden items-center gap-1.5 whitespace-nowrap font-semibold md:inline-flex"
                style={{ color: done || active ? BLUE_DARK : "#94a3b8" }}
              >
                {active && s.icon}
                {s.title}
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <div className="h-0.5 min-w-4 flex-1" style={{ background: i < step ? BLUE : "#dbe3ef" }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Khung thông tin học viên bên trái ─────────────────────────────
function InfoRow({ icon, label, value, extra, gon = false }) {
  return (
    <div className={`flex items-start ${gon ? "gap-2 py-0.5 text-[14px]" : "gap-3 py-1.5"}`}>
      <span className={`mt-0.5 shrink-0 ${gon ? "w-4 text-[14px]" : "w-5 text-base"}`} style={{ color: BLUE }}>{icon}</span>
      <span className={`shrink-0 font-bold text-slate-700 ${gon ? "w-[96px] whitespace-nowrap" : "w-28"}`}>{label}</span>
      <span className={`min-w-0 flex-1 font-semibold text-slate-800 ${gon ? "truncate" : ""}`}>
        {value || <span className="font-normal italic text-red-400">Chưa có</span>} {extra}
      </span>
    </div>
  );
}

/** "Chưa đủ 18 tuổi ..." | null */
function canhBaoTuoi(ngaySinh) {
  if (!ngaySinh) return null;
  const d = dayjs(ngaySinh);
  if (!d.isValid()) return null;
  const tuoi = dayjs().diff(d, "year");
  return tuoi < 18 ? `Chưa đủ 18 tuổi (${tuoi} tuổi) — đủ 18 vào ${d.add(18, "year").format("DD/MM/YYYY")}` : null;
}

const CanhBao = ({ text }) => (
  <div className="mt-0.5 flex items-start gap-1 text-xs font-medium text-amber-600">
    <ExclamationCircleFilled className="mt-0.5" /> {text}
  </div>
);

// Hạng GPLX ô tô
const GPLX_HANG = ["B", "B1", "B2", "C", "C1", "D", "D1", "D2", "E", "BE", "C1E", "CE", "D1E", "D2E", "DE", "F", "FB2", "FC", "FD", "FE"]
  .map((h) => ({ value: h, label: `Hạng ${h}` }));

function StudentCard({ hs, children }) {
  if (!hs) {
    return (
      <BluePanel title="Thông tin học viên" icon={<FaUser />} className="h-full">
        <Empty description="Chưa có hồ sơ — nhập thông tin hoặc quét CCCD" className={children ? "py-4" : "py-10"} />
        {children}
      </BluePanel>
    );
  }
  const ok = !hs.thieu_truong?.length;
  // Có khung "Thông tin tuyển sinh" (luồng ô tô) -> thu gọn để cả khung vừa 1 màn, không phải cuộn
  const gon = !!children;
  const chip = (text) => (
    <span className={`rounded-full bg-blue-50 font-semibold ${gon ? "whitespace-nowrap px-2 py-0 text-[14px]" : "px-3 py-0.5 text-sm"}`} style={{ color: BLUE_DARK }} title={gon ? text : undefined}>{text}</span>
  );
  return (
    <BluePanel
      title="Thông tin học viên"
      icon={<FaUser />}
      className="h-full"
      bodyClassName={gon ? "flex flex-col gap-2.5 p-3 text-[14px]" : "p-4"}
    >
      <div className={`flex flex-col sm:flex-row ${gon ? "items-start gap-4" : "gap-4"}`}>
        <div className={`relative mx-auto shrink-0 sm:mx-0 ${gon ? "w-[135px] self-start" : "w-40 self-start"}`}>
          {hs.anh_chan_dung ? (
            <Image src={hs.anh_chan_dung} className="rounded-xl" width={gon ? 135 : 160} style={{ objectFit: "cover", height: gon ? 180 : 213 }} />
          ) : (
            <div className={`flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-100 text-slate-400 ${gon ? "h-[180px] w-[135px]" : "h-[213px] w-40"}`}>
              <UserOutlined className={gon ? "text-3xl" : "text-5xl"} />
              <span className="text-xs">Chưa có ảnh</span>
            </div>
          )}
          <div
            className={`absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full font-semibold shadow ${gon ? "px-2 py-0.5 text-[12px]" : "px-2.5 py-1 text-xs"} ${
              ok ? "bg-green-50 text-green-700" : "bg-orange-50 text-orange-600"
            }`}
          >
            {ok ? <CheckCircleFilled /> : <ExclamationCircleFilled />}
            {ok ? (gon ? "Hợp lệ" : "Thông tin hợp lệ") : `Thiếu ${hs.thieu_truong.length} mục`}
          </div>
        </div>
        <div className={`min-w-0 flex-1 text-sm ${gon ? "flex flex-col justify-start" : ""}`}>
          <InfoRow gon={gon} icon={<FaUser />} label="Họ và tên" value={hs.ho_ten} />
          <InfoRow gon={gon} icon={<FaRegCalendarAlt />} label="Ngày sinh" value={fmtDate(hs.ngay_sinh)}
            extra={canhBaoTuoi(hs.ngay_sinh) && <CanhBao text={canhBaoTuoi(hs.ngay_sinh)} />} />
          <InfoRow gon={gon} icon={<FaRegIdCard />} label="CCCD" value={hs.cccd}
            extra={<>
              {hs.cccd && !kiemTraSo(hs.cccd, "cccd").ok && <CanhBao text={kiemTraSo(hs.cccd, "cccd").msg} />}
              {hs.so_trung_cccd > 0 && <CanhBao text={`Trùng CCCD với ${hs.so_trung_cccd} hồ sơ khác${hs.trung_cccd_ma ? ` (gần nhất: ${hs.trung_cccd_ma})` : ""}`} />}
            </>} />
          <InfoRow gon={gon} icon={<FaPhoneAlt />} label="SĐT" value={hs.dien_thoai}
            extra={hs.dien_thoai && !kiemTraSo(hs.dien_thoai, "sdt").ok && <CanhBao text={kiemTraSo(hs.dien_thoai, "sdt").msg} />} />
          <InfoRow gon={gon} icon={<FaHome />} label="Địa chỉ" value={hs.dia_chi} />
          {!gon && <div className="my-1 border-t border-slate-100" />}
          {!gon && <InfoRow icon={<FaGraduationCap />} label="Khóa học" value={hs.khoa_hoc && chip(hs.khoa_hoc)} />}
          <InfoRow gon={gon} icon={<FaCar />} label={gon ? "Hạng" : "Hạng đăng ký"} value={(hs.loai_hinh || hs.hang) && chip(hs.loai_hinh || `Hạng ${hs.hang}`)} />
          <InfoRow gon={gon} icon={<FaHeartbeat />} label={gon ? "Khám SK" : "Khám sức khoẻ"} value={hs.kham_suc_khoe && chip(hs.kham_suc_khoe)}
            extra={hs.kham_suc_khoe === KHAM_SK_TU_KHAM && (
              <span className="ml-1.5 whitespace-nowrap text-xs font-medium text-slate-600">
                Ngày khám: {hs.ngay_kham ? <b>{fmtDate(hs.ngay_kham)}</b> : <i className="text-red-400">chưa nhập</i>}
              </span>
            )} />
          <InfoRow gon={gon} icon={<FaIdCard />} label={gon ? "GPLX" : "Đã có GPLX"} value={hs.gplx_hang || hs.gplx_so
            ? `Hạng ${hs.gplx_hang || "?"}${hs.gplx_so ? ` · số ${hs.gplx_so}` : ""}${hs.gplx_ngay_cap ? ` · cấp ${fmtDate(hs.gplx_ngay_cap)}` : ""}`
            : null} />
        </div>
      </div>
      {!gon && <ChietKhauNote hs={hs} className="mt-3" />}
      {children}
    </BluePanel>
  );
}

// Khám sức khoẻ: chọn "Tự khám - tự nộp" thì nhập thêm ngày khám
/**
 * Khám theo lịch trung tâm: tích "Đã nhận phiếu" -> hồ sơ đã lưu thì lưu ngay thời điểm nhận;
 * hồ sơ mới (chưa lưu) thì ghi vào form, lưu cùng hồ sơ.
 */
function NhanPhieuKham({ hs, onHs, form }) {
  const [luu, setLuu] = useState(false);
  const nhapMoi = Form.useWatch("da_nhan_phieu_kham", form);
  const da = hs?.id ? !!hs.kham_nhan_phieu_at : !!nhapMoi;
  const doi = async (v) => {
    if (!hs?.id) {
      form.setFieldValue("da_nhan_phieu_kham", v);
      return;
    }
    setLuu(true);
    try {
      const row = await capNhatHoSo(hs.id, { da_nhan_phieu_kham: v });
      onHs?.(row?.data || row);
      message.success(v ? "Đã ghi nhận học viên nhận phiếu khám" : "Đã bỏ đánh dấu nhận phiếu");
    } catch (e) {
      message.error(errMsg(e, "Không lưu được"));
    } finally {
      setLuu(false);
    }
  };
  return (
    <div className={`flex min-h-[40px] flex-col justify-center rounded-xl border px-3 py-1 ${da ? "border-green-200 bg-green-50" : "border-slate-200 bg-slate-50"}`}>
      <Checkbox checked={da} disabled={luu} onChange={(e) => doi(e.target.checked)}>
        <span className={`font-bold ${da ? "text-green-700" : "text-slate-700"}`}>Đã nhận phiếu</span>
      </Checkbox>
      {da ? (
        <span className="flex items-center gap-1 whitespace-nowrap text-[12.5px] text-slate-500">
          <FaRegClock /> Nhận lúc: <b className="text-slate-800">{dayjs(hs.kham_nhan_phieu_at).format("HH:mm - DD/MM/YYYY")}</b>
        </span>
      ) : null}
      {da && !hs?.id && <span className="text-[12px] text-slate-500">Ghi nhận khi lưu hồ sơ</span>}
    </div>
  );
}

function KhamSucKhoeFields({ form, khoa, gon = false, className = "", hs, onHs }) {
  const kham = Form.useWatch("kham_suc_khoe", form);
  const tuKham = kham === KHAM_SK_TU_KHAM;
  const trungTam = kham === KHAM_SK_TRUNG_TAM;
  return (
    <div className={`${tuKham && !gon ? "grid grid-cols-2 gap-x-3" : ""} ${trungTam ? "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3" : ""} ${className}`}>
      <Form.Item name="da_nhan_phieu_kham" valuePropName="checked" hidden noStyle><Checkbox /></Form.Item>
      <Form.Item name="kham_suc_khoe" label="Khám sức khoẻ">
        <Select options={KHAM_SK_OPTIONS} placeholder="Chọn hình thức khám" allowClear disabled={khoa} />
      </Form.Item>
      {trungTam && (
        <Form.Item label=" " colon={false}>
          <NhanPhieuKham hs={hs} onHs={onHs} form={form} />
        </Form.Item>
      )}
      {tuKham && (
        <Form.Item name="ngay_kham" label="Ngày khám">
          <DatePicker format="DD/MM/YYYY" className="w-full" placeholder="dd/mm/yyyy" disabled={khoa}
            disabledDate={(d) => d && d.isAfter(dayjs(), "day")} />
        </Form.Item>
      )}
    </div>
  );
}

// ─── Bước 1: nhập / bổ sung thông tin ─────────────────────────────
/** Loại đầu mối: đã lưu -> dùng; chưa có -> có tên đầu mối (khác TT) là LK, không thì TT */
const loaiDauMoi = (hs) => hs?.loai_dau_moi || (hs?.dau_moi && hs.dau_moi !== DAU_MOI_MAC_DINH ? "LK" : "TT");

function toFormValues(hs, oto = false) {
  if (!hs) return { khoa_hoc: khoaHocTheoLuong(oto), quoc_tich: "Việt Nam", loai_dau_moi: "TT" };
  return {
    ...hs,
    loai_dau_moi: loaiDauMoi(hs),
    dau_moi: hs.dau_moi === DAU_MOI_MAC_DINH ? "" : hs.dau_moi,
    // hồ sơ cũ chưa có loại hình: hạng A1 chỉ có 1 lựa chọn
    loai_hinh: hs.loai_hinh || (hs.hang === "A1" ? "Hạng A1" : undefined),
    ngay_sinh: hs.ngay_sinh ? dayjs(hs.ngay_sinh) : null,
    ngay_cap_cccd: hs.ngay_cap_cccd ? dayjs(hs.ngay_cap_cccd) : null,
    gplx_ngay_cap: hs.gplx_ngay_cap ? dayjs(hs.gplx_ngay_cap) : null,
    ngay_kham: hs.ngay_kham ? dayjs(hs.ngay_kham) : null,
  };
}

function fromFormValues(v) {
  return {
    ...v,
    hang: hangTuLoaiHinh(v.loai_hinh) || undefined,
    // tên đầu mối để trống = TT (trung tâm). Ô tô: giữ loại hình NV đã chọn (TT / LK / CBNV, kể cả TT có tên đầu mối);
    // mô tô (không chọn loại hình): có tên = LK, không thì TT
    ...(() => {
      const ten = String(v.dau_moi || "").trim();
      const coTen = !!ten && ten !== DAU_MOI_MAC_DINH;
      const oto = /^Hạng (B|C)/.test(v.loai_hinh || "");
      const loai = oto && ["TT", "LK", "CBNV"].includes(v.loai_dau_moi) ? v.loai_dau_moi : coTen ? "LK" : "TT";
      return { dau_moi: coTen ? ten : DAU_MOI_MAC_DINH, loai_dau_moi: loai };
    })(),
    ngay_sinh: v.ngay_sinh ? v.ngay_sinh.format("YYYY-MM-DD") : null,
    ngay_cap_cccd: v.ngay_cap_cccd ? v.ngay_cap_cccd.format("YYYY-MM-DD") : null,
    gplx_hang: v.gplx_hang || null,
    gplx_so: String(v.gplx_so || "").trim() || null,
    gplx_ngay_cap: v.gplx_ngay_cap ? v.gplx_ngay_cap.format("YYYY-MM-DD") : null,
    // ngày khám chỉ dùng khi tự khám
    ngay_kham: v.kham_suc_khoe === KHAM_SK_TU_KHAM && v.ngay_kham ? v.ngay_kham.format("YYYY-MM-DD") : null,
    // tích "Đã nhận phiếu" trước khi lưu hồ sơ mới (hồ sơ đã lưu thì tích là lưu ngay)
    da_nhan_phieu_kham: v.kham_suc_khoe === KHAM_SK_TRUNG_TAM && v.da_nhan_phieu_kham ? true : undefined,
  };
}

function QueuePicker({ onPick }) {
  const [search, setSearch] = useState("");
  const { data, isFetching } = useQuery({
    queryKey: ["tiep-sinh-queue-picker", search],
    queryFn: () => getDanhSachHoSo({ search, limit: 30 }),
    staleTime: 10000,
  });
  const options = (data?.data || [])
    .filter((r) => r.trang_thai !== "da_in")
    .map((r) => ({
      value: r.id,
      label: (
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">
            <b>{r.so_thu_tu ? String(r.so_thu_tu).padStart(4, "0") : r.ma_ho_so}</b> · {r.ho_ten}
            <span className="text-slate-400"> · {r.cccd || "chưa có CCCD"}</span>
          </span>
          <StatusTag hs={r} tooltip={false} />
        </div>
      ),
    }));
  return (
    <Select
      showSearch
      allowClear
      filterOption={false}
      onSearch={setSearch}
      loading={isFetching}
      options={options}
      placeholder={<span><SearchOutlined /> Chọn hồ sơ từ hàng đợi / tìm theo tên, CCCD...</span>}
      className="w-full sm:w-96"
      onChange={(v) => v && onPick(v)}
      value={null}
    />
  );
}

// ─── Bước 2: chụp ảnh ─────────────────────────────
function ChupAnhStep({ hs, onSaved }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [camErr, setCamErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [restart, setRestart] = useState(0);
  const [camCfg, setCamCfg] = useState(docCaiDatCamera);
  const [caiDatOpen, setCaiDatOpen] = useState(false);
  const [thuMuc, taiThuMuc] = useThuMuc();

  useEffect(() => {
    let stopped = false;
    setReady(false);
    setCamErr(null);
    navigator.mediaDevices
      ?.getUserMedia(camConstraints(camCfg))
      .then(async (stream) => {
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setReady(true);
      })
      .catch((e) =>
        setCamErr(e?.name === "OverconstrainedError" || e?.name === "NotFoundError"
          ? "Không tìm thấy camera đã chọn — vào Cài đặt để chọn lại"
          : e?.message || "Không mở được camera"));
    if (!navigator.mediaDevices) setCamErr("Trình duyệt không hỗ trợ camera (cần HTTPS hoặc localhost)");
    return () => {
      stopped = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [restart, camCfg]);

  const save = async (dataUrl) => {
    setSaving(true);
    try {
      const res = await capNhatAnhHoSo(hs.id, dataUrl);
      onSaved(res.data);
      message.success("Đã lưu ảnh học viên");
    } catch (e) {
      message.error(errMsg(e, "Lưu ảnh thất bại"));
    } finally {
      setSaving(false);
    }
  };

  // Lưu thêm vào thư mục trên máy (nếu đã cài đặt) — gọi ngay khi bấm để trình duyệt cho xin quyền ghi
  const luuThuMuc = (nguon, { batBuoc = false } = {}) => {
    if (!thuMuc || (!camCfg.tuLuuThuMuc && !batBuoc)) return;
    luuAnhVaoThuMuc(nguon, hs.ma_ho_so || `ho-so-${hs.id}`, hs.hang)
      .then((p) => p && message.success(`Đã lưu ảnh vào thư mục: ${p}`))
      .catch((e) => message.warning(`Không lưu được vào thư mục: ${e.message}`));
  };

  const capture = () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return message.warning("Camera chưa sẵn sàng");
    const url = toPortraitDataUrl(v, v.videoWidth, v.videoHeight, { lat: !!camCfg.latAnhLuu });
    luuThuMuc(url);
    save(url);
  };

  // Chọn ảnh có sẵn của HV -> xem trước -> bấm "Lưu ảnh":
  // lưu vào hồ sơ + ghi file gốc vào thư mục ảnh, tự đổi tên thành mã hồ sơ
  const [anhChon, setAnhChon] = useState(null); // { file, url }
  const pickFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setAnhChon({ file: f, url: await fileToPortraitDataUrl(f) });
    } catch (err) {
      message.error(err.message);
    }
  };
  const luuAnhChon = async () => {
    if (!anhChon) return;
    luuThuMuc(anhChon.file); // gọi trước (đang trong lúc bấm) để trình duyệt cho quyền ghi thư mục
    await save(anhChon.url);
    setAnhChon(null);
  };

  return (
    <div className="grid h-full gap-4 lg:grid-cols-[1fr_170px_150px]">
      <div className="flex flex-col gap-3">
        <div className="relative overflow-hidden rounded-xl bg-slate-800" style={{ aspectRatio: "4/3" }}>
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" style={{ transform: camCfg.latHinh ? "scaleX(-1)" : "none" }} />
          {/* khung 3x4 */}
          <div className="pointer-events-none absolute inset-y-[6%] left-1/2 aspect-[3/4] -translate-x-1/2">
            {["left-0 top-0 border-l-4 border-t-4", "right-0 top-0 border-r-4 border-t-4", "left-0 bottom-0 border-l-4 border-b-4", "right-0 bottom-0 border-r-4 border-b-4"].map((c) => (
              <span key={c} className={`absolute h-8 w-8 border-white/90 ${c}`} />
            ))}
          </div>
          <span className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium ${ready ? "text-green-700" : "text-slate-500"}`}>
            <span className={`h-2 w-2 rounded-full ${ready ? "bg-green-500" : "bg-slate-400"}`} />
            {ready ? "Camera sẵn sàng" : camErr ? "Không có camera" : "Đang mở camera..."}
          </span>
          {camErr && (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
              {camErr}. Bạn có thể bấm “Chọn ảnh khác” để tải ảnh lên.
            </div>
          )}
        </div>
        {hs.co_anh ? (
          <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
            <CheckCircleFilled className="text-2xl text-green-500" />
            <div>
              <div className="font-semibold text-green-700">Ảnh đạt yêu cầu</div>
              <div className="text-xs text-green-700/80">Ảnh rõ nét, đủ sáng, đúng khuôn mặt — đã lưu vào hồ sơ</div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-500">
            Yêu cầu: chính diện, nhìn thẳng, không đeo kính/khẩu trang, nền sáng, khuôn mặt nằm trong khung.
          </div>
        )}
        <div className="text-xs text-slate-500">
          Lưu ảnh vào thư mục: {thuMuc && camCfg.tuLuuThuMuc ? <b className="text-slate-700">{thuMuc}</b> : <i>không (chỉ lưu vào hồ sơ)</i>}
          {" · "}<button type="button" className="text-blue-600 hover:underline" onClick={() => setCaiDatOpen(true)}>Cài đặt</button>
        </div>
      </div>
      <div className="flex flex-row gap-3 lg:flex-col">
        <Button
          type="primary"
          onClick={capture}
          loading={saving}
          disabled={!ready}
          className="!h-auto flex-1 !rounded-xl !py-4 lg:!flex-none"
          style={{ background: ready ? `linear-gradient(180deg, #2f7bf5, ${BLUE})` : undefined }}
        >
          <div className="flex flex-col items-center gap-1">
            <CameraFilled className="text-3xl" />
            <span className="text-base font-semibold">Chụp ảnh</span>
          </div>
        </Button>
        <Button icon={<ReloadOutlined />} size="large" className="flex-1 !rounded-xl lg:!flex-none" style={{ color: BLUE, borderColor: BLUE, borderWidth: 2, fontWeight: 600, height: 52 }} onClick={() => setRestart((x) => x + 1)}>
          Chụp lại
        </Button>
        <Button icon={<PictureOutlined />} size="large" className="flex-1 !rounded-xl lg:!flex-none" style={{ color: BLUE, borderColor: BLUE, borderWidth: 2, fontWeight: 600, height: 52 }} onClick={() => fileRef.current?.click()}>
          Chọn ảnh khác
        </Button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} />
        <Button icon={<SettingOutlined />} size="large" className="flex-1 !rounded-xl lg:!flex-none" style={{ color: "#475569", fontWeight: 600, height: 52 }} onClick={() => setCaiDatOpen(true)}>
          Cài đặt
        </Button>
        {caiDatOpen && <CaiDatChupAnhModal open onClose={() => { setCaiDatOpen(false); taiThuMuc(); }}
          onSaved={(cd) => { setCamCfg(cd); taiThuMuc(); }} />}
      </div>
      <div className="flex flex-col gap-2 rounded-xl bg-blue-50/60 p-2">
        <div className="rounded-lg bg-blue-100/70 px-3 py-2 font-semibold" style={{ color: BLUE_DARK }}>
          {anhChon ? "Ảnh đã chọn" : "Ảnh đã chụp"}
        </div>
        {anhChon ? (
          <>
            <img src={anhChon.url} alt="Ảnh đã chọn" className="w-full rounded-lg object-cover ring-2 ring-orange-400" style={{ aspectRatio: "3/4" }} />
            <div className="text-center text-[11px] leading-tight text-slate-600">
              <div className="truncate" title={anhChon.file.name}>{anhChon.file.name}</div>
              <div>→ lưu thành <b>{hs.ma_ho_so || `ho-so-${hs.id}`}</b>{thuMuc && camCfg.tuLuuThuMuc ? <> vào <b>{thuMuc}</b></> : ""}</div>
            </div>
            <Button type="primary" icon={<CheckOutlined />} loading={saving} onClick={luuAnhChon} style={{ background: BLUE }}>
              Lưu ảnh
            </Button>
            <Button disabled={saving} onClick={() => setAnhChon(null)}>Huỷ</Button>
          </>
        ) : hs.anh_chan_dung ? (
          <img src={hs.anh_chan_dung} alt="Ảnh học viên" className="w-full rounded-lg object-cover" style={{ aspectRatio: "3/4" }} />
        ) : (
          <div className="flex w-full items-center justify-center rounded-lg bg-white text-xs text-slate-400" style={{ aspectRatio: "3/4" }}>
            Chưa có
          </div>
        )}
        {!anhChon && (
          <>
            <Button icon={<SearchOutlined />} disabled={!hs.anh_chan_dung} onClick={() => setPreview(true)} style={{ color: BLUE }}>
              Xem lớn
            </Button>
            <Tooltip title={hs.ma_ho_so ? `Lưu ảnh với tên ${hs.ma_ho_so}` : undefined}>
              <Button icon={<DownloadOutlined />} disabled={!hs.anh_chan_dung} onClick={() => taiAnhHoSo(hs)} style={{ color: BLUE }}>
                Tải ảnh
              </Button>
            </Tooltip>
            {thuMuc && (
              <Tooltip title={`Ghi ảnh hiện tại vào thư mục ${thuMuc} với tên ${hs.ma_ho_so || ""}`}>
                <Button icon={<FolderOpenOutlined />} disabled={!hs.anh_chan_dung} onClick={() => luuThuMuc(hs.anh_chan_dung, { batBuoc: true })} style={{ color: BLUE }}>
                  Lưu vào thư mục
                </Button>
              </Tooltip>
            )}
          </>
        )}
        {hs.anh_chan_dung && (
          <Image
            src={hs.anh_chan_dung}
            style={{ display: "none" }}
            preview={{ open: preview, onOpenChange: setPreview }}
          />
        )}
      </div>
    </div>
  );
}

// ─── Bước 3: duyệt ─────────────────────────────
function CheckItem({ ok, warn = false, title, desc }) {
  // warn: chỉ cảnh báo (vàng), không chặn duyệt
  const tone = ok ? "green" : warn ? "amber" : "red";
  const cls = {
    green: ["border-green-200 bg-green-50/60", "text-green-700", <CheckCircleFilled key="i" className="mt-0.5 text-xl text-green-500" />],
    amber: ["border-amber-300 bg-amber-50", "text-amber-700", <ExclamationCircleFilled key="i" className="mt-0.5 text-xl text-amber-500" />],
    red: ["border-red-200 bg-red-50/60", "text-red-600", <CloseCircleFilled key="i" className="mt-0.5 text-xl text-red-500" />],
  }[tone];
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${cls[0]}`}>
      {cls[2]}
      <div>
        <div className={`font-semibold ${cls[1]}`}>{title}</div>
        {desc && <div className="text-sm text-slate-600">{desc}</div>}
      </div>
    </div>
  );
}

function DuyetStep({ hs }) {
  const dauMoiList = useDauMoi();
  const thieu = (hs.thieu_truong || []).filter((t) => t !== "Ảnh chân dung");
  const tuoi = hs.ngay_sinh ? dayjs().diff(dayjs(hs.ngay_sinh), "year") : null;
  const cccd = kiemTraSo(hs.cccd, "cccd");
  const sdt = kiemTraSo(hs.dien_thoai, "sdt");
  const goiY = goiYDauMoi(hs.dau_moi, dauMoiList);
  const dauMoiChuan = !hs.dau_moi || dauMoiList.some((d) => d.ten === hs.dau_moi);
  // Cảnh báo (không chặn duyệt) — NV kiểm tra lại với học viên
  const canhBao = [
    tuoi !== null && tuoi < 18 && {
      key: "tuoi", title: `Chưa đủ 18 tuổi (hiện ${tuoi} tuổi)`,
      desc: `Sinh ngày ${fmtDate(hs.ngay_sinh)} — đủ 18 tuổi vào ${dayjs(hs.ngay_sinh).add(18, "year").format("DD/MM/YYYY")}`,
    },
    hs.cccd && !cccd.ok && { key: "cccd", title: "Số CCCD không đúng", desc: cccd.msg },
    hs.dien_thoai && !sdt.ok && { key: "sdt", title: "Số điện thoại không đúng", desc: sdt.msg },
    !dauMoiChuan && {
      key: "dm", title: `Đầu mối “${hs.dau_moi}” chưa có trong danh sách chuẩn`,
      desc: goiY.length ? `Có phải: ${goiY.join(" / ")}? — sửa ở bước Thông tin học viên` : "Kiểm tra lại tên đầu mối ở bước Thông tin học viên",
    },
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-3">
      <CheckItem ok={!thieu.length} title="Thông tin bắt buộc" desc={thieu.length ? `Còn thiếu: ${thieu.join(", ")}` : "Đầy đủ họ tên, ngày sinh, CCCD, ngày cấp, địa chỉ, hạng"} />
      <CheckItem ok={!!hs.co_anh} title="Ảnh chân dung" desc={hs.co_anh ? "Đã có ảnh 3x4" : "Chưa chụp ảnh — quay lại bước Chụp ảnh"} />
      {canhBao.length ? (
        canhBao.map((c) => <CheckItem key={c.key} ok={false} warn title={c.title} desc={c.desc} />)
      ) : (
        <CheckItem ok title="Tuổi, CCCD, điện thoại, đầu mối" desc="Đủ 18 tuổi · CCCD 12 số · SĐT 10 số · đầu mối chuẩn" />
      )}
      <div className="grid gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm sm:grid-cols-2">
        <div><span className="text-slate-500">Nguồn hồ sơ: </span><b>{NGUON_META[hs.nguon]?.label || hs.nguon}</b></div>
        <div><span className="text-slate-500">Thời gian khai: </span><b>{fmtDateTime(hs.thoi_gian_khai)}</b></div>
        <div><span className="text-slate-500">Đầu mối: </span><b>{hs.dau_moi || "-"}</b></div>
        <div><span className="text-slate-500">Người tiếp nhận: </span><b>{hs.nguoi_tiep_nhan || "-"}</b></div>
      </div>
      {hs.ly_do_bo_sung && (
        <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-700">
          <b>Yêu cầu bổ sung trước đó:</b> {hs.ly_do_bo_sung}
        </div>
      )}
    </div>
  );
}

// ─── Bước 4: in ─────────────────────────────
const laOtoHang = (hang) => ["B", "B1", "B2", "C", "C1"].includes(String(hang || "").toUpperCase());
// Xem trước đúng file Word đã điền (cùng nguồn với bản in)
function XemTruocMau({ hs, forms, mauVer = 0 }) {
  const ref = useRef(null);
  const formsKey = forms.join("\n"); // tên file mẫu có thể chứa dấu phẩy ("... B, C1.docx") -> nối bằng xuống dòng
  const [lanThu, setLanThu] = useState(0); // bấm "Thử lại" khi tải mẫu lỗi
  const key = `${hs.id}|${hs.updated_at}|${hs.ngay_lam_don || ""}|${formsKey}|${mauVer}|${lanThu}`;
  const [done, setDone] = useState({ key: null, err: null }); // lần hiển thị gần nhất
  const loading = done.key !== key;
  const err = done.key === key ? done.err : null;
  const renderedKey = useRef(null);
  useEffect(() => {
    // hs đổi object mỗi lần tải lại nhưng nội dung không đổi -> không vẽ lại
    if (!formsKey || !ref.current || renderedKey.current === key) return undefined;
    let cancelled = false;
    renderForms(ref.current, hs, formsKey.split("\n"), { isCancelled: () => cancelled })
      .then(() => {
        if (cancelled) return;
        renderedKey.current = key;
        setDone({ key, err: null });
      })
      .catch((e) => !cancelled && setDone({ key, err: errMsg(e, "Không tải được mẫu đơn") }));
    return () => {
      cancelled = true;
    };
  }, [hs, key, formsKey]);
  return (
    <Spin spinning={loading} tip="Đang tạo mẫu đơn...">
      {err && (
        <div className="py-6 text-center text-red-500">
          {err}
          <Button size="small" className="!ml-2" onClick={() => setLanThu((n) => n + 1)}>Thử lại</Button>
        </div>
      )}
      <div ref={ref} className="tiep-sinh-docx mx-auto" style={{ zoom: 0.6 }} />
    </Spin>
  );
}

function InStep({ hs, forms, setForms, ngayLam, setNgayLam }) {
  const [loadingKey, setLoadingKey] = useState(null);
  // Cài đặt đường dẫn biểu mẫu (chỉ admin) — lưu xong vẽ lại bản xem trước
  const laAdmin = sessionStorage.getItem("role_id") === "1";
  const [moCaiDat, setMoCaiDat] = useState(false);
  const [mauVer, setMauVer] = useState(0);
  const daDuyet = hs.trang_thai === "da_duyet" || hs.trang_thai === "da_in";
  // Danh sách mẫu: file Word trong thư mục biểu mẫu của luồng (đúng hạng HV) hoặc 4 mẫu dựng sẵn
  const { data: dsMau, error: loiDsMau } = useQuery({
    queryKey: ["mau-in", hs.id, hs.hang, hs.loai_hinh, mauVer],
    queryFn: () => dsMauIn(hs),
    staleTime: 0,
  });
  const dsHienThi = dsMau?.ds || [];
  const taiWord = async (key) => {
    setLoadingKey(key);
    try {
      await downloadWord(hs.id, key, ngayLam?.format("YYYY-MM-DD"));
    } catch (e) {
      message.error(errMsg(e, "Tải file Word thất bại"));
    } finally {
      setLoadingKey(null);
    }
  };
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusTag hs={hs} />
        {hs.so_lan_in > 0 && <span className="text-slate-500">Đã in {hs.so_lan_in} lần · lần đầu {fmtDateTime(hs.in_at)}</span>}
        {!daDuyet && <span className="text-red-500">Hồ sơ cần được duyệt trước khi in</span>}
        <span className="ml-auto flex items-center gap-2">
          {laHoSoOto(hs) ? (
            <span className="text-slate-500">Ngày làm đơn, học phí để trống cho học viên tự ghi</span>
          ) : (
          <>
          <Tooltip title="In trên Phiếu xác nhận, Đơn đề nghị, Đơn đăng ký tự học (hợp đồng giữ nguyên). Mặc định là ngày học viên khai hồ sơ">
            <span className="font-medium text-slate-700">Ngày làm đơn:</span>
          </Tooltip>
          <DatePicker format="DD/MM/YYYY" value={ngayLam} allowClear={false} className="w-[140px]"
            onChange={(v) => v && setNgayLam(v)} />
          </>
          )}
          {!laHoSoOto(hs) && !ngayLam?.isSame(ngayLamDonMacDinh(hs), "day") && (
            <Button size="small" type="link" className="!px-0" onClick={() => setNgayLam(ngayLamDonMacDinh(hs))}>Về ngày khai</Button>
          )}
          {dsMau?.thu_muc != null && (
            <Tooltip title="Các mẫu lấy từ thư mục biểu mẫu đã chọn trong cài đặt">
              <Tag color="blue" className="!m-0">Thư mục: {dsMau.thu_muc}</Tag>
            </Tooltip>
          )}
          {dsMau?.thu_muc != null && (
            <Tooltip title="Tải lại biểu mẫu (sau khi sửa file Word trong thư mục)">
              <Button icon={<ReloadOutlined />} aria-label="Tải lại biểu mẫu" onClick={() => setMauVer((v) => v + 1)} />
            </Tooltip>
          )}
          {laAdmin && (
            <Tooltip title="Cài đặt biểu mẫu: chọn thư mục chứa các file Word dùng để in">
              <Button icon={<SettingOutlined />} onClick={() => setMoCaiDat(true)} />
            </Tooltip>
          )}
        </span>
      </div>
      {loiDsMau && <div className="text-sm text-red-500">{errMsg(loiDsMau, "Không lấy được danh sách biểu mẫu")}</div>}
      <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {dsHienThi.map((m) => {
          const on = forms.includes(m.key);
          return (
            <div key={m.key} className={`flex min-w-0 items-center gap-1.5 rounded-lg border py-1 pl-2.5 pr-1 ${on ? "border-blue-300 bg-blue-50/60" : "border-slate-200"}`}>
              <Checkbox checked={on} className="min-w-0 flex-1 [&>span:last-child]:min-w-0 [&>span:last-child]:flex-1"
                onChange={(e) => setForms((f) => (e.target.checked ? [...f, m.key] : f.filter((k) => k !== m.key)))}>
                <Tooltip title={m.chi_hang ? `${m.ten} (chỉ in cho ${m.chi_hang})` : m.ten} mouseEnterDelay={0.4}>
                  <span className="block truncate text-[13px] font-medium">{m.ten}</span>
                </Tooltip>
              </Checkbox>
              <Tooltip title="Tải file Word">
                <Button size="small" type="text" aria-label={`Tải file Word ${m.ten}`} icon={<FileWordOutlined className="text-blue-600" />}
                  loading={loadingKey === m.key} onClick={() => taiWord(m.key)} />
              </Tooltip>
            </div>
          );
        })}
      </div>
      <div className="relative min-h-[260px] flex-1 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3">
        {forms.length ? (
          <XemTruocMau hs={{ ...hs, ngay_lam_don: ngayLam?.format("YYYY-MM-DD") }} forms={forms} mauVer={mauVer} />
        ) : (
          <Empty description="Chọn ít nhất 1 mẫu đơn để in" className="py-16" />
        )}
      </div>
      {moCaiDat && (
        <CaiDatBieuMauModal open luong={laOtoHang(hs.hang) ? "oto" : "moto"} onClose={() => setMoCaiDat(false)}
          onSaved={() => {
            setMauVer((v) => v + 1);
            mauMacDinh(hs).then(setForms).catch(() => {});
          }} />
      )}
    </div>
  );
}

// ─── Trang chính ─────────────────────────────────────
export default function TiepNhanHoSo({ oto = false }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  return (
    <LuongTsContext.Provider value={oto}>
      <TiepNhanView
        key={oto ? "oto" : "moto"}
        id={params.get("id")}
        onOpen={(newId) => setParams(newId ? { id: String(newId) } : {})}
        onBack={() => navigate("/tiep-sinh")}
      />
    </LuongTsContext.Provider>
  );
}

/** Màn tiếp nhận 4 bước — dùng cho trang /tiep-nhan-ho-so và popup ở trang tổng quan */
export function TiepNhanView({ id: rawId, onOpen, onBack, inModal = false, prefill = null }) {
  const qc = useQueryClient();
  const oto = useLuongOto();
  const [tsEl, setTsEl] = useState(null); // chỗ đặt khung "Thông tin tuyển sinh" ở panel trái (luồng ô tô)
  const id = rawId ? String(rawId) : null;
  const [forms, setForms] = useState([]);
  // Mẫu in mặc định: thư mục biểu mẫu của luồng (nếu đã chọn) hoặc 4 mẫu dựng sẵn — chọn hết
  const ganMauMacDinh = (h) => {
    setForms(mauTheoHang(h.hang));
    mauMacDinh(h).then((keys) => loadedId.current === h.id && setForms(keys)).catch(() => {});
  };
  const [ngayLam, setNgayLam] = useState(null); // ngày làm đơn in trên mẫu (mặc định ngày khai hồ sơ)
  const [form] = Form.useForm();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);
  const [fromScan, setFromScan] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [traOpen, setTraOpen] = useState(false);
  const [toolModal, setToolModal] = useState(null);
  // hộp xác nhận render trong cây React của app (Modal.confirm tĩnh không hiện với React 19)
  const [modal, modalCtx] = Modal.useModal();

  const { data, isLoading } = useQuery({
    queryKey: ["tiep-sinh-ho-so", id],
    queryFn: () => getChiTietHoSo(id),
    enabled: !!id,
    staleTime: 0,
  });
  const hs = id ? data?.data : null;
  // Hạng của luồng (mô tô / ô tô); hồ sơ đang mở thuộc luồng khác vẫn hiện đúng hạng hiện tại
  const loaiHinhOpts = [
    ...loaiHinhTheoLuong(oto),
    ...(oto === null ? [] : LOAI_HINH_OPTIONS.filter((o) => !!o.oto !== oto && o.value === hs?.loai_hinh)),
  ];

  // Khi đổi hồ sơ: nạp form + nhảy tới bước phù hợp
  const loadedId = useRef(null);
  const loadedLoai = useRef(null);
  const prefillToast = useRef(true);
  // Đã gõ / quét thông tin nhưng chưa bấm Lưu -> cảnh báo khi F5 / đóng tab (tránh mất dữ liệu vừa sửa)
  const chuaLuu = useRef(false);
  useEffect(() => {
    const canhBao = (e) => {
      if (!chuaLuu.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", canhBao);
    return () => window.removeEventListener("beforeunload", canhBao);
  }, []);
  useEffect(() => {
    if (!id) {
      loadedId.current = null;
      chuaLuu.current = false;
      form.resetFields();
      form.setFieldsValue(toFormValues(null, oto));
      setStep(0);
      setFromScan(false);
      // Mở từ nút "Nhập từ ảnh CCCD" ở trang tổng quan: điền sẵn dữ liệu đã đọc
      if (prefill?.data) onScanResult(prefill.data, prefill.nguon, prefillToast.current);
      prefillToast.current = false;
      return;
    }
    if (hs && loadedId.current !== hs.id) {
      loadedId.current = hs.id;
      chuaLuu.current = false;
      form.resetFields();
      form.setFieldsValue(toFormValues(hs));
      setTimeout(() => form.validateFields(["ngay_sinh", "cccd", "dien_thoai"]).catch(() => {}), 0);
      setStep(suggestStep(hs));
      ganMauMacDinh(hs);
      setNgayLam(ngayLamDonMacDinh(hs));
      setFromScan(false);
      loadedLoai.current = hs.loai_hinh;
    } else if (hs && loadedId.current === hs.id && hs.loai_hinh !== loadedLoai.current) {
      // Hạng đổi ngoài form (Chuyển hạng) -> cập nhật luôn hạng đăng ký / khoá học trên form + mẫu in theo hạng mới
      loadedLoai.current = hs.loai_hinh;
      form.setFieldsValue({ loai_hinh: hs.loai_hinh, hang: hs.hang, khoa_hoc: hs.khoa_hoc });
      ganMauMacDinh(hs);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi đổi hồ sơ
  }, [id, hs, form]);

  const setHs = (row) => {
    qc.setQueryData(["tiep-sinh-ho-so", String(row.id)], (old) => ({ ...(old || {}), data: { ...(old?.data || {}), ...row } }));
    qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-dau-moi"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-dem-can-xu-ly"] }); // badge menu
    qc.invalidateQueries({ queryKey: ["ke-toan-dem-can-xu-ly"] });
  };

  const run = async (fn, okMsg) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.data?.id) setHs(res.data);
      if (okMsg) message.success(okMsg);
      return res?.data;
    } catch (e) {
      message.error(errMsg(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const openHoSo = (newId) => onOpen(newId || null);

  const goNext = async () => {
    try {
      const res = await getThongKeTiepSinh({ loai: loaiLuong(oto) });
      const next = (res?.data?.hang_doi || []).find((x) => String(x.id) !== String(id));
      if (next) {
        openHoSo(next.id);
        message.info(`Hồ sơ tiếp theo: ${next.ho_ten}`);
      } else {
        openHoSo(null);
        message.info("Hàng đợi trống — sẵn sàng nhận hồ sơ mới");
      }
    } catch {
      openHoSo(null);
    }
  };

  // Bước 1 — lưu thông tin
  const saveInfo = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch (err) {
      // Ô lỗi có thể nằm khuất phía trên -> cuộn tới và báo rõ
      const loi = err?.errorFields?.[0];
      if (loi) {
        form.scrollToField(loi.name, { behavior: "smooth", block: "center" });
        message.error(loi.errors?.[0] || "Thông tin chưa hợp lệ");
      }
      return;
    }
    const body = fromFormValues(values);
    if (!hs) {
      const row = await run(() => taoHoSo({ ...body, da_doi_chieu_cccd: fromScan }), "Đã tiếp nhận hồ sơ");
      if (row) {
        chuaLuu.current = false;
        if (row.da_ton_tai) message.info("CCCD này đã có hồ sơ — đã gộp thông tin vào hồ sơ cũ");
        loadedId.current = row.id;
        qc.setQueryData(["tiep-sinh-ho-so", String(row.id)], { data: row });
        onOpen(row.id);
        setStep(row.co_anh ? 2 : 1);
      }
    } else {
      const row = await run(() => capNhatHoSo(hs.id, { ...body, da_nhan_phieu_kham: undefined, ...(fromScan ? { da_doi_chieu_cccd: true } : {}) }), "Đã lưu thông tin");
      if (row) {
        chuaLuu.current = false;
        setStep(row.co_anh ? 2 : 1);
      }
    }
  };

  const onScanResult = (d, nguon = "qr", toast = true) => {
    setScanOpen(false);
    setOcrOpen(false);
    const cur = form.getFieldsValue();
    chuaLuu.current = true;
    form.setFieldsValue({
      ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)),
      ngay_sinh: d.ngay_sinh ? dayjs(d.ngay_sinh) : cur.ngay_sinh,
      ngay_cap_cccd: d.ngay_cap_cccd ? dayjs(d.ngay_cap_cccd) : cur.ngay_cap_cccd,
    });
    setTimeout(() => form.validateFields(["ngay_sinh", "cccd", "dien_thoai"]).catch(() => {}), 0);
    // OCR có thể đọc sai -> không tính là đã đối chiếu CCCD
    setFromScan(nguon === "qr");
    if (toast) message.success(
      nguon === "qr"
        ? "Đã điền thông tin từ CCCD — vui lòng bổ sung các trường còn thiếu"
        : "Đã điền thông tin từ ảnh CCCD — vui lòng kiểm tra lại và bổ sung",
    );
  };

  const inMauDon = async (base) => {
    if (!forms.length) {
      message.warning("Chưa chọn mẫu đơn để in");
      return;
    }
    const row = await run(() => ghiNhanInHoSo(base.id));
    if (row) {
      await printForms({ ...base, ...row, ngay_lam_don: ngayLam?.format("YYYY-MM-DD") }, forms).catch((e) => message.error(errMsg(e, "Không tạo được bản in")));
      message.success(`Đang in ${forms.length} mẫu đơn`);
    }
  };

  const thucHienDuyet = async (xacNhan) => {
    const row = await run(() => duyetHoSo(hs.id, { xac_nhan: xacNhan }),
      xacNhan ? "Đã duyệt — hồ sơ nằm trong mục Cần bổ sung" : "Đã duyệt hồ sơ");
    if (row) {
      setStep(3);
      // Duyệt xong in luôn các mẫu đơn cho học viên ký
      await inMauDon({ ...hs, ...row });
    }
  };

  // Còn thiếu / sai -> vẫn cho duyệt & in nhưng phải xác nhận; hồ sơ vào mục "Cần bổ sung"
  const doDuyet = () => {
    const so = String(hs.cccd || "").replace(/\s+/g, "");
    const vanDe = [
      ...(hs.thieu_truong || []).map((t) =>
        t === "Số CCCD" && so ? `Số CCCD ${so} không đúng (${so.length} số, cần 12 số)` : `Thiếu ${t}`),
      ...(hs.canh_bao || []),
    ];
    if (!vanDe.length) return thucHienDuyet(false);
    modal.confirm({
      title: "Hồ sơ chưa đầy đủ — vẫn duyệt và in?",
      width: 520,
      content: (
        <div>
          <ul className="my-2 list-disc pl-5 text-[14px] text-orange-700">
            {vanDe.map((v) => <li key={v}>{v}</li>)}
          </ul>
          <div className="text-sm text-slate-600">
            Hồ sơ sẽ được duyệt và in, đồng thời nằm trong mục <b>“Cần bổ sung”</b> cho tới khi bổ sung đủ.
          </div>
        </div>
      ),
      okText: "Vẫn duyệt & in",
      cancelText: "Quay lại",
      okButtonProps: { style: { background: "#ea580c" } },
      onOk: () => thucHienDuyet(true),
    });
  };

  const doIn = () => inMauDon(hs);

  // Xoá hồ sơ (HV đăng ký xong nhưng không học tiếp) — tránh phát sinh lệ phí
  const doXoa = () =>
    modal.confirm({
      title: `Xoá hồ sơ ${hs.ma_ho_so} — ${hs.ho_ten}?`,
      content: "Dùng khi học viên đăng ký xong nhưng không có nhu cầu học tiếp. Hồ sơ và lịch sử sẽ bị xoá, không khôi phục được.",
      okText: "Xoá hồ sơ",
      okButtonProps: { danger: true },
      cancelText: "Huỷ",
      onOk: async () => {
        try {
          await xoaHoSo(hs.id);
          message.success("Đã xoá hồ sơ");
          qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
          qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
          onBack();
        } catch (e) {
          message.error(errMsg(e, "Xoá hồ sơ thất bại"));
          throw e;
        }
      },
    });

  // Các trường hợp backend không cho xoá hồ sơ
  const lyDoKhongXoa = !hs ? "" : hs.trang_thai === "da_in" ? "Hồ sơ đã in — không xoá được"
    : hs.kt_duyet_at || hs.nop_kt_at ? "Hồ sơ đã nộp / đã thu ở kế toán — không xoá được"
    : hs.tien_duoc_chuyen > 0 ? "Hồ sơ đang nhận tiền chuyển từ HV khác — không xoá được" : "";

  const doTraBoSung = async (lyDo) => {
    const row = await run(() => traBoSungHoSo(hs.id, lyDo), "Đã trả hồ sơ yêu cầu bổ sung");
    if (row) setTraOpen(false);
  };

  const daDuyet = hs?.trang_thai === "da_duyet" || hs?.trang_thai === "da_in";
  const boHoc = hs?.trang_thai === "bo_hoc";
  // Kế toán đã thu -> khoá CCCD, hạng, khám SK, GPLX ô tô, đầu mối
  const daThuKt = !!hs?.kt_thu_at;
  const maxStep = !hs ? 0 : daDuyet ? 3 : boHoc ? 1 : 2;

  // Nút chính theo bước — bước Chụp ảnh/Duyệt đều là "Duyệt hồ sơ" (như ảnh mẫu)
  const primary = (() => {
    if (step === 0) return { label: hs ? "Lưu & tiếp tục" : "Tiếp nhận hồ sơ", onClick: saveInfo };
    if (!hs || boHoc) return null;
    if (step === 1 || step === 2) {
      if (daDuyet) return { label: "Sang bước in", onClick: () => setStep(3) };
      return { label: "Duyệt hồ sơ", onClick: doDuyet };
    }
    if (step === 3) {
      if (!daDuyet) return { label: "Duyệt hồ sơ", onClick: () => setStep(2) };
      return { label: hs.so_lan_in ? "In lại hồ sơ" : "In hồ sơ", onClick: doIn, disabled: !forms.length };
    }
    return null;
  })();

  // Ô tô, màn rộng: form xếp 4 cột cho vừa khung, không phải cuộn
  const x4 = (cls) => (oto === true ? cls : "");
  const stepTitle = ["Nhập / bổ sung thông tin học viên", "Chụp ảnh học viên", "Kiểm tra & duyệt hồ sơ", "In hồ sơ để học viên ký"][step];
  const stepIcon = STEPS[step].icon;
  // Màu khung trạng thái (chờ duyệt dùng xanh lá như ảnh mẫu)
  // Khung trạng thái: 4 loại thống nhất (Chờ duyệt / Bổ sung / Duyệt / Bỏ học)
  const st = (() => {
    if (!hs) return { label: "", color: "#64748b", bg: "#f1f5f9", icon: null };
    const m = TRANG_THAI_HIEN_THI[trangThaiHienThi(hs)];
    const ct = chiTietTrangThai(hs);
    return { ...m, label: ct && trangThaiHienThi(hs) === "duyet" ? `${m.label} · ${ct}` : m.label };
  })();

  return (
    <div
      className={inModal ? "rounded-2xl p-3 sm:p-4 xl:h-[calc(100vh-32px)] xl:min-h-[640px]" : "-m-4 min-h-full p-3 sm:p-5 xl:h-[calc(100vh-64px)] xl:min-h-[640px]"}
      style={{ background: "linear-gradient(180deg, #eaf2ff 0%, #f6f9ff 40%, #f8fafc 100%)" }}
    >
      <div className="flex h-full min-h-0 flex-col gap-3">
        <IntakeHeader
          menu={{
            items: [
              { key: "moi", icon: <PlusOutlined />, label: "Tiếp nhận hồ sơ mới" },
              ...(hs ? [{ key: "tiep", icon: <RightOutlined />, label: "Hồ sơ tiếp theo trong hàng đợi" }] : []),
              { type: "divider" },
              { key: "dong_bo", icon: <SyncOutlined />, label: "Đồng bộ hồ sơ HV tự khai" },
              { key: "qr", icon: <QrcodeOutlined />, label: "Mã QR biểu mẫu khai hồ sơ" },
              { key: "cau_hinh", icon: <SettingOutlined />, label: "Cấu hình" },
              { type: "divider" },
              { key: "back", icon: inModal ? <CloseOutlined /> : <ArrowLeftOutlined />, label: inModal ? "Đóng" : "Về trang tổng quan" },
            ],
            onClick: ({ key }) => {
              if (key === "moi") openHoSo(null);
              else if (key === "tiep") goNext();
              else if (key === "back") onBack();
              else setToolModal(key);
            },
          }}
        />

        <StepBar step={step} maxStep={maxStep} onChange={setStep} />
        {hs?.khai_giang_at && (
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-[14px] text-amber-800">
            <LockOutlined /> Học viên đã vào khoá học (khai giảng lúc {dayjs(hs.khai_giang_at).format("HH:mm DD/MM/YYYY")})
            — dữ liệu đã khoá, chỉ xem / in, không sửa được.
          </div>
        )}

        {/* Đăng ký trùng CCCD: đi tới bản kia hoặc xoá bản này */}
        {hs?.ho_so_trung?.length > 0 && (
          <div className="flex shrink-0 flex-col gap-2">
            {hs.ho_so_trung.map((t) => (
              <div key={t.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-orange-200 border-l-4 border-l-orange-500 bg-gradient-to-r from-orange-50 via-white to-white px-3 py-2 shadow-sm">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[18px] text-orange-600">
                  <ExclamationCircleFilled />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-bold text-orange-700">
                    {t.la_ban_cu ? "Đã có thông tin học viên" : "Học viên đã đăng ký thêm bản sau"}
                    <span className="ml-2 font-normal text-slate-500">trùng CCCD <b className="text-slate-700">{hs.cccd}</b></span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-slate-600">
                    <span>Mã hồ sơ {t.la_ban_cu ? "cũ" : "mới"}:</span>
                    <span className="rounded-md bg-blue-50 px-2 py-px font-bold" style={{ color: BLUE_DARK }}>{t.ma_ho_so}</span>
                    <span className="font-semibold text-slate-800">{t.ho_ten}</span>
                    {(t.loai_hinh || t.hang) && <><span className="text-slate-300">|</span><span>{t.loai_hinh || `Hạng ${t.hang}`}</span></>}
                    {t.thoi_gian_khai && <><span className="text-slate-300">|</span><span className="inline-flex items-center gap-1"><FaRegCalendarAlt className="text-slate-400" /> {fmtDateTime(t.thoi_gian_khai)}</span></>}
                    <StatusTag value={t.trang_thai} size="small" tooltip={false} />
                    {t.kt_duyet_at && <span className="rounded-full bg-green-50 px-2 py-px text-xs font-semibold text-green-700">KT đã thu</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button type="primary" className="!h-9 !rounded-lg !px-4 !font-semibold" style={{ background: BLUE }} onClick={() => openHoSo(t.id)}>
                    {t.la_ban_cu ? "Đi tới bản cũ" : "Đi tới bản mới"}
                  </Button>
                  <Tooltip title={lyDoKhongXoa || "Xoá hồ sơ đang mở (bản đăng ký trùng)"}>
                    <Button danger className="!h-9 !rounded-lg !px-4 !font-semibold" icon={<DeleteOutlined />} onClick={doXoa} disabled={!!lyDoKhongXoa}>Xoá bản ghi</Button>
                  </Tooltip>
                </div>
              </div>
            ))}
          </div>
        )}

        {id && isLoading ? (
          <div className="py-24 text-center"><Spin size="large" /></div>
        ) : id && !hs ? (
          <Empty description="Không tìm thấy hồ sơ" className="py-16" />
        ) : (
          <>
            <div className={`grid min-h-0 flex-1 gap-4 xl:grid-rows-[minmax(0,1fr)] ${oto === true && step === 0 ? "xl:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]" : "xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}`}>
              <StudentCard hs={step === 0 && !hs ? null : hs}>
                {oto === true && step === 0 && <div ref={setTsEl} className="flex shrink-0 flex-col gap-3" />}
              </StudentCard>
              <BluePanel
                title={stepTitle}
                icon={stepIcon}
                className="h-full"
                // ô tô: cột flex để ô "Số tiền phải thu" bám đáy, thẳng hàng với ô bên khung Thông tin học viên
                bodyClassName={oto === true && step === 0 ? "flex flex-col p-3" : "p-4"}
                extra={step === 0 && !inModal && <QueuePicker onPick={openHoSo} />}
              >
                {step === 0 && (
                  <div className={oto === true ? "flex min-h-full flex-1 flex-col" : ""}>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Button type="primary" icon={<ScanOutlined />} style={{ background: BLUE }}
                        onClick={() => setScanOpen(true)}>
                        Quét CCCD để điền nhanh
                      </Button>
                      <Button icon={<PictureOutlined />} style={{ color: BLUE, borderColor: BLUE }} onClick={() => setOcrOpen(true)}>
                        Nhập từ ảnh CCCD
                      </Button>
                      {fromScan && <span className="text-sm text-green-600"><CheckCircleFilled /> Dữ liệu lấy từ CCCD</span>}
                    </div>
                    {daThuKt && (
                      <div className="mb-3 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[13px] text-green-800">
                        <LockOutlined /> Kế toán đã thu ({fmtDateTime(hs.kt_thu_at)}) — đã khoá CCCD, hạng đăng ký, khám sức khoẻ, GPLX ô tô và đầu mối tuyển sinh.
                      </div>
                    )}
                    <Form form={form} layout="vertical" requiredMark onValuesChange={() => { chuaLuu.current = true; }}
                      className={`grid grid-cols-1 gap-x-4 sm:grid-cols-2 [&_.ant-form-item-label>label]:!font-bold [&_.ant-form-item-label>label]:!text-slate-800 ${oto === true
                        ? "xl:grid-cols-12 xl:gap-x-3 [&_.ant-form-item]:!mb-2 [&_.ant-form-item-label]:!pb-1"
                        : "[&_.ant-form-item]:!mb-3"}`}>
                      <Form.Item name="ho_ten" label="Họ và tên" rules={[{ required: true, message: "Nhập họ tên" }]} className={x4("xl:order-1 xl:col-span-6")}>
                        <Input placeholder="VD: Phạm Thị Lan Anh" />
                      </Form.Item>
                      <Form.Item name="ngay_sinh" label="Ngày sinh" className={x4("xl:order-2 xl:col-span-3")}
                        rules={[{ warningOnly: true, validator: (_, v) => (canhBaoTuoi(v) ? Promise.reject(new Error(canhBaoTuoi(v))) : Promise.resolve()) }]}>
                        <DatePicker format="DD/MM/YYYY" className="w-full" placeholder="dd/mm/yyyy" />
                      </Form.Item>
                      <Form.Item name="cccd" label="Số CCCD" className={x4("xl:order-4 xl:col-span-4")}
                        rules={[{ warningOnly: true, validator: (_, v) => (!v || kiemTraSo(v, "cccd").ok ? Promise.resolve() : Promise.reject(new Error(kiemTraSo(v, "cccd").msg))) }]}>
                        <Input maxLength={20} placeholder="12 chữ số" disabled={daThuKt} />
                      </Form.Item>
                      <div className={`grid grid-cols-2 gap-x-3 ${x4("xl:order-5 xl:col-span-8")}`}>
                        <Form.Item name="ngay_cap_cccd" label="Ngày cấp">
                          <DatePicker format="DD/MM/YYYY" className="w-full" placeholder="dd/mm/yyyy" />
                        </Form.Item>
                        <Form.Item name="dien_thoai" label="Số điện thoại"
                          rules={[{ warningOnly: true, validator: (_, v) => (!v || kiemTraSo(v, "sdt").ok ? Promise.resolve() : Promise.reject(new Error(kiemTraSo(v, "sdt").msg))) }]}>
                          <Input placeholder="09xx xxx xxx" />
                        </Form.Item>
                      </div>
                      <Form.Item name="dia_chi" label="Nơi cư trú (thường trú)" className={`sm:col-span-2 ${x4("xl:order-7 xl:col-span-6")}`}>
                        <Input placeholder="Số nhà, đường, xã/phường, tỉnh/thành phố" />
                      </Form.Item>
                      <Form.Item name="noi_cap" label="Nơi cấp CCCD" className={x4("xl:order-6 xl:col-span-6")}>
                        <Input placeholder="Cục Cảnh sát QLHC về TTXH" />
                      </Form.Item>
                      <Form.Item name="email" label="Email" className={x4("xl:order-3 xl:col-span-3")}>
                        <Input placeholder="Nhập email" />
                      </Form.Item>
                      <Form.Item name="loai_hinh" label={oto === true ? "Hạng đăng ký" : "Hạng đăng ký (loại hình học)"} rules={[{ required: true, message: "Chọn loại hình học" }]} className={x4("xl:order-9 xl:col-span-6")}>
                        <Select options={loaiHinhOpts} placeholder="Chọn theo đăng ký của học viên" disabled={daThuKt} />
                      </Form.Item>
                      <KhamSucKhoeFields form={form} khoa={daThuKt} hs={hs} onHs={setHs} gon={oto === true} className={x4("xl:order-10 xl:col-span-6")} />
                      <div className={`grid grid-cols-1 gap-x-3 sm:col-span-2 sm:grid-cols-3 ${x4("xl:order-8 xl:col-span-12")}`}>
                        <Form.Item name="gplx_hang" label={oto === true ? <Tooltip title="Có GPLX ô tô thì được giảm trừ theo bảng giá">Đã có GPLX (hạng)</Tooltip> : "Đã có GPLX ô tô (hạng)"}
                          extra={oto === true ? undefined : "Có GPLX ô tô thì được giảm trừ theo bảng giá"}>
                          <Select allowClear showSearch options={GPLX_HANG} placeholder="Để trống nếu chưa có" disabled={daThuKt} />
                        </Form.Item>
                        <Form.Item name="gplx_so" label="Số GPLX">
                          <Input maxLength={20} placeholder="12 chữ số trên GPLX" disabled={daThuKt} />
                        </Form.Item>
                        <Form.Item name="gplx_ngay_cap" label="Ngày cấp GPLX">
                          <DatePicker format="DD/MM/YYYY" className="w-full" placeholder="dd/mm/yyyy" disabled={daThuKt} />
                        </Form.Item>
                      </div>
                      {oto === true ? (
                        // Ô tô: khoá học / đầu mối / ghi chú là ô của form này, hiển thị ở khung "Thông tin tuyển sinh" bên trái
                        tsEl && createPortal(
                          <>
                            <TuyenSinhCard hs={hs} khoa={daThuKt} form={form} />
                            <GiaTienOto form={form} hs={hs} />
                            {hs && <ChietKhauNote hs={hs} className="shrink-0" />}
                          </>,
                          tsEl,
                        )
                      ) : (
                        <>
                          <Form.Item name="loai_dau_moi" hidden><Input /></Form.Item>
                        <>
                          <Form.Item name="dau_moi_gv_id" hidden><Input /></Form.Item>
                          <Form.Item name="dau_moi" className="!mb-1"
                            label={<span>Đầu mối tuyển sinh{hs?.dau_moi_khai && <span className="ml-1.5 font-normal italic text-slate-500">HV khai: ({hs.dau_moi_khai})</span>}</span>}>
                            <DauMoiGiaoVienInput disabled={daThuKt} form={form} />
                          </Form.Item>
                          <Form.Item name="ctv" label={<span>CTV <span className="font-normal italic text-slate-500">(nếu có)</span></span>}>
                            <Input placeholder="Nhập tên CTV" maxLength={255} allowClear />
                          </Form.Item>
                          <Form.Item name="khoa_hoc" label="Khóa học">
                            <Input />
                          </Form.Item>
                          <Form.Item name="ghi_chu" label="Ghi chú" className="sm:col-span-2">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                        </>
                        </>
                      )}
                    </Form>
                  </div>
                )}
                {step === 1 && hs && <ChupAnhStep hs={hs} onSaved={setHs} />}
                {step === 2 && hs && <DuyetStep hs={hs} />}
                {step === 3 && hs && <InStep hs={hs} forms={forms} setForms={setForms} ngayLam={ngayLam} setNgayLam={setNgayLam} />}
              </BluePanel>
            </div>

            {/* Thanh dưới: trạng thái + thao tác nhanh + nút chính */}
            <div className={`grid shrink-0 items-stretch gap-4 ${coNghiepVu(hs)
              ? "lg:grid-cols-2 2xl:grid-cols-[minmax(0,3.6fr)_minmax(0,3.8fr)_minmax(0,5.6fr)_minmax(0,3.4fr)]"
              : "lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,4fr)]"}`}>
              <div className="rounded-2xl bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur">
                <div className="mb-1.5 flex items-center gap-2 text-[14px] font-bold" style={{ color: BLUE_DARK }}>
                  <FileTextOutlined style={{ color: BLUE }} /> Trạng thái hồ sơ
                </div>
                {hs ? (
                  <div className="flex items-center gap-3 rounded-xl px-3 py-1.5" style={{ background: st.bg }}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg text-white"
                      style={{ background: st.color }}>
                      {st.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[17px] font-bold leading-tight" style={{ color: st.color }}>
                        {st.label}
                      </div>
                      <div className="text-[12px] text-slate-700">Thời gian khai: {fmtDateTime(hs.thoi_gian_khai)}</div>
                      {/* KT: thời điểm kế toán thu (chưa thu -> X) · Khoá: khoá đã vào (chưa -> X) */}
                      <div className="mt-0.5 space-y-0.5">
                        <DongTrangThai label="KT" title={daThuKt ? "Kế toán đã thu tiền" : "Kế toán chưa thu"}>
                          {daThuKt ? `Đã thu: ${fmtDateTime(hs.kt_thu_at)}` : null}
                        </DongTrangThai>
                        <DongTrangThai label="Khoá" title={tenKhoaDaVao(hs) ? `Đã vào khoá${hs.lop_vao_khoa?.xep_lop_at || hs.xep_lop_at ? ` ngày ${fmtDate(hs.lop_vao_khoa?.xep_lop_at || hs.xep_lop_at)}` : ""}` : "Chưa vào khoá"}>
                          {tenKhoaDaVao(hs) || null}
                        </DongTrangThai>
                      </div>
                      {boHoc && hs.ly_do_bo_hoc && <div className="truncate text-[13px] text-slate-600">Lý do: {hs.ly_do_bo_hoc}</div>}
                      {hs.ly_do_bo_sung && (hs.trang_thai === "can_bo_sung" || hs.can_bo_sung_sau) && (
                        <div className="truncate text-[13px] text-orange-600">Bổ sung: {hs.ly_do_bo_sung}</div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="px-2 py-4 text-sm text-slate-500">Hồ sơ mới — chưa lưu</div>
                )}
              </div>
              <div className="rounded-2xl bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur">
                <div className="mb-1.5 flex items-center gap-2 text-[14px] font-bold" style={{ color: BLUE_DARK }}>
                  <ThunderboltFilled className="text-amber-400" /> Thao tác nhanh
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" disabled={!hs} onClick={() => setDetailOpen(true)}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-lg border-2 px-1 py-1 leading-tight border-blue-400 bg-white font-semibold transition hover:bg-blue-50 disabled:opacity-40" style={{ color: "#1d4ed8", fontSize: 13 }}>
                    <FileTextOutlined className="text-lg" /> Chi tiết
                  </button>
                  {hs?.trang_thai === "can_bo_sung" ? (
                    <button type="button" disabled={busy} onClick={() => run(() => moLaiHoSo(hs.id), "Đã chuyển về chờ duyệt")}
                      className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-lg border-2 px-1 py-1 leading-tight border-orange-300 bg-orange-50 font-semibold transition hover:brightness-95 disabled:opacity-40" style={{ color: "#ea580c", fontSize: 13 }}>
                      <UndoOutlined className="text-lg" /> Đã bổ sung
                    </button>
                  ) : (
                    <button type="button" disabled={!hs || hs.trang_thai === "da_in" || boHoc} onClick={() => setTraOpen(true)}
                      className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-lg border-2 px-1 py-1 leading-tight border-red-300 bg-red-50 font-semibold transition hover:brightness-95 disabled:opacity-40" style={{ color: "#ef4444", fontSize: 13 }}>
                      <RollbackOutlined className="text-lg" /> Trả bổ sung
                    </button>
                  )}
                  <Tooltip title={hs?.trang_thai === "da_in" ? "Hồ sơ đã in — không xoá được (dùng “Bỏ học”)" : "Xoá hồ sơ khi HV không học tiếp"}>
                    <button type="button" disabled={!hs || busy || hs.trang_thai === "da_in"} onClick={doXoa}
                      className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-lg border-2 px-1 py-1 leading-tight border-slate-300 bg-white font-semibold transition hover:border-red-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40" style={{ color: "#475569", fontSize: 13 }}>
                      <DeleteOutlined className="text-lg" /> Xoá
                    </button>
                  </Tooltip>
                </div>
              </div>
              {coNghiepVu(hs) && <NghiepVuButtons hs={hs} className="self-stretch" />}
              {primary && (
                <Tooltip title={primary.disabled && hs?.thieu_truong?.length ? `Còn thiếu: ${hs.thieu_truong.join(", ")}` : null}>
                  <button
                    type="button"
                    disabled={busy || primary.disabled}
                    onClick={primary.onClick}
                    className="flex h-12 w-full items-center justify-between gap-3 self-center rounded-xl px-5 text-white shadow-[0_10px_24px_rgba(22,163,74,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: "linear-gradient(180deg, #2fc35f 0%, #149a43 100%)", color: "#fff" }}
                  >
                    <span className="flex items-center gap-3 text-[18px] font-bold">
                      {busy ? <Spin size="small" /> : primary.label.startsWith("In") ? <FaPrint className="text-[20px]" /> : <FaCheck className="text-[20px]" />}
                      {primary.label}
                    </span>
                    <RightOutlined className="text-base" />
                  </button>
                </Tooltip>
              )}
            </div>
          </>
        )}
      </div>

      {modalCtx}
      <CauHinhModal open={toolModal === "cau_hinh"} onClose={() => setToolModal(null)} />
      <DongBoModal
        open={toolModal === "dong_bo"}
        onClose={() => setToolModal(null)}
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
          qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
          qc.invalidateQueries({ queryKey: ["tiep-sinh-queue-picker"] });
        }}
      />
      <QrKhaiModal open={toolModal === "qr"} onClose={() => setToolModal(null)} onConfig={() => setToolModal("cau_hinh")} />
      <CccdScanModal open={scanOpen} onClose={() => setScanOpen(false)} onResult={onScanResult} />
      <OcrCccdModal open={ocrOpen} onClose={() => setOcrOpen(false)} onResult={onScanResult} />
      <HoSoDetailModal id={hs?.id} open={detailOpen} onClose={() => setDetailOpen(false)} />
      <TraBoSungModal open={traOpen} onClose={() => setTraOpen(false)} onSubmit={doTraBoSung} loading={busy} thieu={hs?.thieu_truong || []} />
    </div>
  );
}
