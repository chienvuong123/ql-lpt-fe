import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker, Dropdown, Empty, Input, Modal, Pagination, Progress, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaHouse, FaRegCalendarDays, FaUsers, FaCarSide, FaFileLines, FaCircleCheck, FaMagnifyingGlass, FaArrowsRotate, FaWandMagicSparkles,
  FaUser, FaChevronRight, FaChevronLeft, FaPlus, FaGraduationCap, FaPlay, FaUserCheck, FaClock, FaBell, FaTriangleExclamation,
  FaCircleXmark, FaChalkboardUser, FaEye, FaPrint, FaCheck, FaPen, FaTrashCan, FaArrowLeft, FaAnglesLeft, FaAnglesRight, FaXmark,
  FaLock, FaEllipsis, FaRightLeft, FaUserPlus, FaUserMinus, FaUserTie,
} from "react-icons/fa6";
import dayjs from "dayjs";
import {
  getTdLop, getTdGoiY, tdLuuThongTin, tdXoaNhom, tdGanNhom, tdTuDongGhep, tdXacThuc, tdDieuChinhHv, tdDuyetDs, errMsg,
} from "../../apis/apiTiepSinh";
import { DsNhomView, CoCauNhom, LopLtView } from "./KhoaOtoViews";
import XuatKhoaView from "./XuatKhoaView";
import { WEEKDAYS, fmtDate, useNow } from "../tiep-sinh/tiepSinhShared";
import banner from "../../assets/ke-toan-banner.webp";
import NhomModal from "./NhomModal";
import TongQuanLop from "./TongQuanLop";
import GhepNhomView from "./GhepNhomView";
import LyThuyetView from "./LyThuyetView";
import ThayHocVienModal from "./ThayHocVienModal";
import { baoCaoLopHtml, dsBaoCao } from "./baoCaoLop";
import { C, SHADOW, HEAD, tenLop } from "./xepLopShared";

const CARD = "rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };

function SectionHead({ so, icon, children, extra }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-t-2xl px-4 py-2.5 text-white" style={{ background: HEAD }}>
      <span className="flex items-center gap-2.5 text-[17px] font-bold">
        {so ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[13px] font-extrabold" style={{ color: C.sidebar }}>{so}</span> : null}
        {icon} {children}
      </span>
      <span className="ml-auto flex items-center gap-2">{extra}</span>
    </div>
  );
}

// Thanh tiến trình 4 bước: vòng tròn số nối bằng đường kẻ (xong = xanh lá, đang làm = xanh dương, chưa = xám)
const MAU_BUOC = { xong: C.success, dang: C.primary, cho: "#A9B7CC" };
const XAM = "#D5DEEA";
// nửa phải của bước trước / nửa trái của bước sau -> đoạn nối chuyển màu xanh lá -> xanh dương
const noiPhai = (a, b) => (a === "xong" && b !== "cho" ? C.success : XAM);
const noiTrai = (a, b) => (b === "xong" ? C.success : a === "xong" && b === "dang" ? `linear-gradient(90deg, ${C.success}, ${C.primary})` : XAM);

function Buoc({ so, title, sub, trangThai, chon, trai, phai, onClick }) {
  const dang = chon; // ô chữ nổi bật = bước đang xem
  return (
    <button type="button" onClick={onClick} className="group relative flex min-w-0 flex-1 flex-col items-center">
      <span className="relative flex h-10 w-full items-center">
        <span className="h-[5px] flex-1 rounded-r-full" style={{ background: trai || "transparent" }} />
        <span className="h-[5px] flex-1 rounded-l-full" style={{ background: phai || "transparent" }} />
        <span className="absolute left-1/2 top-1/2 z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-white text-[16px] font-extrabold text-white"
          style={{ background: MAU_BUOC[trangThai], boxShadow: `0 3px 10px ${MAU_BUOC[trangThai]}66` }}>
          {trangThai === "xong" ? <FaCheck /> : so}
        </span>
      </span>
      <span className="mx-1.5 mt-1.5 flex min-h-[48px] w-[calc(100%-12px)] flex-col items-center justify-center rounded-xl px-2 py-1 text-center leading-tight transition group-hover:brightness-[0.98]"
        style={{ background: dang ? "#E1ECFC" : "#EEF3FA" }}>
        {dang ? (
          <span className="text-[15px] font-bold" style={{ color: C.title }}>{title}</span>
        ) : (
          <>
            <span className="text-[13px] font-medium" style={{ color: C.title }}>{title}</span>
            <span className="text-[13px]" style={{ color: C.text }}>{sub}</span>
          </>
        )}
      </span>
    </button>
  );
}

function OTongQuan({ icon, label, value, color, bg }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ background: bg }}>
      <span className="text-[30px]" style={{ color }}>{icon}</span>
      <div>
        <div className="text-[14px] font-semibold" style={{ color: C.text }}>{label}</div>
        <div className="text-[26px] font-extrabold leading-tight tabular-nums" style={{ color: C.title }}>{value}</div>
      </div>
    </div>
  );
}

const MUC = {
  ok: { icon: <FaCircleCheck />, color: C.success },
  warn: { icon: <FaTriangleExclamation />, color: "#E8A10C" },
  error: { icon: <FaCircleXmark />, color: C.danger },
};

