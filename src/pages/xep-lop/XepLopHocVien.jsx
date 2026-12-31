import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox, Dropdown, Empty, Input, Modal, Pagination, Popover, Progress, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaHouse, FaRegCalendarDays, FaUsers, FaUserGroup, FaPlus, FaMagnifyingGlass, FaArrowsRotate, FaCircleCheck,
  FaGraduationCap, FaTrashCan, FaLocationDot, FaQrcode, FaRightLeft, FaPrint, FaRotateLeft, FaCheck, FaCircleInfo,
  FaEllipsisVertical, FaPen, FaXmark, FaAnglesLeft, FaAnglesRight, FaBookOpen, FaLayerGroup, FaCarSide, FaGear, FaFileImport, FaRegClock, FaUpRightAndDownLeftFromCenter,
  FaUserTie, FaCar, FaArrowsRotate as FaDoiXe, FaTriangleExclamation,
} from "react-icons/fa6";
import { getXlDuDieuKien, getXlLop, getXlChiTietLop, xlThemVaoLop, xlBoKhoiLop, xlVaoKhoa, xlXoaLop, getOtoGiaoVien, otoLuuGiaoVien, otoThemVaoLop, errMsg } from "../../apis/apiTiepSinh";
import { WEEKDAYS, COT_GPLX_KSK, fmtDate, fmtDateTime, useNow } from "../tiep-sinh/tiepSinhShared";
import { inHtml } from "../ke-toan/phieuThu";
import banner from "../../assets/ke-toan-banner.webp";
import LopModal from "./LopModal";
import QuetQrModal from "./QuetQrModal";
import QuanLyDauMoiModal from "./QuanLyDauMoiModal";
import LopHocVienModal from "./LopHocVienModal";
import { DoiXeModal, GiaoVienXeModal } from "./OtoModals";
import LopOtoModal from "./LopOtoModal";
import AnhHocVien from "./AnhHocVien";
import ChiTietHocVienModal from "../ke-toan/ChiTietHocVienModal";
import { C, SHADOW, HEAD, TABLE_HEAD, tenLop, danhSachLopHtml, canXeB1, HV_MOI_GV } from "./xepLopShared";

const khoaGv = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
/** Xe mặc định theo setup GV: lớp B1 dùng xe B1; lớp B2 / C1 dùng xe chính + xe B1 đi kèm */
const xeMacDinh = (gv, hang) => (String(hang || "").toUpperCase() === "B1"
  ? { xe: gv?.xe_b1 || null, xe_b1: null }
  : { xe: gv?.xe_chinh || null, xe_b1: canXeB1(hang) ? gv?.xe_b1 || null : null });

function OXe({ nhan, bienSo, canhBao }) {
  return (
    <div className="flex h-12 min-w-[150px] items-center gap-2.5 rounded-xl border bg-white px-3" style={{ borderColor: bienSo ? C.border : "#FFD3A8", boxShadow: SHADOW }}>
      <FaCar className="text-[22px]" style={{ color: bienSo ? C.sidebar : "#E8730C" }} />
      <div className="flex flex-col leading-tight">
        <span className="text-[11.5px] font-semibold" style={{ color: C.sub }}>{nhan}</span>
        <span className="text-[15px] font-extrabold" style={{ color: bienSo ? C.title : "#E8730C" }}>{bienSo || canhBao}</span>
      </div>
    </div>
  );
}

const CARD = "rounded-[18px] border bg-white";
// Cột ẩn/hiện của bảng "đủ điều kiện" (lưu theo máy)
const COT_AN_KEY = "xep-lop-cot-an-v1";
const COT_AN_MAC_DINH = ["loai_hinh", "khoa_hoc", "co_so", "thoi_gian_khai", "ngay_du_dk", "kt_nguoi_duyet", "nguoi_tiep_nhan"];
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };

function Nut({ icon, title, sub, style, onClick, disabled, className = "" }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${className}`}
      style={{ boxShadow: SHADOW, ...style }}>
      <span className="text-[19px]">{icon}</span>
      <span className="flex flex-col items-start leading-tight">
        <span className="text-[14px] font-bold">{title}</span>
        {sub && <span className="text-[11.5px] font-medium opacity-90">{sub}</span>}
      </span>
    </button>
  );
}

function ThongKe({ icon, color, label, value }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-white px-5 py-3" style={{ borderColor: C.border, boxShadow: SHADOW }}>
      <span className="text-[36px]" style={{ color }}>{icon}</span>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold" style={{ color: C.text }}>{label}</div>
        <div className="text-[28px] font-extrabold leading-tight tabular-nums" style={{ color: C.title }}>{Number(value || 0).toLocaleString("vi-VN")}</div>
      </div>
    </div>
  );
}

function SoLieu({ value, label, bg, color }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl py-2" style={{ background: bg }}>
      <span className="text-[28px] font-extrabold leading-none tabular-nums" style={{ color }}>{value}</span>
      <span className="mt-1 text-[13px] font-semibold" style={{ color }}>{label}</span>
    </div>
  );
}

/** Đo chiều cao phần tử (để bảng cuộn bên trong, trang cố định 1 màn hình) */
function useCao(macDinh) {
  const ref = useRef(null);
  const [cao, setCao] = useState(macDinh);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setCao(Math.floor(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, cao];
}

/** oto = true: màn "Vào khóa ô tô" — chọn GV (xe tự gắn theo GV) rồi chọn tối đa 5 HV / GV */
export default function XepLopHocVien({ oto = false }) {
  const loai = oto ? "oto" : "moto";
  const [bangRef, caoBang] = useCao(400);
  const [bangLopRef, caoBangLop] = useCao(300);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const now = useNow();
  const [lopId, setLopId] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [loc, setLoc] = useState({ search: "", co_so: undefined, hang: undefined, dau_moi: undefined, cu_den_moi: localStorage.getItem("xep-lop-cu-den-moi") === "1" || undefined });
  const [page, setPage] = useState({ page: 1, limit: 10 });
  const [checked, setChecked] = useState([]);
  const [xemHv, setXemHv] = useState(null); // id học viên xem chi tiết (double-click)
  const [lopModal, setLopModal] = useState({ open: false, lop: null });
  const [qrOpen, setQrOpen] = useState(false);
  const [dauMoiOpen, setDauMoiOpen] = useState(false);
  const [lopHvOpen, setLopHvOpen] = useState(false);
  const [maQuet, setMaQuet] = useState(null); // mã quét được ngay trên trang (máy quét cầm tay)
  const [saving, setSaving] = useState(false);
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
    } catch { /* bỏ qua */ }
  }, [cotAn]);

  // Lớp dự kiến
  const { data: lopRes, isLoading: lopLoading } = useQuery({ queryKey: ["xl-lop", "ds", loai], queryFn: () => getXlLop({ loai }), staleTime: 0 });
  const dsLop = useMemo(() => lopRes?.data || [], [lopRes]);
  useEffect(() => {
    if (dsLop.length && !dsLop.some((l) => l.id === lopId)) setLopId(dsLop[0].id);
    if (!dsLop.length && lopId) setLopId(null);
  }, [dsLop, lopId]);
  const lop = dsLop.find((l) => l.id === lopId) || null;

  // ─── Ô tô: nhóm GV – xe đang chọn (chưa xác nhận) ───
  const [gvChon, setGvChon] = useState(null); // tên GV đang chọn HV
  const [nhomChon, setNhomChon] = useState({}); // khoaGv -> { giao_vien, xe, xe_b1, ids }
  const [moGv, setMoGv] = useState(false);
  const [doiXeOpen, setDoiXeOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const { data: gvRes, isFetching: gvLoading } = useQuery({
    queryKey: ["oto-gv", "lop", lopId], queryFn: () => getOtoGiaoVien({ lop_id: lopId || undefined }), enabled: oto, staleTime: 0,
  });
  const dsGv = useMemo(() => gvRes?.data || [], [gvRes]);
  const gvInfo = dsGv.find((g) => khoaGv(g.giao_vien) === khoaGv(gvChon)) || null;
  const nhomHienTai = gvChon ? nhomChon[khoaGv(gvChon)] || null : null;
  const xeHienTai = nhomHienTai || xeMacDinh(gvInfo, lop?.hang);
  const daCoTrongLop = gvInfo?.da_co_trong_lop || 0;
  const soDangChonGv = (nhomHienTai?.ids.length || 0) + daCoTrongLop;
  const dsChon = oto ? Object.values(nhomChon).flatMap((n) => n.ids) : checked;
  const chuSoHuu = useMemo(() => {
    const m = new Map();
    Object.values(nhomChon).forEach((n) => n.ids.forEach((id) => m.set(id, n.giao_vien)));
    return m;
  }, [nhomChon]);

  // Đổi lớp -> bỏ các dòng đang tick. Mô tô: lọc sẵn theo hạng của lớp.
  // Ô tô: KHÔNG lọc sẵn (trước đây lọc theo hạng lớp đang chọn nên học viên hạng B1 / B... bị ẩn khi đang chọn lớp B2 / C1);
  // dòng khác hạng lớp được đánh dấu và không tick được.
  useEffect(() => {
    setLoc((l) => ({ ...l, hang: oto ? undefined : lop?.hang || undefined }));
    setPage((p) => ({ ...p, page: 1 }));
    setChecked([]);
    setNhomChon({});
    setGvChon(null);
  }, [lop?.id, lop?.hang, oto]);
  const khacHangLop = (r) => !!lop?.hang && String(r.hang || "").toUpperCase() !== String(lop.hang).toUpperCase();

  const chonGv = (ten) => {
    setGvChon(ten || null);
    setMoGv(false);
  };
  const thongBaoDu = (ten) => Modal.success({
    title: `Đã chọn đủ ${HV_MOI_GV} học viên cho GV ${ten}`,
    content: "Hãy chọn giáo viên tiếp theo để tiếp tục xếp học viên.",
    okText: "Chọn giáo viên tiếp theo",
    onOk: () => setTimeout(() => setMoGv(true), 150),
  });
  /** Tick / bỏ tick HV cho GV đang chọn (tối đa 5 / GV, tính cả HV đã có trong lớp) */
  const chonHvOto = (ids, them) => {
    if (!lop) return message.warning("Chưa có lớp — bấm “Tạo lớp mới” trước");
    if (!gvChon) {
      setMoGv(true);
      return message.warning("Chọn giáo viên & xe tập lái trước (bước 1)");
    }
    const k = khoaGv(gvChon);
    const cu = nhomChon[k] || { giao_vien: gvChon, ...xeMacDinh(gvInfo, lop.hang), ids: [] };
    if (!them) {
      setNhomChon((s) => ({ ...s, [k]: { ...cu, ids: cu.ids.filter((x) => !ids.includes(x)) } }));
      return;
    }
    const khac = ids.filter((id) => chuSoHuu.has(id) && khoaGv(chuSoHuu.get(id)) !== k);
    if (khac.length && khac.length === ids.length) return message.info(`Học viên đã được chọn cho GV ${chuSoHuu.get(khac[0])}`);
    const moi = ids.filter((id) => !chuSoHuu.has(id));
    const conCho = HV_MOI_GV - daCoTrongLop - cu.ids.length;
    if (conCho <= 0) return thongBaoDu(gvChon);
    const lay = moi.slice(0, conCho);
    setNhomChon((s) => ({ ...s, [k]: { ...cu, ids: [...cu.ids, ...lay] } }));
    if (moi.length > lay.length) message.warning(`Mỗi giáo viên tối đa ${HV_MOI_GV} học viên — chỉ lấy thêm ${lay.length}`);
    if (lay.length === conCho) thongBaoDu(gvChon);
  };
  const apDungXe = async ({ xe, xe_b1, luu_mac_dinh }) => {
    const k = khoaGv(gvChon);
    setNhomChon((s) => ({ ...s, [k]: { ...(s[k] || { giao_vien: gvChon, ids: [] }), xe, xe_b1 } }));
    setDoiXeOpen(false);
    if (luu_mac_dinh && gvInfo) {
      try {
        const laB1 = String(lop?.hang).toUpperCase() === "B1";
        await otoLuuGiaoVien({ ...gvInfo, ...(laB1 ? { xe_b1: xe } : { xe_chinh: xe, ...(xe_b1 ? { xe_b1 } : {}) }) });
        message.success(`Đã lưu xe mặc định cho GV ${gvInfo.giao_vien}`);
        qc.invalidateQueries({ queryKey: ["oto-gv"] });
      } catch (e) {
        message.error(errMsg(e, "Không lưu được xe mặc định"));
      }
    }
  };

  const { data: ctRes, isFetching: ctLoading } = useQuery({
    queryKey: ["xl-lop", lopId], queryFn: () => getXlChiTietLop(lopId), enabled: !!lopId, staleTime: 0,
  });
  const trongLop = ctRes?.data?.lop?.id === lopId ? ctRes.data.hoc_vien : [];

  // Học viên đủ điều kiện (kế toán đã thu đủ), chưa xếp lớp
  const params = useMemo(() => ({ ...loc, search: loc.search || undefined, ...page, loai }), [loc, page, loai]);
  const { data: dsRes, isLoading, isFetching, isPlaceholderData } = useQuery({
    queryKey: ["xl-du-dk", params], queryFn: () => getXlDuDieuKien(params), staleTime: 0, refetchInterval: 30000, placeholderData: keepPreviousData,
  });
  const dd = dsRes?.data;
  const rows = dd?.data || [];
  const total = dd?.pagination?.total || 0;
  const soTrang = Math.max(1, Math.ceil(total / page.limit));
  const boLoc = dd?.bo_loc || { co_so: [], hang: [], dau_moi: [] };
  const tk = dd?.thong_ke || {};

  // Máy quét cầm tay "gõ" mã rất nhanh rồi Enter: quét ở bất kỳ đâu trên trang -> mở popup xử lý luôn
  const quetRef = useRef({ buf: "", t: 0, nhanh: 0 });
  const trangThaiRef = useRef({});
  trangThaiRef.current = { lop, qrOpen, oto, lopModalOpen: lopModal.open || dauMoiOpen || lopHvOpen || setupOpen || doiXeOpen };
  useEffect(() => {
    const onKey = (e) => {
      const st = trangThaiRef.current;
      if (st.oto || st.qrOpen || st.lopModalOpen || e.ctrlKey || e.altKey || e.metaKey) return; // ô tô: xếp theo GV, không quét QR
      const q = quetRef.current;
      const now = Date.now();
      if (e.key === "Enter") {
        const code = q.buf.trim();
        const laMayQuet = code.length >= 6 && q.nhanh >= code.length - 2;
        quetRef.current = { buf: "", t: 0, nhanh: 0 };
        if (!laMayQuet) return;
        e.preventDefault();
        e.stopPropagation();
        // mã đã bị gõ vào ô tìm kiếm -> trả lại nội dung cũ
        setSearchText((v) => (v.endsWith(code) ? v.slice(0, -code.length) : v));
        if (!st.lop) return message.warning("Chọn hoặc tạo lớp trước khi quét QR");
        setMaQuet({ ma: code, t: now });
        setQrOpen(true);
        return;
      }
      if (e.key.length !== 1) return;
      const gap = now - q.t;
      quetRef.current = { buf: gap > 120 ? e.key : q.buf + e.key, t: now, nhanh: gap > 120 ? 0 : q.nhanh + (gap < 50 ? 1 : 0) };
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["xl-lop"] });
    qc.invalidateQueries({ queryKey: ["xl-du-dk"] });
    if (oto) qc.invalidateQueries({ queryKey: ["oto-gv"] });
  };
  const doiLoc = (k, v) => {
    if (k === "cu_den_moi") localStorage.setItem("xep-lop-cu-den-moi", v ? "1" : "0");
    setLoc((l) => ({ ...l, [k]: v }));
    setPage((p) => ({ ...p, page: 1 }));
  };

  const conTrong = lop ? Math.max(0, lop.suc_chua - lop.si_so) : 0;
  const pct = lop ? Math.round((lop.si_so / Math.max(1, lop.suc_chua)) * 100) : 0;

  const xacNhanOto = async () => {
    if (!lop) return message.warning("Chưa có lớp — bấm “Tạo lớp mới” trước");
    const nhom = Object.values(nhomChon).filter((n) => n.ids.length);
    if (!nhom.length) return message.warning("Chọn giáo viên rồi tick chọn học viên");
    if (dsChon.length > conTrong) return message.warning(`Lớp chỉ còn ${conTrong} chỗ trống`);
    const thieuXe = nhom.filter((n) => !n.xe || (canXeB1(lop.hang) && !n.xe_b1));
    if (thieuXe.length) {
      setGvChon(thieuXe[0].giao_vien);
      return message.warning(`GV ${thieuXe[0].giao_vien} chưa đủ xe${canXeB1(lop.hang) ? " (xe tập lái + xe B1)" : ""} — bấm “Đổi xe” để chọn`);
    }
    setSaving(true);
    try {
      await otoThemVaoLop(lop.id, nhom.map(({ giao_vien, xe, xe_b1, ids }) => ({ giao_vien, xe, xe_b1, ids })));
      message.success(`Đã đưa ${dsChon.length} học viên (${nhom.length} giáo viên) vào lớp ${tenLop(lop)}`);
      setNhomChon({});
      setGvChon(null);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không đưa được vào lớp"));
    } finally {
      setSaving(false);
    }
  };

  const xacNhan = async () => {
    if (oto) return xacNhanOto();
    if (!lop) return message.warning("Chưa có lớp — bấm “Tạo lớp mới” trước");
    if (!checked.length) return message.warning("Tick chọn học viên trong danh sách đủ điều kiện");
    if (checked.length > conTrong) return message.warning(`Lớp chỉ còn ${conTrong} chỗ trống`);
    setSaving(true);
    try {
      await xlThemVaoLop(lop.id, checked);
      message.success(`Đã đưa ${checked.length} học viên vào lớp ${tenLop(lop)}`);
      setChecked([]);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không đưa được vào lớp"));
    } finally {
      setSaving(false);
    }
  };

  const boKhoiLop = async (ids) => {
    try {
      await xlBoKhoiLop(lop.id, ids);
      message.success("Đã bỏ khỏi lớp");
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không bỏ được"));
    }
  };

  const vaoKhoa = () => {
    if (!lop) return;
    if (!lop.si_so) return message.warning("Lớp chưa có học viên nào");
    Modal.confirm({
      title: `Vào khoá lớp ${tenLop(lop)}?`,
      content: (
        <div>
          Lớp có <b>{lop.si_so}</b>/{lop.suc_chua} học viên. Sau khi vào khoá, lớp được chuyển sang mục <b>Danh sách lớp</b> và
          không thêm / bớt học viên ở đây được nữa.
        </div>
      ),
      okText: "Vào khoá",
      onOk: async () => {
        try {
          await xlVaoKhoa(lop.id);
          message.success(`Lớp ${tenLop(lop)} đã vào khoá — xem ở mục Danh sách lớp`);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Vào khoá thất bại"));
        }
      },
    });
  };

  const xoaLop = () => {
    Modal.confirm({
      title: `Xoá lớp dự kiến ${tenLop(lop)}?`,
      content: lop.si_so ? `${lop.si_so} học viên trong lớp sẽ quay về danh sách đủ điều kiện.` : "Lớp chưa có học viên.",
      okText: "Xoá lớp",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await xlXoaLop(lop.id);
          message.success("Đã xoá lớp");
          setLopId(null);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Xoá lớp thất bại"));
        }
      },
    });
  };

  // Cùng kiểu bảng Kế toán / Tiếp sinh: cột không "always" bật/tắt được
  const nowrap = (v) => <span className="whitespace-nowrap">{v || "—"}</span>;
  const COT = [
    { key: "stt", title: "STT", width: 52, align: "center", always: true, render: (_, __, i) => (page.page - 1) * page.limit + i + 1 },
    { key: "anh", title: "Ảnh", width: 64, align: "center", render: (_, r) => <AnhHocVien hv={r} size={36} /> },
    { key: "ma_ho_so", title: "Mã hồ sơ", width: 150 },
    { key: "ho_ten", title: "Họ và tên", width: 160, ellipsis: true, always: true },
    { key: "ngay_sinh", title: "Ngày sinh", width: 100, align: "center", render: (v) => nowrap(fmtDate(v)) },
    { key: "cccd", title: "CCCD/CMND", width: 125 },
    { key: "dien_thoai", title: "SĐT", width: 110, render: nowrap },
    { key: "dia_chi", title: "Địa chỉ", width: 200, ellipsis: { showTitle: true } },
    { key: "loai_hinh", title: "Loại hình", width: 150, ellipsis: { showTitle: true } },
    { key: "khoa_hoc", title: "Khoá học", width: 170, ellipsis: { showTitle: true } },
    { key: "hang", title: "Hạng", width: 62, align: "center",
      render: (v, r) => (khacHangLop(r)
        ? <Tooltip title={`Khác hạng lớp đang chọn (${lop.hang}) — chọn / tạo lớp hạng ${v || "—"} để xếp`}><span className="font-semibold text-orange-600">{v || "—"}</span></Tooltip>
        : v) },
    ...COT_GPLX_KSK,
    { key: "dau_moi", title: "Đầu mối", width: 150, ellipsis: { showTitle: true } },
    { key: "co_so", title: "Cơ sở", width: 120, ellipsis: { showTitle: true } },
    { key: "thoi_gian_khai", title: "Thời gian khai", width: 140, render: (v) => nowrap(fmtDateTime(v)) },
    { key: "ngay_nop", title: "Ngày nộp hồ sơ", width: 130, align: "center", render: (v) => nowrap(fmtDate(v)) },
    { key: "ngay_du_dk", title: "Ngày đóng đủ HP", width: 140, render: (v) => nowrap(fmtDateTime(v)) },
    { key: "kt_nguoi_duyet", title: "Kế toán duyệt", width: 150, ellipsis: { showTitle: true } },
    { key: "nguoi_tiep_nhan", title: "Người tiếp nhận", width: 150, ellipsis: { showTitle: true } },
    {
      key: "thu_hoc_phi", title: "Thu học phí", width: 110, align: "center",
      render: (_, r) => (r.da_thu_du ? (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#DCF5E5", color: C.success }}>
          <FaCircleCheck /> Đã thu
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#FFEBD6", color: "#E8730C" }}>
          <FaRegClock /> Chưa thu
        </span>
      )),
    },
    {
      key: "trang_thai", title: "Trạng thái", width: 110, align: "center",
      render: (_, r) => (r.nhap_vao_khoa && !r.da_thu_du ? (
        <Tooltip title="Nhập DS hàng loạt (đầu mối) — vào học trước, thu học phí sau">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#EDE3FF", color: C.purple }}>
            <FaUserGroup /> Đầu mối
          </span>
        </Tooltip>
      ) : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#DCF5E5", color: C.success }}>
          <FaCircleCheck /> Đủ ĐK
        </span>
      )),
    },
  ];
  if (oto) {
    COT.splice(3, 0, {
      key: "gv_chon", title: "Giáo viên", width: 150, always: true,
      render: (_, r) => (chuSoHuu.has(r.id) ? (
        <span className="inline-flex max-w-full items-center gap-1 truncate rounded-md px-2 py-0.5 text-[12.5px] font-semibold"
          style={khoaGv(chuSoHuu.get(r.id)) === khoaGv(gvChon) ? { background: "#DCF5E5", color: C.success } : { background: "#EDE3FF", color: C.purple }}>
          <FaUserTie className="shrink-0" /> <span className="truncate">{chuSoHuu.get(r.id)}</span>
        </span>
      ) : <span style={{ color: C.sub }}>—</span>),
    });
  }
  const columns = COT.filter((c) => c.always || !cotAn.includes(c.key))
    .map((c) => ({ ...c, always: undefined, xuat: undefined, dataIndex: ["stt", "trang_thai", "thu_hoc_phi", "gv_chon"].includes(c.key) ? undefined : c.key }));
  const tableWidth = columns.reduce((t, c) => t + (c.width || 100), 44);

  const navBtn = "flex h-8 w-8 items-center justify-center rounded-md border bg-white text-[12px] transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="relative -m-4 flex h-[calc(100vh-64px)] min-h-[640px] flex-col gap-3.5 overflow-hidden px-4 pb-4 pt-3 sm:px-5"
      style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      <img src={banner} alt="" aria-hidden
        className="pointer-events-none absolute -top-[4px] left-1/2 hidden h-[128px] w-auto max-w-none -translate-x-1/2 select-none lg:block"
        style={{ WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", WebkitMaskComposite: "source-in", maskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", maskComposite: "intersect", opacity: 0.8 }} />

      {/* Tiêu đề */}
      <div className="relative flex min-h-[64px] flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full bg-white text-[28px]" style={{ boxShadow: SHADOW, color: C.primary }}>
            <FaHouse />
          </span>
          <div>
            <div className="text-[26px] font-extrabold leading-tight" style={{ color: C.title }}>Quản lý xếp lớp học viên — {oto ? "Ô tô" : "Mô tô"}</div>
            <div className="text-[15px]" style={{ color: C.text }}>{oto ? "Chọn giáo viên phụ trách, xe tập lái và đưa học viên vào lớp học" : "Chọn học viên đủ điều kiện để đưa vào lớp học"}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[20px]" style={{ boxShadow: SHADOW, color: C.primary }}>
            <FaRegCalendarDays />
          </span>
          <div className="leading-tight" style={{ color: C.title }}>
            <div className="text-[14px]">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
            <div className="text-[22px] font-extrabold tabular-nums">{now.format("HH:mm:ss")}</div>
          </div>
        </div>
      </div>

      {/* Thống kê */}
      <div className="relative grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <ThongKe icon={<FaUsers />} color={C.primary} label="Chờ xếp lớp" value={tk.chua_xep} />
        <ThongKe icon={<FaBookOpen />} color={C.success} label="Đã vào lớp" value={tk.da_vao_lop} />
        <ThongKe icon={<FaLayerGroup />} color={C.light} label="Số lớp đang học" value={tk.lop_dang_hoc} />
        <ThongKe icon={<FaCarSide />} color="#0EA5C6" label="Số lớp dự kiến" value={tk.lop_du_kien} />
        <ThongKe icon={<FaGraduationCap />} color={C.purple} label="Tổng học viên" value={tk.tong} />
      </div>

      <div className="relative grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Cột trái: bộ lọc + danh sách đủ điều kiện */}
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-10 min-w-[260px] flex-1 overflow-hidden rounded-lg border bg-white focus-within:border-[#0878F9]" style={{ borderColor: C.border }}>
              <Input variant="borderless" allowClear placeholder="Tìm kiếm theo tên, CCCD, SĐT, mã hồ sơ..." value={searchText}
                prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!h-full"
                onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) doiLoc("search", ""); }}
                onPressEnter={() => doiLoc("search", searchText.trim())} />
            </div>
            <Select allowClear placeholder="Tất cả cơ sở" value={loc.co_so} onChange={(v) => doiLoc("co_so", v)} className="!h-10 w-[150px]"
              options={boLoc.co_so.map((v) => ({ value: v, label: v }))} />
            <Select allowClear placeholder="Tất cả hạng" value={loc.hang} onChange={(v) => doiLoc("hang", v)} className="!h-10 w-[130px]"
              options={boLoc.hang.map((v) => ({ value: v, label: `Hạng ${v}` }))} />
            <Select allowClear showSearch placeholder="Tất cả đầu mối" value={loc.dau_moi} onChange={(v) => doiLoc("dau_moi", v)} className="!h-10 w-[160px]"
              options={boLoc.dau_moi.map((v) => ({ value: v, label: v }))} />
            <label className="flex h-10 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-lg border bg-white px-3 text-[14px] font-semibold transition hover:border-blue-400"
              style={{ borderColor: loc.cu_den_moi ? C.primary : C.border, color: C.sidebar }}>
              <Checkbox checked={!!loc.cu_den_moi} onChange={(e) => doiLoc("cu_den_moi", e.target.checked || undefined)} />
              Cũ đến mới
            </label>
            <button type="button" onClick={lamMoi}
              className="flex h-10 items-center gap-2 rounded-lg border bg-white px-3.5 text-[14px] font-semibold transition hover:border-blue-400"
              style={{ borderColor: C.border, color: C.sidebar }}>
              <FaArrowsRotate className={isFetching ? "animate-spin" : ""} /> Làm mới
            </button>
          </div>

          {oto && (
            <div className="flex shrink-0 flex-col gap-2 rounded-[18px] border-2 bg-white px-4 py-3" style={{ borderColor: "#c9a5ff", boxShadow: SHADOW }}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-2 text-[16px] font-bold" style={{ color: C.sidebar }}>
                  <FaUserTie className="text-[20px]" />
                  <span className="flex h-6 w-6 items-center justify-center rounded-full text-[13px] text-white" style={{ background: C.primary }}>1</span>
                  Chọn giáo viên & xe tập lái <span className="text-red-500">(bắt buộc)</span>
                </span>
                <Select showSearch allowClear value={gvChon || undefined} onChange={chonGv} open={moGv} onOpenChange={setMoGv}
                  disabled={!lop} loading={gvLoading} placeholder={lop ? "Chọn giáo viên" : "Chọn lớp trước"}
                  className="h-11 min-w-[240px] flex-1 [&_.ant-select-selector]:!rounded-xl [&_.ant-select-selection-item]:!font-bold" popupMatchSelectWidth={420}
                  filterOption={(q, o) => o.tim.includes(q.toLowerCase())}
                  options={dsGv.map((g) => {
                    const xe = xeMacDinh(g, lop?.hang);
                    const dangChon = nhomChon[khoaGv(g.giao_vien)]?.ids.length || 0;
                    const so = g.da_co_trong_lop + dangChon;
                    return {
                      value: g.giao_vien, tim: `${g.giao_vien} ${g.xe_chinh || ""} ${g.xe_b1 || ""}`.toLowerCase(),
                      label: (
                        <span className="flex items-center gap-2">
                          <span className="truncate">{g.giao_vien}</span>
                          {so > 0 && <span className="ml-auto shrink-0 rounded-full px-2 text-[11.5px] font-bold" style={so >= HV_MOI_GV ? { background: "#DCF5E5", color: C.success } : { background: C.soft, color: C.sidebar }}>{so}/{HV_MOI_GV}</span>}
                        </span>
                      ),
                      xe, lopKhac: g.lop_khac,
                    };
                  })}
                  optionRender={({ data, label }) => (
                    <div className="flex flex-col py-0.5">
                      <div className="font-semibold">{label}</div>
                      <div className="text-[12px]" style={{ color: C.sub }}>
                        {[data.xe.xe, data.xe.xe_b1].filter(Boolean).join(" + ") || <span className="text-orange-500">Chưa setup xe</span>}
                        {data.lopKhac?.length > 0 && <span className="ml-2 text-orange-500">· Đang dạy {data.lopKhac.join(", ")}</span>}
                      </div>
                    </div>
                  )} />
                {gvChon && (
                  <>
                    <OXe nhan={`Xe tập lái (${lop?.hang || ""})`} bienSo={xeHienTai.xe} canhBao="Chưa có xe" />
                    {canXeB1(lop?.hang) && <OXe nhan="Xe BSTĐ (B1)" bienSo={xeHienTai.xe_b1} canhBao="Chưa có xe B1" />}
                    <button type="button" onClick={() => setDoiXeOpen(true)}
                      className="flex h-12 items-center gap-1.5 rounded-xl border bg-white px-3 text-[14px] font-bold transition hover:border-blue-400"
                      style={{ borderColor: C.border, color: C.primary, boxShadow: SHADOW }}>
                      <FaDoiXe /> Đổi xe
                    </button>
                  </>
                )}
                <Tooltip title="Setup giáo viên – xe (xe tự gắn theo GV)">
                  <button type="button" aria-label="Setup GV – xe" onClick={() => setSetupOpen(true)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border bg-white text-[18px] transition hover:border-blue-400"
                    style={{ borderColor: C.border, color: C.sidebar, boxShadow: SHADOW }}>
                    <FaGear />
                  </button>
                </Tooltip>
              </div>
              {(gvInfo?.lop_khac?.length > 0 || Object.values(nhomChon).some((n) => n.ids.length)) && (
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  {gvInfo?.lop_khac?.length > 0 && (
                    <span className="flex items-center gap-1.5 font-semibold text-orange-600"><FaTriangleExclamation /> GV đang dạy: {gvInfo.lop_khac.join(", ")}</span>
                  )}
                  {Object.values(nhomChon).filter((n) => n.ids.length).map((n) => (
                    <span key={khoaGv(n.giao_vien)} role="button" tabIndex={0} onClick={() => setGvChon(n.giao_vien)} onKeyDown={(e) => e.key === "Enter" && setGvChon(n.giao_vien)}
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold"
                      style={khoaGv(n.giao_vien) === khoaGv(gvChon) ? { borderColor: C.success, background: "#DCF5E5", color: C.success } : { borderColor: "#c9a5ff", background: "#F5EEFF", color: C.purple }}>
                      <FaUserTie /> {n.giao_vien}: {n.ids.length} HV
                      <FaXmark className="hover:opacity-60" onClick={(e) => { e.stopPropagation(); setNhomChon((s) => { const c = { ...s }; delete c[khoaGv(n.giao_vien)]; return c; }); }} />
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={`${CARD} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`} style={cardStyle}>
            <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-2.5 text-white" style={{ background: HEAD }}>
              {oto ? (
                <span className="flex flex-1 items-center gap-2.5 text-[17px] font-bold">
                  <FaUsers />
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[13px]" style={{ color: C.primary }}>2</span>
                  Chọn học viên để đưa vào lớp ({gvChon ? soDangChonGv : 0}/{HV_MOI_GV})
                  <span className="text-[13px] font-medium opacity-90">· đủ điều kiện {total}</span>
                </span>
              ) : (
                <span className="flex flex-1 items-center gap-2.5 text-[17px] font-bold"><FaUsers /> Danh sách học viên đủ điều kiện ({total})</span>
              )}
              <button type="button" onClick={() => navigate(oto ? "/xep-lop-nhap-hang-loat?ve=oto" : "/xep-lop-nhap-hang-loat")}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/70 px-3 py-1 text-[13px] font-bold text-white transition hover:brightness-110"
                style={{ background: `linear-gradient(180deg, #a874ff, ${C.purple})` }}>
                <FaFileImport /> Nhập DS hàng loạt
              </button>
              <button type="button" onClick={() => setDauMoiOpen(true)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/70 bg-white/15 px-3 py-1 text-[13px] font-bold text-white transition hover:bg-white/25">
                <FaUserGroup /> Quản lý CTV
              </button>
              <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[13px] font-bold" style={{ color: C.success }}>
                <FaCircleCheck /> Đã đóng đủ học phí
              </span>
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
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1 text-[13px] font-bold transition hover:brightness-95"
                  style={{ color: C.primary }}>
                  <FaGear /> Cột{cotAn.length ? ` (ẩn ${cotAn.length})` : ""}
                </button>
              </Popover>
            </div>
            <div className="flex min-h-0 flex-1 flex-col p-3">
              <div ref={bangRef} className="min-h-0 flex-1">
              <Table rowKey="id" size="small" columns={columns} dataSource={rows} pagination={false}
                loading={isLoading || (isFetching && isPlaceholderData)} scroll={{ x: tableWidth, y: Math.max(100, caoBang - 58) }}
                rowSelection={oto ? {
                  selectedRowKeys: dsChon, columnWidth: 44, fixed: true,
                  getCheckboxProps: (r) => ({ disabled: khacHangLop(r) || (chuSoHuu.has(r.id) && khoaGv(chuSoHuu.get(r.id)) !== khoaGv(gvChon)) }),
                  onSelect: (r, chon) => chonHvOto([r.id], chon),
                  onSelectAll: (chon, _, doi) => chonHvOto(doi.map((r) => r.id), chon),
                } : {
                  selectedRowKeys: checked, columnWidth: 44, fixed: true,
                  getCheckboxProps: (r) => ({ disabled: khacHangLop(r) }),
                  onChange: (keys) => {
                    const trang = rows.map((r) => r.id);
                    setChecked((cu) => [...cu.filter((id) => !trang.includes(id)), ...keys]);
                  },
                }}
                onRow={(r) => ({
                  onDoubleClick: () => setXemHv(r.id),
                  onClick: () => (khacHangLop(r)
                    ? message.info(`${r.ho_ten} học hạng ${r.hang || "—"}, khác hạng lớp ${lop.hang} — chọn / tạo lớp hạng ${r.hang || "—"} để xếp`)
                    : oto
                    ? (chuSoHuu.has(r.id) && khoaGv(chuSoHuu.get(r.id)) !== khoaGv(gvChon)
                      ? message.info(`Học viên đã được chọn cho GV ${chuSoHuu.get(r.id)} — bấm tên GV ở bước 1 để sửa`)
                      : chonHvOto([r.id], !chuSoHuu.has(r.id)))
                    : setChecked((cu) => (cu.includes(r.id) ? cu.filter((x) => x !== r.id) : [...cu, r.id]))),
                  className: "cursor-pointer",
                })}
                rowClassName={(r) => (khacHangLop(r) ? "[&>td]:!bg-orange-50/60 opacity-60" : oto && chuSoHuu.has(r.id) && khoaGv(chuSoHuu.get(r.id)) !== khoaGv(gvChon) ? "[&>td]:!bg-[#F5EEFF] opacity-70"
                  : dsChon.includes(r.id) ? "[&>td]:!bg-[#EAF3FF]" : "")}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có học viên đã đóng đủ học phí (hoặc đã xếp lớp hết)" /> }}
                components={{
                  header: {
                    cell: (props) => <th {...props} style={{ ...props.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", padding: "7px 6px", borderColor: TABLE_HEAD, borderInlineEnd: "1px solid rgba(255,255,255,0.18)" }} />,
                  },
                }}
                className="overflow-hidden rounded-xl [&_.ant-table-tbody>tr.ant-table-row>td]:!py-[8px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]" />
              </div>
              <div className="mt-3 flex shrink-0 flex-wrap items-center gap-3">
                <span className="text-[14px]" style={{ color: C.text }}>
                  Hiển thị {total ? (page.page - 1) * page.limit + 1 : 0} - {Math.min(page.page * page.limit, total)} trong tổng số {total} hồ sơ
                </span>
                <div className="ml-auto flex items-center gap-1.5">
                  <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={page.page <= 1} onClick={() => setPage((p) => ({ ...p, page: 1 }))}><FaAnglesLeft /></button>
                  <Pagination size="small" current={page.page} pageSize={page.limit} total={total} showSizeChanger={false}
                    onChange={(p) => setPage((s) => ({ ...s, page: p }))}
                    className="[&_.ant-pagination-item]:!h-8 [&_.ant-pagination-item]:!min-w-8 [&_.ant-pagination-item]:!rounded-md [&_.ant-pagination-item]:!border-[#D7E5F8] [&_.ant-pagination-item]:!leading-[30px] [&_.ant-pagination-item-active]:!border-[#0878F9] [&_.ant-pagination-item-active]:!bg-[#0878F9] [&_.ant-pagination-item-active_a]:!text-white" />
                  <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={page.page >= soTrang} onClick={() => setPage((p) => ({ ...p, page: soTrang }))}><FaAnglesRight /></button>
                  <Select value={page.limit} onChange={(l) => setPage({ page: 1, limit: l })} className="ml-1 w-[104px]"
                    options={[10, 20, 50, 100].map((n) => ({ value: n, label: `${n} / trang` }))} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: khoá học + học viên trong lớp */}
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          {/* Chọn lớp dự kiến + tạo lớp */}
          <div className="flex items-center gap-2">
            <Select value={lop ? lop.id : undefined} onChange={setLopId} loading={lopLoading} placeholder="Chưa có lớp dự kiến"
              className="h-11 min-w-0 flex-1 [&_.ant-select-selector]:!rounded-xl" popupMatchSelectWidth={false}
              options={dsLop.map((l) => ({ value: l.id, label: l }))}
              labelRender={({ value }) => {
                const l = dsLop.find((x) => x.id === value);
                return l ? (
                  <span className="flex items-center gap-2 font-bold" style={{ color: C.title }}>
                    <FaUserGroup style={{ color: C.primary }} /> {tenLop(l)}{l.ngay_khai_giang ? ` (${fmtDate(l.ngay_khai_giang)})` : ""}
                    <span className="ml-auto rounded-full px-2 text-[12px] tabular-nums" style={{ background: C.bg, color: C.text }}>{l.si_so}/{l.suc_chua}</span>
                  </span>
                ) : null;
              }}
              optionRender={({ data }) => {
                const l = data.label;
                return (
                  <span className="flex items-center gap-3">
                    <b style={{ color: C.title }}>{tenLop(l)}</b>
                    <span style={{ color: C.sub }}>{l.ngay_khai_giang ? fmtDate(l.ngay_khai_giang) : ""}</span>
                    <span className="ml-auto rounded-full px-2 text-[12px] tabular-nums" style={{ background: C.bg, color: C.text }}>{l.si_so}/{l.suc_chua}</span>
                  </span>
                );
              }} />
            <button type="button" onClick={() => setLopModal({ open: true, lop: null })}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[15px] font-bold text-white transition hover:brightness-105"
              style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)", color: "#fff", boxShadow: "0 6px 14px rgba(22,163,74,0.3)" }}>
              <FaPlus /> Tạo lớp mới
            </button>
          </div>
          <div className={`${CARD} shrink-0 p-4`} style={cardStyle}>
            {lop ? (
              <>
                <div className="mb-3 flex items-center gap-2.5">
                  <FaGraduationCap className="text-[26px]" style={{ color: C.sidebar }} />
                  <span className="flex-1 text-[18px] font-bold" style={{ color: C.title }}>Khóa học: Lái xe hạng {tenLop(lop)}</span>
                  <Dropdown trigger={["click"]} menu={{
                    items: [
                      { key: "sua", icon: <FaPen />, label: "Sửa lớp", onClick: () => setLopModal({ open: true, lop }) },
                      { key: "xoa", icon: <FaTrashCan />, danger: true, label: "Xoá lớp dự kiến", onClick: xoaLop },
                    ],
                  }}>
                    <button type="button" aria-label="Thao tác lớp" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-blue-50" style={{ color: C.sub }}>
                      <FaEllipsisVertical />
                    </button>
                  </Dropdown>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <SoLieu value={lop.si_so} label="Đã chọn" bg="#DCF5E5" color={C.success} />
                  <SoLieu value={lop.suc_chua} label="Sức chứa tối đa" bg={C.soft} color={C.sidebar} />
                  <SoLieu value={conTrong} label="Còn trống" bg="#FFEBD6" color="#E8730C" />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <Progress percent={pct} showInfo={false} strokeColor={C.success} railColor={C.border} className="!m-0 flex-1" size={["100%", 12]} />
                  <span className="text-[16px] font-extrabold" style={{ color: C.success }}>{pct}%</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px]" style={{ color: C.text }}>
                  <span className="flex items-center gap-1.5"><FaRegCalendarDays style={{ color: C.primary }} />Ngày khai giảng: <b style={{ color: C.title }}>{fmtDate(lop.ngay_khai_giang) || "—"}</b></span>
                  <span className="flex items-center gap-1.5"><FaLocationDot style={{ color: C.primary }} />Cơ sở: <b style={{ color: C.title }}>{lop.co_so || "—"}</b></span>
                </div>
              </>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<>Chưa có lớp dự kiến — bấm <b>Tạo lớp mới</b></>} />
            )}
          </div>

          <div className={`${CARD} flex min-h-0 flex-1 flex-col overflow-hidden`} style={cardStyle}>
            <div className="flex shrink-0 items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
              <FaUsers />
              <button type="button" disabled={!lop} onClick={() => setLopHvOpen(true)} className="flex-1 text-left hover:underline disabled:no-underline">
                Danh sách học viên trong lớp ({trongLop.length})
              </button>
              {lop && (
                <Tooltip title={oto ? "Kiểm tra & xác nhận danh sách (phân công GV – xe, cảnh báo, xuất Excel)" : "Mở danh sách chi tiết (ảnh, học phí, đào tạo, xuất Excel)"}>
                  <button type="button" aria-label="Mở rộng" onClick={() => setLopHvOpen(true)} className="text-[16px] text-white hover:opacity-80">
                    <FaUpRightAndDownLeftFromCenter />
                  </button>
                </Tooltip>
              )}
              {lop && trongLop.length > 0 && (
                <Tooltip title="Bỏ tất cả học viên khỏi lớp">
                  <button type="button" aria-label="Bỏ tất cả" className="text-[17px] text-white hover:opacity-80"
                    onClick={() => Modal.confirm({ title: `Bỏ cả ${trongLop.length} học viên khỏi lớp ${tenLop(lop)}?`, okText: "Bỏ tất cả", okButtonProps: { danger: true }, onOk: () => boKhoiLop(trongLop.map((h) => h.id)) })}>
                    <FaTrashCan />
                  </button>
                </Tooltip>
              )}
            </div>
            <div ref={bangLopRef} className="min-h-0 flex-1">
            <Table rowKey="id" size="small" pagination={false} dataSource={trongLop} loading={ctLoading} scroll={{ y: Math.max(80, caoBangLop - 40) }}
              onRow={(r) => ({ onDoubleClick: () => setXemHv(r.id), className: "cursor-pointer" })}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có học viên trong lớp" /> }}
              components={{ header: { cell: (props) => <th {...props} style={{ ...props.style, background: C.bg2, color: C.title, fontWeight: 700, fontSize: 13 }} /> } }}
              className="[&_.ant-table-tbody>tr.ant-table-row>td]:!text-[13px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]"
              columns={[
                { title: "STT", width: 44, align: "center", render: (_, __, i) => i + 1 },
                { title: "Họ và tên", dataIndex: "ho_ten", ellipsis: true },
                ...(oto ? [{
                  title: "Giáo viên – xe", dataIndex: "giao_vien", width: 160, ellipsis: true,
                  render: (v, r) => (v ? (
                    <Tooltip title={[r.xe, r.xe_b1].filter(Boolean).join(" + ")}><span className="font-semibold" style={{ color: C.sidebar }}>{v}</span></Tooltip>
                  ) : <span className="text-orange-500">Chưa ghép GV</span>),
                }] : [
                  { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 92, align: "center", render: (v) => fmtDate(v) },
                  { title: "CCCD", dataIndex: "cccd", width: 112 },
                ]),
                {
                  title: "", width: 36, align: "center",
                  render: (_, r) => (
                    <Tooltip title="Bỏ khỏi lớp">
                      <button type="button" aria-label="Bỏ khỏi lớp" onClick={() => boKhoiLop([r.id])} className="text-[14px] hover:opacity-70" style={{ color: C.danger }}>
                        <FaXmark />
                      </button>
                    </Tooltip>
                  ),
                },
              ]} />
            </div>
          </div>
        </div>
      </div>

      {/* Thông tin nhanh + thao tác */}
      {/* cùng lưới 2 cột với phần trên: nút Xác nhận nằm đúng dưới danh sách lớp */}
      <div className="relative grid shrink-0 items-center gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 items-center gap-2.5 overflow-x-auto">
        <div className={`${CARD} flex h-12 shrink-0 items-center gap-4 whitespace-nowrap rounded-xl px-4 text-[13.5px]`} style={{ ...cardStyle, color: C.text }}>
          <FaCircleInfo className="text-[17px]" style={{ color: C.primary }} />
          <span>Đủ điều kiện: <b className="text-[15px]" style={{ color: C.title }}>{tk.tong ?? 0}</b></span>
          <span>Đang chọn: <b className="text-[15px]" style={{ color: C.primary }}>{dsChon.length}</b>{oto && Object.values(nhomChon).some((n) => n.ids.length) ? ` (${Object.values(nhomChon).filter((n) => n.ids.length).length} GV)` : ""}</span>
          <span>Chưa xếp lớp: <b className="text-[15px]" style={{ color: C.title }}>{tk.chua_xep ?? 0}</b></span>
        </div>
        {!oto && (
          <Nut icon={<FaQrcode />} title="Quét QR" sub="thêm học viên" disabled={!lop} onClick={() => { setMaQuet(null); setQrOpen(true); }}
            style={{ background: C.soft, borderColor: "#b9d5fb", color: C.sidebar }} />
        )}
        <Nut icon={<FaRightLeft />} title="Vào khóa" sub="(Chuyển phụ trách)" disabled={!lop?.si_so} onClick={vaoKhoa}
          style={{ background: `linear-gradient(180deg, #a874ff, ${C.purple})`, borderColor: C.purple, color: "#fff" }} />
        <Nut icon={<FaPrint />} title="In danh sách" disabled={!lop} onClick={() => inHtml(danhSachLopHtml(lop, trongLop))}
          style={{ background: "#fff", borderColor: C.border, color: C.sidebar }} />
        <Nut icon={<FaRotateLeft />} title="Bỏ chọn tất cả" disabled={!dsChon.length} onClick={() => { setChecked([]); setNhomChon({}); }}
          style={{ background: "#fff", borderColor: C.border, color: C.sidebar }} />
      </div>
        <Nut icon={saving ? <Spin size="small" /> : <FaCheck />} title={`Xác nhận đưa vào lớp${dsChon.length ? ` (${dsChon.length})` : ""}`}
          disabled={!lop || !dsChon.length || saving} onClick={xacNhan} className="w-full"
          style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)", borderColor: "#148a3f", color: "#fff" }} />
      </div>

      <LopModal open={lopModal.open} lop={lopModal.lop} coSoGoiY={boLoc.co_so} hangGoiY={boLoc.hang} oto={oto}
        onClose={() => setLopModal({ open: false, lop: null })}
        onSaved={(l) => { setLopModal({ open: false, lop: null }); if (l?.id) setLopId(l.id); lamMoi(); }} />
      <QuanLyDauMoiModal open={dauMoiOpen} lop={lop} onClose={() => setDauMoiOpen(false)} onChanged={lamMoi} />
      {oto
        ? <LopOtoModal open={lopHvOpen} lop={lop} onClose={() => setLopHvOpen(false)} onChanged={lamMoi} />
        : <LopHocVienModal open={lopHvOpen} lop={lop} dsLop={dsLop} onClose={() => setLopHvOpen(false)} onChanged={lamMoi} />}
      {oto && (
        <>
          <GiaoVienXeModal open={setupOpen} onClose={() => { setSetupOpen(false); qc.invalidateQueries({ queryKey: ["oto-gv"] }); }} />
          <DoiXeModal open={doiXeOpen} gv={gvChon} hangLop={lop?.hang} xe={xeHienTai.xe} xeB1={xeHienTai.xe_b1}
            onClose={() => setDoiXeOpen(false)} onOk={apDungXe} />
        </>
      )}
      <QuetQrModal open={qrOpen} lop={lop} maBanDau={maQuet} onClose={() => { setQrOpen(false); setMaQuet(null); }} onAdded={lamMoi} />
      <ChiTietHocVienModal id={xemHv} open={!!xemHv} onClose={() => setXemHv(null)} />
    </div>
  );
}