export default function TienDoLop() {
  const { id } = useParams();
  const lopId = Number(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const now = useNow();
  const refs = { s1: useRef(null), s2: useRef(null), s3: useRef(null), s4: useRef(null), s5: useRef(null) };
  const [loc, setLoc] = useState({ search: "", co_so: undefined, hang: undefined, nhom: undefined });
  const [page, setPage] = useState({ page: 1, limit: 8 });
  const [checked, setChecked] = useState([]);
  const [nhomModal, setNhomModal] = useState({ open: false, nhom: null });
  const [xemNhom, setXemNhom] = useState(null);
  const [xemBaoCao, setXemBaoCao] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ghiChu, setGhiChu] = useState("");
  const [view, setView] = useState(null);
  const [tabDs, setTabDs] = useState("hv"); // bước 1: hv | gv | xe
  const [thayModal, setThayModal] = useState({ open: false, hvCu: null });
  const [chiTietOpen, setChiTietOpen] = useState(false); // "b1" danh sách HV · "b2" ghép GV – xe · "tong_quan" bước 3–4

  const { data: res, isLoading, isFetching, error } = useQuery({ queryKey: ["td-lop", lopId], queryFn: () => getTdLop(lopId), enabled: !!lopId, staleTime: 0 });
  const ct = res?.data;
  const lop = ct?.lop;
  const { data: gyRes } = useQuery({ queryKey: ["td-goi-y", lop?.hang], queryFn: () => getTdGoiY(lop.hang), enabled: !!lop, staleTime: 5 * 60 * 1000 });
  const goiY = gyRes?.data;
  const canB1 = !!ct?.can_xe_b1;
  const { data: gyB1Res } = useQuery({ queryKey: ["td-goi-y", "B1"], queryFn: () => getTdGoiY("B1"), enabled: canB1, staleTime: 5 * 60 * 1000 });
  const goiYB1 = gyB1Res?.data;
  const xeInfo = useMemo(() => new Map([...(goiY?.xe || []), ...(goiYB1?.xe || [])].map((x) => [String(x.bien_so_xe || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), x])), [goiY, goiYB1]);

  useEffect(() => { setGhiChu(lop?.ghi_chu_tien_do || ""); }, [lop?.id, lop?.ghi_chu_tien_do]);
  // Mở lớp đã xác thực -> vào thẳng tổng quan
  useEffect(() => {
    // Ô tô: luôn mở ở bước 1 (DS học viên); duyệt danh sách rồi mới sang bước 2
    if (lop && view === null) setView(lop.xac_thuc_at ? (ct.bat_buoc_xe ? "xuat" : "tong_quan") : ct.bat_buoc_xe ? "b1" : !(ct.nhom || []).length ? "b1" : !lop.gv_ly_thuyet ? "lt" : "b2");
  }, [lop, view, ct]);

  const hv = useMemo(() => ct?.hoc_vien || [], [ct]);
  const nhom = useMemo(() => ct?.nhom || [], [ct]);
  const nhomCua = useMemo(() => new Map(nhom.map((n) => [n.id, n])), [nhom]);
  const daXacThuc = !!lop?.xac_thuc_at;
  const rows = useMemo(() => {
    const q = loc.search.trim().toLowerCase();
    return hv.filter((h) =>
      (!q || [h.ho_ten, h.cccd, h.dien_thoai, h.ma_ho_so].some((v) => String(v || "").toLowerCase().includes(q))) &&
      (!loc.co_so || h.co_so === loc.co_so) &&
      (!loc.hang || h.hang === loc.hang) &&
      (!loc.nhom || (loc.nhom === "chua" ? !h.nhom_id : !!h.nhom_id)));
  }, [hv, loc]);
  const soTrang = Math.max(1, Math.ceil(rows.length / page.limit));
  const trang = Math.min(page.page, soTrang);
  const rowsTrang = rows.slice((trang - 1) * page.limit, trang * page.limit);
  const baoCao = useMemo(() => dsBaoCao(ct), [ct]);

  const lamMoi = () => qc.invalidateQueries({ queryKey: ["td-lop", lopId] });
  const goi = async (fn, ok) => {
    setBusy(true);
    try {
      await fn();
      if (ok) message.success(ok);
      lamMoi();
      return true;
    } catch (e) {
      message.error(errMsg(e, "Thao tác thất bại"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <div className="py-24 text-center"><Spin size="large" /></div>;
  if (error || !lop) return <Empty className="py-24" description={errMsg(error, "Không tìm thấy lớp")} />;

  const tq = ct.tong_quan;
  const conLai = tq.tong_hv - tq.da_ghep;
  const pct = tq.tong_hv ? Math.round((tq.da_ghep / tq.tong_hv) * 100) : 0;
  const nhomDu = nhom.length > 0 && conLai === 0 && nhom.every((n) => n.giao_vien && (n.xe || !ct.bat_buoc_xe) && (n.xe_b1 || !canB1));
  const ltDu = !!lop.gv_ly_thuyet; // lý thuyết: 1 giáo viên phụ trách cả lớp
  const oto = !!ct.bat_buoc_xe;
  const daDuyet = !!lop.duyet_ds_at;
  const gvcnDu = (ct.ly_thuyet?.lop || []).every((l) => !l.hv || l.gvcn);
  const buoc = oto ? [
    daDuyet ? "xong" : "dang",
    !daDuyet ? "cho" : ltDu ? "xong" : "dang",
    !daDuyet ? "cho" : nhomDu && gvcnDu ? "xong" : "dang",
    daXacThuc ? "xong" : daDuyet && ((nhomDu && ltDu) || view === "tong_quan") ? "dang" : "cho",
    daXacThuc ? "xong" : view === "xuat" ? "dang" : "cho",
  ] : [
    hv.length ? "xong" : "dang",
    ltDu ? "xong" : hv.length ? "dang" : "cho",
    nhomDu ? "xong" : hv.length ? "dang" : "cho",
    daXacThuc ? "xong" : (nhomDu && ltDu) || view === "tong_quan" ? "dang" : "cho",
    daXacThuc ? "xong" : "cho",
  ];
  // Đang ở màn làm việc thì bước 4 chưa "đang"; ở màn tổng quan thì bước 1–3 hiện như đã qua
  if (view !== "tong_quan" && view !== "xuat" && buoc[3] === "dang") buoc[3] = "cho";
  const buocXem = view === "xuat" ? 4 : view === "tong_quan" ? (daXacThuc && !oto ? 4 : 3) : view === "b2" || view === "b2_cu" ? 2 : view === "lt" ? 1 : 0;
  // Mỗi bước là 1 màn riêng: 1 = danh sách học viên, 2 = lý thuyết, 3 = thực hành (ghép GV – xe), 4 = tổng quan, 5 = xuất khoá học (ô tô)
  const cuon = (k) => {
    if (oto && !daDuyet && k !== "s1") {
      message.warning("Bấm “Bước tiếp theo” ở Bước 1 để duyệt danh sách học viên trước khi sang bước sau");
      return;
    }
    setView(k === "s1" ? "b1" : k === "s2" ? "lt" : k === "s3" ? "b2" : k === "s5" && oto ? "xuat" : "tong_quan");
    refs.s1.current?.closest(".ant-layout-content, main")?.scrollTo?.({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const soThang = lop.ngay_khai_giang && lop.ngay_ket_thuc ? (dayjs(lop.ngay_ket_thuc).diff(dayjs(lop.ngay_khai_giang), "day") / 30).toFixed(1).replace(".0", "") : null;
  const trangKg = ["B", "B1", "B2", "C", "C1"].includes(String(lop.hang || "").toUpperCase()) ? "/khai-giang-o-to" : "/khai-giang";
  const ttLop = daXacThuc ? { label: "Đã xác thực", bg: "#DCF5E5", color: C.success } : lop.khai_giang_at ? { label: "Đang triển khai", bg: "#DCF5E5", color: C.success } : { label: "Chưa khai giảng", bg: "#FFEBD6", color: "#E8730C" };

  const duyetVaTiep = async () => {
    if (daDuyet) return setView("lt");
    if (await goi(() => tdDuyetDs(lopId), "Đã duyệt danh sách học viên — sang bước 2: Lý thuyết")) setView("lt");
  };
  const boDuyet = () => Modal.confirm({
    title: "Bỏ duyệt danh sách học viên?", content: "Các bước 2–5 sẽ khoá lại cho tới khi duyệt lại.", okText: "Bỏ duyệt",
    onOk: () => goi(() => tdDuyetDs(lopId, true), "Đã bỏ duyệt danh sách").then((ok) => ok && setView("b1")),
  });
  const tuDong = () => goi(() => tdTuDongGhep(lopId), "Đã ghép đề xuất — kiểm tra lại giáo viên / xe từng nhóm");
  const xoaNhom = (n) => Modal.confirm({
    title: `Xoá nhóm ${n.stt}?`, content: `${n.so_hv} học viên trong nhóm sẽ về trạng thái chưa ghép.`, okText: "Xoá", okButtonProps: { danger: true },
    onOk: () => goi(() => tdXoaNhom(lopId, n.id), "Đã xoá nhóm"),
  });
  const ganNhom = async (nhomId) => {
    if (await goi(() => tdGanNhom(lopId, checked, nhomId), nhomId ? `Đã đưa ${checked.length} học viên vào nhóm` : "Đã bỏ khỏi nhóm")) setChecked([]);
  };
  const suaHv = !daXacThuc && !lop.khai_giang_at; // còn thay / thêm / bỏ học viên được
  const boHv = (h) => Modal.confirm({
    title: `Bỏ ${h.ho_ten} khỏi lớp?`, content: "Học viên trả về danh sách chờ xếp lớp (Vào khóa).", okText: "Bỏ khỏi lớp", okButtonProps: { danger: true },
    onOk: () => goi(() => tdDieuChinhHv(lopId, { kieu: "bo", ids: [h.id] }), "Đã bỏ học viên khỏi lớp"),
  });
  const xacThuc = () => {
    if (daXacThuc) {
      return Modal.confirm({ title: "Bỏ xác thực dữ liệu?", content: "Bỏ xác thực để sửa lại nhóm / giáo viên / xe.", okText: "Bỏ xác thực", onOk: () => goi(() => tdXacThuc(lopId, true), "Đã bỏ xác thực") });
    }
    if (!ct.du_dieu_kien_xac_thuc) {
      return Modal.warning({
        title: "Chưa xác thực được",
        content: <ul className="mt-2 list-disc pl-5">{ct.canh_bao.filter((c) => c.muc !== "ok").map((c, i) => <li key={i}>{c.text}</li>)}</ul>,
      });
    }
    Modal.confirm({ title: `Xác thực dữ liệu lớp ${tenLop(lop)}?`, content: "Sau khi xác thực, dữ liệu lớp được khoá để in báo cáo gửi Cục.", okText: "Xác thực", onOk: () => goi(() => tdXacThuc(lopId), "Đã xác thực dữ liệu") });
  };
  const luuThongTin = (sua) => goi(() => tdLuuThongTin(lopId, { ngay_ket_thuc: lop.ngay_ket_thuc, ghi_chu_tien_do: ghiChu, ...sua }));

  const columns = [
    { title: "STT", width: 52, align: "center", render: (_, __, i) => (trang - 1) * page.limit + i + 1 },
    { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
    { title: "Họ và tên", dataIndex: "ho_ten", width: 160, ellipsis: true },
    { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, align: "center", render: (v) => fmtDate(v) },
    { title: "CCCD/CMND", dataIndex: "cccd", width: 125 },
    { title: "SĐT", dataIndex: "dien_thoai", width: 110 },
    { title: "Địa chỉ", dataIndex: "dia_chi", width: 150, ellipsis: true },
    { title: "Nhóm", width: 72, align: "center", render: (_, h) => (h.nhom_id ? <b style={{ color: C.sidebar }}>{nhomCua.get(h.nhom_id)?.stt}</b> : <span style={{ color: C.sub }}>—</span>) },
    { title: "Trạng thái", width: 120, align: "center", render: () => <span className="rounded-md px-2 py-0.5 text-[12px] font-bold" style={{ background: "#DCF5E5", color: C.success }}>Đủ điều kiện</span> },
    ...(suaHv ? [{
      title: "", width: 78, align: "center", fixed: "right",
      render: (_, h) => (
        <span className="flex items-center justify-center gap-1">
          <Tooltip title="Thay bằng học viên khác">
            <button type="button" aria-label="Thay học viên" onClick={(e) => { e.stopPropagation(); setThayModal({ open: true, hvCu: h }); }}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-blue-50" style={{ color: C.primary }}><FaRightLeft /></button>
          </Tooltip>
          <Tooltip title="Bỏ khỏi lớp">
            <button type="button" aria-label="Bỏ khỏi lớp" onClick={(e) => { e.stopPropagation(); boHv(h); }}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-red-50" style={{ color: C.danger }}><FaUserMinus /></button>
          </Tooltip>
        </span>
      ),
    }] : []),
  ];
  // Bảng giáo viên / xe của lớp (ghép tạm từ Vào khóa) — đổi trực tiếp
  const banGv = new Set(ct.ban?.giao_vien || []);
  const banXe = new Set(ct.ban?.xe || []);
  const bsKey = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const mocXe = lop.ngay_ket_thuc || lop.ngay_khai_giang || dayjs().format("YYYY-MM-DD");
  const dsXe = nhom.flatMap((n) => [
    n.xe && { key: `${n.id}-c`, bs: n.xe, loai: canB1 ? "Xe tập lái" : "Xe tập lái", n },
    n.xe_b1 && { key: `${n.id}-b`, bs: n.xe_b1, loai: "Xe BSTĐ (B1)", n },
  ]).filter(Boolean);
  const demXe = dsXe.reduce((m, x) => m.set(bsKey(x.bs), (m.get(bsKey(x.bs)) || 0) + 1), new Map());
  const demGv = nhom.reduce((m, n) => (n.giao_vien ? m.set(n.giao_vien.trim().toLowerCase(), (m.get(n.giao_vien.trim().toLowerCase()) || 0) + 1) : m), new Map());
  const tt = (loi) => (
    <span className="whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-bold" style={loi ? { background: "#FDE4E4", color: C.danger } : { background: "#DCF5E5", color: C.success }}>{loi || "Hợp lệ"}</span>
  );
  const nutDoi = (n) => !daXacThuc && (
    <button type="button" onClick={() => setNhomModal({ open: true, nhom: n })} className="flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-semibold"
      style={{ borderColor: C.border, color: C.sidebar }}><FaRightLeft /> Đổi</button>
  );
  const cotGv = [
    { title: "Nhóm", width: 70, align: "center", render: (_, n) => <b style={{ color: C.sidebar }}>{n.stt}</b> },
    { title: "Giáo viên", dataIndex: "giao_vien", width: 200, render: (v) => (v ? <b style={{ color: C.title }}><FaUserTie className="mr-1.5 inline" style={{ color: C.primary }} />{v}</b> : <span style={{ color: C.danger }}>Chưa có giáo viên</span>) },
    { title: "Xe phụ trách", width: 200, render: (_, n) => [n.xe, n.xe_b1].filter(Boolean).join(" · ") || "—" },
    { title: "Số HV", dataIndex: "so_hv", width: 80, align: "center", render: (v) => <b style={{ color: v > ct.hv_moi_nhom ? C.danger : v < ct.hv_moi_nhom ? "#D98A00" : C.success }}>{v}/{ct.hv_moi_nhom}</b> },
    { title: "Kiểm tra", width: 200, render: (_, n) => {
      const k = n.giao_vien?.trim().toLowerCase();
      return tt(!n.giao_vien ? "Thiếu giáo viên" : banGv.has(k) ? "Trùng lịch lớp khác" : demGv.get(k) > 1 ? "Trùng trong lớp" : null);
    } },
    { title: "", width: 80, align: "center", render: (_, n) => nutDoi(n) },
  ];
  const cotXe = [
    { title: "Biển số", dataIndex: "bs", width: 120, render: (v) => <b style={{ color: C.title }}><FaCarSide className="mr-1.5 inline" style={{ color: C.purple }} />{v}</b> },
    { title: "Loại", dataIndex: "loai", width: 120 },
    { title: "Hạng / nhãn hiệu", width: 150, render: (_, x) => { const i = xeInfo.get(bsKey(x.bs)); return i ? [i.hang, i.nhan_hieu].filter(Boolean).join(" · ") : "—"; } },
    { title: "Hạn GPXTL", width: 110, align: "center", render: (_, x) => fmtDate(xeInfo.get(bsKey(x.bs))?.het_han_gpxtl) || "—" },
    { title: "Nhóm / giáo viên", width: 200, render: (_, x) => <span>Nhóm <b>{x.n.stt}</b> · {x.n.giao_vien || "—"}</span> },
    { title: "Kiểm tra", width: 190, render: (_, x) => {
      const k = bsKey(x.bs);
      const i = xeInfo.get(k);
      return tt(banXe.has(k) ? "Trùng lịch lớp khác" : demXe.get(k) > 1 ? "Trùng trong lớp" : i?.het_han_gpxtl && i.het_han_gpxtl < mocXe ? "GPXTL hết hạn" : null);
    } },
    { title: "", width: 80, align: "center", render: (_, x) => nutDoi(x.n) },
  ];
  const navBtn = "flex h-8 w-8 items-center justify-center rounded-md border bg-white text-[12px] disabled:opacity-40";

  const bangHv = (
      <div className="p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Input allowClear placeholder="Tìm kiếm theo tên, CCCD, SĐT..." prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!h-10 min-w-[220px] flex-1"
            value={loc.search} onChange={(e) => { setLoc((l) => ({ ...l, search: e.target.value })); setPage((p) => ({ ...p, page: 1 })); }} />
          <Select allowClear placeholder="Tất cả cơ sở" value={loc.co_so} onChange={(v) => setLoc((l) => ({ ...l, co_so: v }))} className="!h-10 w-[140px]"
            options={[...new Set(hv.map((h) => h.co_so).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
          <Select allowClear placeholder="Tất cả hạng" value={loc.hang} onChange={(v) => setLoc((l) => ({ ...l, hang: v }))} className="!h-10 w-[120px]"
            options={[...new Set(hv.map((h) => h.hang).filter(Boolean))].map((v) => ({ value: v, label: `Hạng ${v}` }))} />
          <Select allowClear placeholder="Tất cả trạng thái" value={loc.nhom} onChange={(v) => setLoc((l) => ({ ...l, nhom: v }))} className="!h-10 w-[150px]"
            options={[{ value: "da", label: "Đã ghép nhóm" }, { value: "chua", label: "Chưa ghép nhóm" }]} />
          <Tooltip title="Làm mới">
            <button type="button" onClick={lamMoi} aria-label="Làm mới" className="flex h-10 w-11 items-center justify-center rounded-lg border bg-white text-[16px]" style={{ borderColor: C.border, color: C.primary }}>
              <FaArrowsRotate className={isFetching ? "animate-spin" : ""} />
            </button>
          </Tooltip>
        </div>
        {checked.length > 0 && !daXacThuc && (
          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-[14px]" style={{ background: C.soft, color: C.title }}>
            Đã chọn <b>{checked.length}</b> học viên:
            <Select size="small" placeholder="Đưa vào nhóm..." className="w-[220px]" disabled={busy} onChange={(v) => ganNhom(v)} value={null}
              options={nhom.map((n) => ({ value: n.id, label: `Nhóm ${n.stt} — ${n.giao_vien || "chưa có GV"} (${n.so_hv} HV)` }))} />
            <button type="button" onClick={() => ganNhom(null)} disabled={busy} className="rounded-md border bg-white px-2.5 py-0.5 font-semibold" style={{ borderColor: C.border, color: C.danger }}>Bỏ khỏi nhóm</button>
            <button type="button" onClick={() => setChecked([])} className="ml-auto" style={{ color: C.sub }}><FaXmark /></button>
          </div>
        )}
        <Table rowKey="id" size="small" columns={columns} dataSource={rowsTrang} pagination={false} scroll={{ x: 1000 }}
          rowSelection={daXacThuc ? undefined : {
            selectedRowKeys: checked, columnWidth: 44,
            onChange: (keys) => { const t = rowsTrang.map((r) => r.id); setChecked((cu) => [...cu.filter((x) => !t.includes(x)), ...keys]); },
          }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Lớp chưa có học viên — xếp học viên ở màn Xếp lớp" /> }}
          components={{ header: { cell: (p) => <th {...p} style={{ ...p.style, background: C.bg2, color: C.title, fontWeight: 700, fontSize: 13 }} /> } }}
          className="[&_.ant-table-tbody>tr.ant-table-row>td]:!py-[6px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[14px]" style={{ color: C.text }}>Hiển thị {rows.length ? (trang - 1) * page.limit + 1 : 0} - {Math.min(trang * page.limit, rows.length)} trong tổng số {rows.length} học viên</span>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className={navBtn} style={{ borderColor: C.border, color: C.title }} disabled={trang <= 1} onClick={() => setPage((p) => ({ ...p, page: 1 }))}><FaAnglesLeft /></button>
            <Pagination size="small" current={trang} pageSize={page.limit} total={rows.length} showSizeChanger={false} onChange={(p) => setPage((s) => ({ ...s, page: p }))}
              className="[&_.ant-pagination-item-active]:!border-[#0878F9] [&_.ant-pagination-item-active]:!bg-[#0878F9] [&_.ant-pagination-item-active_a]:!text-white" />
            <button type="button" className={navBtn} style={{ borderColor: C.border, color: C.title }} disabled={trang >= soTrang} onClick={() => setPage((p) => ({ ...p, page: soTrang }))}><FaAnglesRight /></button>
            <Select size="small" value={page.limit} onChange={(l) => setPage({ page: 1, limit: l })} className="w-[96px]" options={[8, 20, 50, 100].map((n) => ({ value: n, label: `${n}/trang` }))} />
          </div>
        </div>
      </div>
  );

  return (
    <div className="relative -m-4 flex min-h-[calc(100vh-64px)] flex-col gap-3.5 overflow-x-hidden px-4 pb-24 pt-3 sm:px-5"
      style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      <img src={banner} alt="" aria-hidden
        className="pointer-events-none absolute -top-[4px] left-1/2 hidden h-[128px] w-auto max-w-none -translate-x-1/2 select-none lg:block"
        style={{ WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", WebkitMaskComposite: "source-in", maskImage: "linear-gradient(90deg, transparent 0%, #000 28%, #000 72%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 52%, transparent 88%)", maskComposite: "intersect", opacity: 0.8 }} />

      {/* Tiêu đề */}
      <div className="relative flex min-h-[64px] flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Tooltip title="Quay lại Khai giảng">
            <button type="button" onClick={() => navigate(trangKg)} aria-label="Quay lại"
              className="flex h-[58px] w-[58px] items-center justify-center rounded-full bg-white text-[24px]" style={{ boxShadow: SHADOW, color: C.primary }}>
              <FaHouse />
            </button>
          </Tooltip>
          <div>
            <div className="text-[26px] font-extrabold leading-tight" style={{ color: C.title }}>Quản lý tiến độ đào tạo</div>
            <div className="text-[15px]" style={{ color: C.text }}>Theo dõi, phân công giáo viên – xe và quản lý lớp học</div>
          </div>
        </div>
        <button type="button" onClick={() => navigate(trangKg)} className="flex h-10 items-center gap-2 rounded-xl border bg-white px-4 text-[14px] font-semibold"
          style={{ borderColor: C.border, color: C.sidebar }}>
          <FaArrowLeft /> Khai giảng
        </button>
        <div className="flex items-center gap-3">
          <span className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[20px]" style={{ boxShadow: SHADOW, color: C.primary }}><FaRegCalendarDays /></span>
          <div className="leading-tight" style={{ color: C.title }}>
            <div className="text-[14px]">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
            <div className="text-[22px] font-extrabold tabular-nums">{now.format("HH:mm:ss")}</div>
          </div>
        </div>
      </div>

      {/* Các bước */}
      <div className="relative flex items-start">
        {[
          { k: "s1", title: "Danh sách học viên", sub: "đã được lựa chọn" },
          { k: "s2", title: "Lý thuyết", sub: "(1 GV phụ trách cả lớp)" },
          { k: "s3", title: "Thực hành: ghép GV - Xe", sub: `(${ct.hv_moi_nhom} học viên/1 GV-Xe)` },
          { k: "s4", title: "Tổng quan khóa học", sub: "và biên bản báo cáo" },
          oto ? { k: "s5", title: "Xuất khoá học", sub: "(DS + ảnh, báo cáo)" } : { k: "s5", title: "Xác thực và gửi Cục", sub: "(in báo cáo)" },
        ].map((b, i) => (
          <Buoc key={b.k} so={i + 1} title={b.title} sub={b.sub} trangThai={buoc[i]} chon={i === buocXem} onClick={() => cuon(b.k)}
            trai={i > 0 ? noiTrai(buoc[i - 1], buoc[i]) : null} phai={i < 4 ? noiPhai(buoc[i], buoc[i + 1]) : null} />
        ))}
      </div>

      {view === "b1" ? (
      <div className="relative grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* 1. Danh sách học viên / giáo viên / xe đã ghép tạm từ Vào khóa */}
          <div ref={refs.s1} className={CARD} style={cardStyle}>
            <SectionHead so={1} icon={<FaUsers />} extra={
              <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[13px] font-bold" style={{ color: C.success }}>
                <FaCircleCheck /> Đã ghép: {tq.da_ghep} / {tq.tong_hv} HV
              </span>}>
              Danh sách học viên, giáo viên &amp; xe đã được lựa chọn
            </SectionHead>
            <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
              {[
                ["hv", <FaUsers key="i" />, `Học viên (${hv.length})`],
                ["gv", <FaUserTie key="i" />, `Giáo viên (${tq.giao_vien})`],
                ["xe", <FaCarSide key="i" />, `Xe (${dsXe.length})`],
              ].map(([k, ic, t]) => (
                <button key={k} type="button" onClick={() => setTabDs(k)} className="flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-bold transition"
                  style={tabDs === k ? { background: C.primary, color: "#fff" } : { background: C.bg, color: C.title }}>
                  {ic} {t}
                </button>
              ))}
              {suaHv && tabDs === "hv" && (
                <button type="button" onClick={() => setThayModal({ open: true, hvCu: null })} className="ml-auto flex h-9 items-center gap-2 rounded-lg border px-3 text-[14px] font-bold"
                  style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
                  <FaUserPlus /> Thêm học viên
                </button>
              )}
              {!daXacThuc && tabDs !== "hv" && (
                <button type="button" onClick={() => setNhomModal({ open: true, nhom: null })} className="ml-auto flex h-9 items-center gap-2 rounded-lg border px-3 text-[14px] font-bold"
                  style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
                  <FaPlus /> Thêm nhóm GV – xe
                </button>
              )}
            </div>
            {tabDs === "hv" ? (oto ? (
              <DsNhomView ct={ct} busy={busy} isFetching={isFetching} goi={goi} suaHv={suaHv} onLamMoi={lamMoi}
                onSuaNhom={(n) => setNhomModal({ open: true, nhom: n })} onThemNhom={(n) => setNhomModal({ open: true, nhom: n })}
                onXoaNhom={xoaNhom} onXemNhom={setXemNhom} onTuDong={tuDong}
                onThayHv={(h) => setThayModal({ open: true, hvCu: h })} onBoHv={boHv} />
            ) : bangHv) : (
              <div className="p-3">
                <Table rowKey={tabDs === "gv" ? "id" : "key"} size="small" pagination={false} scroll={{ x: 900 }}
                  columns={tabDs === "gv" ? cotGv : cotXe} dataSource={tabDs === "gv" ? nhom : dsXe}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tabDs === "gv" ? "Chưa có nhóm giáo viên – xe" : ct.bat_buoc_xe ? "Chưa có xe nào được ghép" : "Lớp mô tô — không cần xe tập lái"} /> }}
                  components={{ header: { cell: (p) => <th {...p} style={{ ...p.style, background: C.bg2, color: C.title, fontWeight: 700, fontSize: 13 }} /> } }}
                  className="[&_.ant-table-tbody>tr.ant-table-row>td]:!py-[6px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px]" />
              </div>
            )}
          </div>

          {/* Sang bước 2 — ô tô: duyệt danh sách rồi mới sang */}
          {oto ? (
            <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-2xl border bg-white/95 px-4 py-2.5 backdrop-blur" style={cardStyle}>
              <button type="button" onClick={() => navigate(trangKg)} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-5 font-bold" style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
                <FaArrowLeft /> Quay lại
              </button>
              <span className="text-[14px]" style={{ color: C.text }}>
                {daDuyet ? <>Đã duyệt danh sách lúc <b>{dayjs(lop.duyet_ds_at).format("HH:mm DD/MM/YYYY")}</b>{lop.duyet_ds_nguoi ? ` — ${lop.duyet_ds_nguoi}` : ""}</> : `Đã ghép ${tq.da_ghep}/${tq.tong_hv} học viên — kiểm tra rồi bấm “Bước tiếp theo” để duyệt`}
              </span>
              {daDuyet && !daXacThuc && <button type="button" onClick={boDuyet} className="text-[13px] font-semibold underline" style={{ color: C.danger }}>Bỏ duyệt</button>}
              <span className="flex-1" />
              <button type="button" onClick={duyetVaTiep} disabled={busy}
                className="flex h-12 items-center gap-2 rounded-xl px-7 text-[17px] font-bold text-white transition hover:brightness-105 disabled:opacity-50"
                style={{ background: "linear-gradient(180deg,#ff8a2a,#ec6a00)", boxShadow: "0 6px 16px #ec6a0055" }}>
                {daDuyet ? "Bước tiếp theo" : "Duyệt & bước tiếp theo"} <FaChevronRight />
              </button>
            </div>
          ) : (
          <button type="button" onClick={() => cuon("s2")}
            className="flex items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-white transition hover:brightness-105"
            style={{ background: `linear-gradient(110deg, ${C.sidebar}, ${C.primary})`, boxShadow: SHADOW }}>
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[15px] font-extrabold" style={{ color: C.sidebar }}>2</span>
              <span className="leading-tight">
                <span className="block text-[17px] font-bold">Tiếp tục: Lý thuyết</span>
                <span className="block text-[13px] opacity-90">Chọn 1 giáo viên lý thuyết phụ trách cả lớp ({tq.tong_hv} học viên) + phòng học</span>
              </span>
            </span>
            <FaChevronRight className="text-[20px]" />
          </button>
          )}
        </div>

        {/* Cột phải */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className={CARD} style={cardStyle}>
            <SectionHead icon={<FaGraduationCap />}>Thông tin khoá học</SectionHead>
            <div className="flex flex-col gap-2.5 p-4 text-[15px]" style={{ color: C.text }}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-[22px] font-extrabold" style={{ color: C.title }} title={tenLop(lop)}>{tenLop(lop)}</span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-bold" style={{ background: ttLop.bg, color: ttLop.color }}>
                  {daXacThuc ? <FaLock /> : <FaPlay />} {ttLop.label}
                </span>
              </div>
              <div className="flex items-center gap-2"><FaRegCalendarDays style={{ color: C.primary }} />Ngày khai giảng: <b style={{ color: C.title }}>{fmtDate(lop.ngay_khai_giang) || "—"}</b></div>
              <div className="flex flex-wrap items-center gap-2">
                <FaRegCalendarDays style={{ color: C.primary }} />Dự kiến kết thúc:
                <DatePicker size="small" format="DD/MM/YYYY" value={lop.ngay_ket_thuc ? dayjs(lop.ngay_ket_thuc) : null} placeholder="Chọn ngày" disabled={daXacThuc}
                  onChange={(v) => luuThongTin({ ngay_ket_thuc: v ? v.format("YYYY-MM-DD") : null })} className="w-[130px] [&_input]:!font-bold" />
                {soThang && <span>({soThang} tháng)</span>}
              </div>
              <div className="flex items-center gap-2"><FaUsers style={{ color: C.primary }} />Sĩ số lớp: <b style={{ color: C.title }}>{tq.tong_hv} học viên</b></div>
              <div className="flex items-center gap-2"><FaUserCheck style={{ color: C.success }} />Đã ghép: <b style={{ color: C.title }}>{tq.da_ghep} học viên</b></div>
              <div className="flex items-center gap-2"><FaClock style={{ color: C.primary }} />Còn lại: <b style={{ color: C.title }}>{conLai} học viên</b></div>
              <div className="flex items-center gap-3">
                <Progress percent={pct} showInfo={false} strokeColor={C.success} railColor={C.border} size={["100%", 12]} className="!m-0 flex-1" />
                <span className="text-[18px] font-extrabold" style={{ color: C.success }}>{pct}%</span>
              </div>
            </div>
          </div>

          {oto && <CoCauNhom ct={ct} />}

          <div className={CARD} style={cardStyle}>
            <SectionHead icon={<FaBell />}>Cảnh báo &amp; Ghi chú</SectionHead>
            <div className="flex flex-col gap-2 p-4">
              {ct.canh_bao.map((c, i) => (
                <div key={i} className="flex items-start gap-2.5 text-[14px]" style={{ color: C.title }}>
                  <span className="mt-0.5 text-[16px]" style={{ color: MUC[c.muc].color }}>{MUC[c.muc].icon}</span>{c.text}
                </div>
              ))}
              <Input.TextArea rows={3} placeholder="Ghi chú (nếu có)..." value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} maxLength={1000}
                onBlur={() => ghiChu !== (lop.ghi_chu_tien_do || "") && luuThongTin({ ghi_chu_tien_do: ghiChu })} className="mt-1" />
            </div>
          </div>

        </div>
      </div>
      ) : view === "lt" && oto ? (
        <LopLtView ct={ct} goiY={goiY} busy={busy} goi={goi} onLamMoi={lamMoi} onQuayLai={() => cuon("s1")} onTiep={() => cuon("s3")} />
      ) : view === "b2" && oto ? (
        <LopLtView thucHanh ct={ct} goiY={goiY} busy={busy} goi={goi} onLamMoi={lamMoi} onQuayLai={() => cuon("s2")} onTiep={() => cuon("s4")}
          onGhepChiTiet={() => setView("b2_cu")} />
      ) : view === "xuat" ? (
        <XuatKhoaView ct={ct} busy={busy} onXacThuc={xacThuc} onQuayLai={() => cuon("s4")} buocXong={buoc.map((b) => b === "xong")} />
      ) : view === "lt" ? (
        <LyThuyetView ct={ct} goiY={goiY} onLamMoi={lamMoi} onQuayLai={() => cuon("s1")} onTiep={() => cuon("s3")} onXemChiTiet={() => setChiTietOpen(true)} />
      ) : view === "b2" || view === "b2_cu" ? (
        <GhepNhomView ct={ct} goiY={goiY} goiYB1={goiYB1} busy={busy} isFetching={isFetching} onTuDong={tuDong} onLamMoi={lamMoi}
          onSuaNhom={(n) => setNhomModal({ open: true, nhom: n })} onThemNhom={(preset) => setNhomModal({ open: true, nhom: preset })}
          onXoaNhom={xoaNhom} onXemNhom={setXemNhom} onQuayLai={() => cuon("s2")} onTiep={() => (view === "b2_cu" ? setView("b2") : cuon("s4"))} onXemChiTiet={() => setChiTietOpen(true)} />
      ) : (
        <TongQuanLop ct={ct} ghiChu={ghiChu} setGhiChu={setGhiChu} busy={busy} onXacThuc={xacThuc} onQuayLai={() => cuon("s3")} onTiep={oto ? () => cuon("s5") : undefined}
          onLuuGhiChu={() => ghiChu !== (lop.ghi_chu_tien_do || "") && luuThongTin({ ghi_chu_tien_do: ghiChu })} />
      )}

      <NhomModal open={nhomModal.open} lopId={lopId} hang={lop.hang} nhom={nhomModal.nhom} goiY={goiY} goiYB1={goiYB1} canB1={canB1} batBuocXe={ct.bat_buoc_xe}
        onClose={() => setNhomModal({ open: false, nhom: null })} onSaved={() => { setNhomModal({ open: false, nhom: null }); lamMoi(); }} />

      <Modal open={!!xemNhom} onCancel={() => setXemNhom(null)} footer={null} width={640} destroyOnHidden
        title={xemNhom ? `Nhóm ${xemNhom.stt} — ${xemNhom.giao_vien || "chưa có giáo viên"}${xemNhom.xe ? ` · ${xemNhom.xe}` : ""}` : ""}>
        {xemNhom && !daXacThuc && hv.filter((h) => h.nhom_id === xemNhom.id).length < ct.hv_moi_nhom && (
          <div className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px]" style={{ background: C.bg2, color: C.title }}>
            <FaUserPlus style={{ color: C.primary }} /> Thêm học viên chưa ghép:
            <Select size="small" showSearch placeholder={hv.some((h) => !h.nhom_id) ? "Chọn học viên..." : "Không còn học viên chưa ghép"} className="min-w-[260px] flex-1" value={null}
              disabled={busy || !hv.some((h) => !h.nhom_id)} optionFilterProp="label"
              options={hv.filter((h) => !h.nhom_id).map((h) => ({ value: h.id, label: `${h.ho_ten} — ${h.ma_ho_so}` }))}
              onChange={(v) => goi(() => tdGanNhom(lopId, [v], xemNhom.id), "Đã thêm vào nhóm")} />
          </div>
        )}
        {xemNhom && (
          <Table rowKey="id" size="small" pagination={false} dataSource={hv.filter((h) => h.nhom_id === xemNhom.id)}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nhóm chưa có học viên" /> }}
            columns={[
              { title: "STT", width: 50, align: "center", render: (_, __, i) => i + 1 },
              { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
              { title: "Họ và tên", dataIndex: "ho_ten" },
              { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, render: (v) => fmtDate(v) },
              ...(daXacThuc ? [] : [{
                title: "", width: 70, align: "center",
                render: (_, h) => (
                  <span className="flex items-center justify-center gap-2">
                  {suaHv && (
                    <Tooltip title="Thay bằng học viên khác (khỏi lớp)">
                      <button type="button" aria-label="Thay học viên" style={{ color: C.primary }} onClick={() => setThayModal({ open: true, hvCu: h })}><FaRightLeft /></button>
                    </Tooltip>
                  )}
                  <Tooltip title="Bỏ khỏi nhóm">
                    <button type="button" aria-label="Bỏ khỏi nhóm" style={{ color: C.danger }} onClick={() => goi(() => tdGanNhom(lopId, [h.id], null), "Đã bỏ khỏi nhóm")}><FaXmark /></button>
                  </Tooltip>
                  </span>
                ),
              }]),
            ]} />
        )}
      </Modal>

      <Modal open={chiTietOpen} onCancel={() => setChiTietOpen(false)} footer={null} width="min(1200px, 96vw)" destroyOnHidden
        title={`Danh sách chi tiết — lớp ${tenLop(lop)} (tick học viên rồi chọn "Đưa vào nhóm")`}>
        {bangHv}
      </Modal>

      <ThayHocVienModal open={thayModal.open} lopId={lopId} hang={lop.hang} hvCu={thayModal.hvCu} conCho={lop.suc_chua ? Math.max(0, lop.suc_chua - hv.length) : null}
        onClose={() => setThayModal({ open: false, hvCu: null })}
        onSaved={() => { setThayModal({ open: false, hvCu: null }); setXemNhom(null); lamMoi(); }} />

      <Modal open={xemBaoCao} onCancel={() => setXemBaoCao(false)} width="min(1000px, 96vw)" destroyOnHidden title={`Xem trước báo cáo lớp ${tenLop(lop)}`}
        footer={[
          <span key="t" className="mr-auto text-[13px]" style={{ color: C.text }}>
            {baoCao.map((b) => <span key={b.key} className="mr-3 inline-flex items-center gap-1">{b.san_sang ? <FaCircleCheck style={{ color: C.success }} /> : <FaTriangleExclamation style={{ color: "#E8A10C" }} />}{b.ten}</span>)}
          </span>,
        ]}>
        <iframe title="Xem trước báo cáo" className="h-[70vh] w-full rounded border" srcDoc={baoCaoLopHtml(ct)} />
      </Modal>
    </div>
  );
}
