import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Checkbox, DatePicker, Segmented, Dropdown, Empty, Input, Modal, Popover, Select, Spin, Table, Tooltip, message, notification } from "antd";
import {
  EyeOutlined, MoreOutlined, ClockCircleOutlined, SearchOutlined,
  DownloadOutlined, SyncOutlined, DeleteOutlined, EditOutlined, BellOutlined,
  FullscreenOutlined, FullscreenExitOutlined, ArrowRightOutlined, RightOutlined, UserOutlined, FileSearchOutlined,
  SettingOutlined, EyeInvisibleOutlined,
} from "@ant-design/icons";
import {
  FaUsers, FaRegClock, FaExclamationCircle, FaExclamationTriangle, FaPrint, FaRegCalendarAlt, FaTrashAlt,
  FaIdCard, FaChartBar, FaChartPie, FaBell, FaShieldAlt, FaBolt, FaFolderPlus,
  FaMotorcycle, FaCar, FaFileUpload, FaCalendarAlt, FaFileExcel,
} from "react-icons/fa";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { chonCotSheets } from "../../components/chonCotExcel";
import dayjs from "dayjs";
import ChonDauMoi from "./ChonDauMoi";
import {
  getThongKeTiepSinh, getDaXoaTiepSinh, getDanhSachHoSo, getChiTietHoSo, getCauHinhTiepSinh, ghiNhanInHoSo, traBoSungHoSo, moLaiHoSo, xoaHoSo, anHangDoiHoSo, errMsg,
} from "../../apis/apiTiepSinh";
import {
  NGUON_META, TrungCccdIcon, StatusTag, TRANG_THAI_HIEN_THI, LOC_TRANG_THAI, trangThaiHienThi, chiTietTrangThai, WEEKDAYS, HoSoDetailModal, TraBoSungModal,
  COT_GPLX_KSK, fmtDate, fmtDateTime, fmtWait, useNow, tinhPhaiThu, fmtTien, taiAnhHoSo, themCotTiepSinh, xuatExcelHoSo,
} from "./tiepSinhShared";
import { printForms } from "./mauDon";
import { chonNgayLamDon } from "./NgayLamDon";
import { TiepNhanView } from "./TiepNhanHoSo";
import OcrCccdModal from "./OcrCccdModal";
import NopKeToanModal from "./NopKeToanModal";
import CampusBackdrop from "./CampusBackdrop";
import {
  MAU, NHOM_HANG, LUONG, so, phanTram, GreenCheckIcon, OverviewStatusPill,
  Card, KpiCard, LuongPanel, computeLastBadgeOffsets, LastBadge, renderDonutLabel,
} from "./tongQuanParts";
import "./tongQuanTiepSinh.css";

const NAVY = MAU.chu;
const SHORT_DAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
// Lưới 4 cột dùng chung cho cả Hàng 4 và Hàng 5 để các mép dọc thẳng hàng tuyệt đối
const GRID_4COL = "xl:grid-cols-[minmax(0,1.68fr)_minmax(0,1.06fr)_minmax(0,0.93fr)_minmax(0,0.98fr)]";
// Mặc định hiển thị đúng các cột như thiết kế: STT, Mã hồ sơ, Họ tên, CCCD, Hạng, Thời gian tiếp nhận, Trạng thái
const COT_AN_KEY = "tiep-sinh-cot-an-v4";
const COT_AN_MAC_DINH = ["duyet_at", "ngay_sinh", "dien_thoai", "dia_chi", "loai_hinh", "dau_moi", "phai_thu", "nguoi_duyet"];
const KY_KEY = "tiep-sinh-ky-so-lieu";
const KY_OPTIONS = [
  { value: 1, label: "1 ngày" },
  { value: 7, label: "7 ngày" },
  { value: 14, label: "14 ngày" },
  { value: 30, label: "30 ngày" },
];

/** Danh sách hồ sơ đã xoá trong kỳ */
function DaXoaModal({ open, ky, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ["tiep-sinh-da-xoa", ky],
    queryFn: () => getDaXoaTiepSinh({ ky }),
    enabled: open,
    staleTime: 0,
  });
  return (
    <Modal open={open} onCancel={onClose} footer={null} width={1000} destroyOnHidden
      title={`Hồ sơ đã xoá — ${ky === 1 ? "hôm nay" : `${ky} ngày gần nhất`}`}>
      <Table rowKey="id" size="small" loading={isLoading} dataSource={data?.data || []} pagination={{ pageSize: 10, size: "small" }}
        scroll={{ x: 900 }}
        columns={[
          { title: "Thời gian xoá", dataIndex: "xoa_at", width: 130, render: (v) => fmtDateTime(v) },
          { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
          { title: "Họ và tên", dataIndex: "ho_ten", width: 160 },
          { title: "CCCD", dataIndex: "cccd", width: 115 },
          { title: "Điện thoại", dataIndex: "dien_thoai", width: 105 },
          { title: "Loại hình", dataIndex: "loai_hinh", width: 150, ellipsis: true },
          { title: "Trạng thái khi xoá", dataIndex: "trang_thai", width: 120, render: (v) => <StatusTag value={v} tooltip={false} /> },
          { title: "Thời gian khai", dataIndex: "thoi_gian_khai", width: 130, render: (v) => fmtDateTime(v) },
          { title: "Người xoá", dataIndex: "nguoi_xoa", width: 120, render: (v) => v || "-" },
        ]} />
    </Modal>
  );
}

// Nhãn trạng thái: dùng chung pill sắc nét theo ảnh mẫu
const Pill = ({ row }) => <OverviewStatusPill row={row} />;

// Đo chiều cao 1 phần tử (để bảng cuộn bên trong, cả trang vừa 1 màn hình)
function useHeight() {
  const [el, setEl] = useState(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setH(Math.floor(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, h];
}


// ─── Chuông: chỉ báo hồ sơ MỚI gửi đến kể từ lần xem trước ─────────────
const BELL_KEY = "tiepSinhBellSeenAt";
const readSeen = () => {
  try {
    return localStorage.getItem(BELL_KEY);
  } catch {
    return null;
  }
};
const writeSeen = (v) => {
  try {
    localStorage.setItem(BELL_KEY, v);
  } catch {
    /* trình duyệt chặn lưu trữ */
  }
};
const nowStr = () => dayjs().format("YYYY-MM-DD HH:mm:ss");

function BellThongBao({ onOpenHoSo }) {
  // Lần đầu mở trang: coi như đã xem hết hồ sơ cũ
  const [seenAt, setSeenAt] = useState(() => {
    const v = readSeen();
    if (v) return v;
    const n = nowStr();
    writeSeen(n);
    return n;
  });
  const [open, setOpen] = useState(false);
  const [shownList, setShownList] = useState([]);
  const notified = useRef(new Set());

  const { data } = useQuery({
    queryKey: ["tiep-sinh-thong-bao"],
    queryFn: () => getDanhSachHoSo({ trang_thai: "cho_duyet", limit: 100 }),
    refetchInterval: 10000,
    staleTime: 0,
  });
  const moi = useMemo(
    () =>
      (data?.data || [])
        .filter((r) => r.created_at && r.created_at > seenAt)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [data, seenAt],
  );

  // Hiện thông báo góc màn hình khi có hồ sơ mới gửi đến
  useEffect(() => {
    const fresh = moi.filter((r) => !notified.current.has(r.id));
    moi.forEach((r) => notified.current.add(r.id));
    if (!fresh.length || open) return;
    notification.info({
      key: "tiep-sinh-moi",
      title: fresh.length === 1 ? "Có hồ sơ mới" : `Có ${fresh.length} hồ sơ mới`,
      description: fresh.slice(0, 3).map((r) => r.ho_ten).join(", ") + (fresh.length > 3 ? "..." : ""),
      placement: "topRight",
      icon: <BellOutlined style={{ color: "#1d5fd6" }} />,
    });
  }, [moi, open]);

  const onOpenChange = (v) => {
    setOpen(v);
    if (v) {
      // giữ danh sách để xem, đánh dấu đã xem
      setShownList(moi);
      const n = nowStr();
      writeSeen(n);
      setSeenAt(n);
    }
  };

  const list = open ? shownList : moi;
  const content = (
    <div className="w-[340px]">
      {list.length ? (
        <div className="max-h-[360px] overflow-auto">
          {list.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenHoSo(r.id);
              }}
              className="flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-blue-50"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <UserOutlined />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-800">{r.ho_ten}</span>
                <span className="block text-xs text-slate-500">
                  {NGUON_META[r.nguon]?.label || r.nguon} · Hạng {r.hang || "-"} · khai {fmtDateTime(r.thoi_gian_khai)}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-600">Chờ duyệt</span>
            </button>
          ))}
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có hồ sơ mới" className="!my-4" />
      )}
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={onOpenChange}
      title={<span className="font-semibold">Hồ sơ mới gửi đến</span>}
      content={content}
    >
      <button type="button" className="relative flex items-center text-[17px] transition hover:opacity-80" style={{ color: NAVY }} aria-label="Hồ sơ mới">
        <FaBell />
        {moi.length > 0 && !open && (
          <span className="absolute -right-2 -top-2 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold leading-none text-white shadow-sm">
            {moi.length > 99 ? "99+" : moi.length}
          </span>
        )}
      </button>
    </Popover>
  );
}

// ─── Trang chính ─────────────────────────────────────
export default function TongQuanTiepSinh() {
  const now = useNow();
  const qc = useQueryClient();
  const [xemDaAn, setXemDaAn] = useState(false); // hàng đợi: xem các hồ sơ đã ẩn
  const anHangDoi = async (q, an) => {
    try {
      await anHangDoiHoSo(q.id, an);
      message.success(an ? `Đã ẩn ${q.ho_ten} khỏi hàng đợi` : `Đã hiện lại ${q.ho_ten}`);
      qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
    } catch (e) {
      message.error(errMsg(e, "Thao tác thất bại"));
    }
  };
  const [soNgay, setSoNgay] = useState(30);
  // kỳ số liệu của thẻ thống kê (nhớ theo trình duyệt)
  const [ky, setKyState] = useState(() => {
    try {
      const v = Number(localStorage.getItem(KY_KEY));
      return KY_OPTIONS.some((o) => o.value === v) ? v : 1;
    } catch {
      return 1;
    }
  });
  const setKy = (v) => {
    setKyState(v);
    try {
      localStorage.setItem(KY_KEY, String(v));
    } catch {
      /* bỏ qua */
    }
  };
  const [daXoaOpen, setDaXoaOpen] = useState(false);
  const [nopKtOpen, setNopKtOpen] = useState(false);
  const navigate = useNavigate();
  // luong: lọc cả màn theo Mô-tô / Ô-tô; nhom_hang: A | A1 | B1 | B2 | C1; canh_bao: qua_24h | trung_cccd
  const [filters, setFilters] = useState({ tu_ngay: dayjs(), den_ngay: dayjs(), trang_thai: undefined, luong: undefined, nhom_hang: undefined, canh_bao: undefined, dau_moi: undefined, search: "" });
  const [hangDoiOpen, setHangDoiOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState({ page: 1, limit: 10 });
  const [checked, setChecked] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [traId, setTraId] = useState(null);
  const [busy, setBusy] = useState(false);
  // Cột đang ẩn — nhớ theo trình duyệt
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
  const [popupId, setPopupId] = useState(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupPrefill, setPopupPrefill] = useState(null); // dữ liệu đọc từ ảnh CCCD
  const [ocrOpen, setOcrOpen] = useState(false);
  const openPopup = (id, prefill = null) => {
    setPopupId(id ? String(id) : null);
    setPopupPrefill(id ? null : prefill);
    setPopupOpen(true);
  };
  const closePopup = () => {
    setPopupOpen(false);
    setPopupId(null);
    refresh();
  };
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [tableBoxRef, tableBoxH] = useHeight();

  useEffect(() => {
    const h = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  const { data: tkRes, isLoading: tkLoading } = useQuery({
    queryKey: ["tiep-sinh-thong-ke", soNgay, ky],
    queryFn: () => getThongKeTiepSinh({ so_ngay: soNgay, ky }),
    refetchInterval: 10000,
    staleTime: 0,
  });
  const tk = tkRes?.data;

  const listParams = useMemo(
    () => ({
      tu_ngay: filters.tu_ngay?.format("YYYY-MM-DD"),
      den_ngay: filters.den_ngay?.format("YYYY-MM-DD"),
      trang_thai: filters.trang_thai,
      loai: filters.luong,
      nhom_hang: filters.nhom_hang,
      qua_24h: filters.canh_bao === "qua_24h" ? 1 : undefined,
      trung_cccd: filters.canh_bao === "trung_cccd" ? 1 : undefined,
      dau_moi: filters.dau_moi,
      search: filters.search || undefined,
      ...page,
    }),
    [filters, page],
  );
  // Tự làm mới chạy ngầm (không hiện vòng quay); chỉ báo đang tải lần đầu / khi đổi bộ lọc
  const { data: listRes, isLoading: listFirstLoad, isFetching: listFetching, isPlaceholderData: listPlaceholder } = useQuery({
    queryKey: ["tiep-sinh-list", listParams],
    queryFn: () => getDanhSachHoSo(listParams),
    refetchInterval: 10000,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
  const listLoading = listFirstLoad || (listFetching && listPlaceholder);
  const rows = useMemo(() => listRes?.data || [], [listRes]);

  useEffect(() => {
    if (rows.length && !rows.some((r) => r.id === selectedId)) setSelectedId(rows[0].id);
  }, [rows, selectedId]);

  const { data: selRes } = useQuery({
    queryKey: ["tiep-sinh-ho-so", selectedId],
    queryFn: () => getChiTietHoSo(selectedId),
    enabled: !!selectedId,
    staleTime: 15000,
  });
  const sel = selRes?.data;
  const { data: cauHinhRes } = useQuery({ queryKey: ["tiep-sinh-cau-hinh"], queryFn: getCauHinhTiepSinh, staleTime: 60000 });
  const cauHinh = cauHinhRes?.data || {};

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-ho-so"] });
  };

  const act = async (fn, ok) => {
    setBusy(true);
    try {
      const res = await fn();
      if (ok) message.success(ok);
      refresh();
      return res?.data;
    } catch (e) {
      message.error(errMsg(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const inHoSo = async (hs) => {
    const ngay = await chonNgayLamDon(hs);
    if (!ngay) return;
    const row = await act(() => ghiNhanInHoSo(hs.id));
    if (row) await printForms({ ...row, ngay_lam_don: ngay }).catch((e) => message.error(errMsg(e, "Không tạo được bản in")));
  };

  const xoa = (r) =>
    Modal.confirm({
      title: `Xoá hồ sơ ${r.ma_ho_so}?`,
      content: `${r.ho_ten} — thao tác không thể hoàn tác.`,
      okText: "Xoá",
      okButtonProps: { danger: true },
      onOk: () => act(() => xoaHoSo(r.id), "Đã xoá hồ sơ"),
    });

  const setStatusFilter = (tt, todayOnly) => {
    setFilters((f) => ({
      ...f,
      trang_thai: f.trang_thai === tt && !todayOnly ? undefined : tt,
      tu_ngay: todayOnly ? dayjs() : tt ? null : f.tu_ngay,
      den_ngay: todayOnly ? dayjs() : tt ? null : f.den_ngay,
    }));
    setPage((p) => ({ ...p, page: 1 }));
  };

  const resetPage = () => setPage((p) => ({ ...p, page: 1 }));
  const doSearch = () => {
    setFilters((f) => ({ ...f, search: searchText.trim() }));
    resetPage();
  };

  // Lọc theo khối Mô-tô / Ô-tô, nhóm hạng, cảnh báo (bỏ giới hạn ngày để thấy toàn bộ)
  const chonLuong = (k) => {
    setFilters((f) => (f.luong === k
      ? { ...f, luong: undefined, nhom_hang: undefined }
      : { ...f, luong: k, nhom_hang: undefined, tu_ngay: null, den_ngay: null }));
    resetPage();
  };
  const chonNhom = (h) => {
    setFilters((f) => (f.nhom_hang === h
      ? { ...f, nhom_hang: undefined }
      : { ...f, nhom_hang: h, luong: NHOM_HANG[h].luong, tu_ngay: null, den_ngay: null }));
    resetPage();
  };
  const chonCanhBao = (c) => {
    setFilters((f) => ({ ...f, canh_bao: c, trang_thai: undefined, tu_ngay: null, den_ngay: null }));
    resetPage();
  };
  const xemTatCa = () => {
    setFilters((f) => ({ ...f, trang_thai: undefined, canh_bao: undefined, tu_ngay: null, den_ngay: null }));
    resetPage();
  };

  // Thao tác từng hồ sơ (nút ⋯ cuối dòng)
  const menuDong = (r) => ({
    items: [
      { key: "ct", icon: <FileSearchOutlined />, label: "Chi tiết & lịch sử", onClick: () => setDetailId(r.id) },
      { key: "mo", icon: <EditOutlined />, label: r.khai_giang_at ? "Xem / In" : ["cho_duyet", "can_bo_sung"].includes(r.trang_thai) ? "Mở để duyệt / sửa" : "Mở hồ sơ", onClick: () => openPopup(r.id) },
      ...(["da_duyet", "da_in"].includes(r.trang_thai) ? [{ key: "in", icon: <FaPrint />, label: "In hồ sơ", onClick: () => inHoSo(r) }] : []),
      ...(!r.khai_giang_at && !["da_in", "can_bo_sung", "bo_hoc"].includes(r.trang_thai) ? [{ key: "bs", icon: <FaFolderPlus />, label: "Yêu cầu bổ sung", onClick: () => setTraId(r.id) }] : []),
      ...(r.trang_thai === "can_bo_sung" && !r.khai_giang_at ? [{ key: "lai", icon: <SyncOutlined />, label: "Đã bổ sung → chờ duyệt", onClick: () => act(() => moLaiHoSo(r.id), "Đã chuyển về chờ duyệt") }] : []),
      ...(r.co_anh ? [{ key: "anh", icon: <DownloadOutlined />, label: `Tải ảnh (${r.ma_ho_so})`, onClick: async () => { try { const d = await getChiTietHoSo(r.id); taiAnhHoSo(d?.data || r); } catch (e) { message.error(errMsg(e)); } } }] : []),
      ...(r.trang_thai !== "da_in" && !r.khai_giang_at && !r.kt_duyet_at && !r.nop_kt_at ? [{ type: "divider" }, { key: "xoa", danger: true, icon: <DeleteOutlined />, label: "Xoá hồ sơ", onClick: () => xoa(r) }] : []),
    ],
  });

  // Báo cáo thống kê: Excel theo ngày + theo hạng
  const baoCao = async () => {
    const ngay = (tk?.bieu_do || []).map((d) => ({ Ngày: fmtDate(d.ngay), "Tổng hồ sơ": d.tong, "Mô-tô": d.moto, "Ô-tô": d.oto, "Đã xử lý": d.da_xu_ly, "Đã xoá": d.da_xoa }));

    const hang = Object.entries(NHOM_HANG).map(([h, n]) => ({
      "Loại": n.luong === "moto" ? "Mô-tô" : "Ô-tô", Hạng: n.label, "Diễn giải": n.ten,
      "Tổng hồ sơ": tk?.theo_hang?.[h]?.tong || 0, [`Mới (${ky === 1 ? "hôm nay" : `${ky} ngày`})`]: tk?.theo_hang?.[h]?.moi || 0,
    }));

    const t = tk?.the || {};
    const tongHop = [
      { "Chỉ tiêu": "Tổng hồ sơ", "Số lượng": t.tong }, { "Chỉ tiêu": "Đã duyệt", "Số lượng": t.tong_da_xu_ly },
      { "Chỉ tiêu": "Đang chờ duyệt", "Số lượng": t.cho_duyet }, { "Chỉ tiêu": "Cần bổ sung", "Số lượng": t.can_bo_sung },
      { "Chỉ tiêu": "Đã xoá", "Số lượng": t.tong_da_xoa }, { "Chỉ tiêu": "Chờ duyệt quá 24 giờ", "Số lượng": t.qua_24h },
      { "Chỉ tiêu": "Hồ sơ trùng CCCD (chưa xử lý)", "Số lượng": t.trung_cccd },
    ];
    const chon = await chonCotSheets([{ ten: "Theo ngày", data: ngay }, { ten: "Theo hạng", data: hang }, { ten: "Tổng hợp", data: tongHop }], "bao-cao-tiep-sinh");
    if (!chon?.length) return;
    const wb = XLSX.utils.book_new();
    chon.forEach((x) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(x.data), x.ten));
    XLSX.writeFile(wb, `bao-cao-tiep-sinh-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`);
  };

  // Cột bảng (thứ tự theo yêu cầu). xuat: giá trị ghi ra Excel
  // còn phải thu = phải thu − tiền HV khác chuyển sang
  const phaiThu = (r) => tinhPhaiThu(r, cauHinh)?.conLai ?? null;
  const nowrap = (v) => <span className="whitespace-nowrap">{v}</span>;
  const COT = themCotTiepSinh([
    { key: "stt", title: "STT", width: 42, align: "center", always: true, render: (_, __, i) => (page.page - 1) * page.limit + i + 1 },
    { key: "duyet_at", title: "Thời gian duyệt", width: 128, render: (v) => nowrap(fmtDateTime(v)), xuat: (r) => fmtDateTime(r.duyet_at) },
    { key: "ma_ho_so", title: "Mã hồ sơ", width: 126, render: (v) => <span className="font-semibold text-[#0F2557]">{v}</span> },
    { key: "ho_ten", title: "Họ và tên", width: 132, ellipsis: true, always: true, render: (v) => <span className="font-medium text-[#0F2557]">{v}</span> },
    { key: "ngay_sinh", title: "Năm sinh", width: 92, render: (v) => nowrap(fmtDate(v)), xuat: (r) => fmtDate(r.ngay_sinh) },
    { key: "cccd", title: "CCCD", width: 116, render: (v, r) => <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">{v}<TrungCccdIcon hs={r} /></span> },
    { key: "dien_thoai", title: "Điện thoại", width: 104, render: nowrap },
    { key: "dia_chi", title: "Địa chỉ", width: 200, ellipsis: { showTitle: true } },
    { key: "loai_hinh", title: "Loại hình", width: 150, ellipsis: { showTitle: true } },
    { key: "dau_moi", title: "Đầu mối", width: 170, ellipsis: { showTitle: true } },
    {
      key: "hang",
      title: "Hạng",
      width: 56,
      align: "center",
      render: (v, r) => {
        const h = /A\.02/.test(r.loai_hinh || "") ? "A" : ({ B: "B2" })[v] || v;
        const n = NHOM_HANG[h];
        return n ? (
          <span
            className="inline-block min-w-[40px] rounded-md px-1.5 py-[2px] text-[11.5px] font-bold leading-tight"
            style={{ color: n.chipText, background: n.chipBg }}
          >
            {n.label}
          </span>
        ) : v;
      },
    },
    ...COT_GPLX_KSK,
    {
      key: "phai_thu",
      title: "Phải thu",
      width: 108,
      align: "right",
      render: (_, r) => {
        const t = tinhPhaiThu(r, cauHinh);
        return t?.boHoc ? (
          <div className="whitespace-nowrap leading-tight">0 đ<div className="text-[11px] text-slate-400 line-through">{fmtTien(t.conLaiCu)}</div></div>
        ) : nowrap(fmtTien(phaiThu(r)));
      },
      xuat: phaiThu,
    },
    {
      key: "thoi_gian_khai",
      title: "Thời gian tiếp nhận",
      width: 136,
      align: "center",
      render: (v) => <span className="whitespace-nowrap text-[11.5px] tabular-nums text-slate-600">{v ? dayjs(v).format("DD/MM/YYYY HH:mm:ss") : "—"}</span>,
      xuat: (r) => fmtDateTime(r.thoi_gian_khai),
    },
    {
      key: "trang_thai",
      title: "Trạng thái",
      width: 104,
      align: "center",
      render: (_, r) => <Pill row={r} />,
      xuat: (r) => {
        const ct = chiTietTrangThai(r);
        return `${TRANG_THAI_HIEN_THI[trangThaiHienThi(r)].label}${ct ? ` (${ct})` : ""}`;
      },
    },
    { key: "nguoi_duyet", title: "Người duyệt", width: 170, ellipsis: { showTitle: true } },
  ]);
  const COT_HIEN = COT.filter((c) => c.always || !cotAn.includes(c.key));
  const TEN_FILE = "tiep-sinh";
  // Xuất Excel: dòng đã tick, không tick thì toàn bộ danh sách theo bộ lọc hiện tại (đúng các cột đang hiện)
  const [dangXuat, setDangXuat] = useState(false);
  const xuatExcel = async () => {
    setDangXuat(true);
    try {
      let list;
      if (checked.length) list = rows.filter((r) => checked.includes(r.id));
      else {
        list = [];
        for (let p = 1; ; p++) {
          const res = await getDanhSachHoSo({ ...listParams, page: p, limit: 500 });
          list.push(...(res?.data || []));
          if (p >= (res?.pagination?.totalPages || 1)) break;
        }
      }
      await xuatExcelHoSo(COT_HIEN, list, { ten: TEN_FILE, storageKey: "tiep-sinh-ds" });
    } catch (e) {
      message.error(errMsg(e, "Xuất Excel thất bại"));
    } finally {
      setDangXuat(false);
    }
  };

  const the = tk?.the || {};
  const chart = (tk?.bieu_do || []).map((d) => ({
    ...d,
    label: soNgay <= 7 ? SHORT_DAYS[dayjs(d.ngay).day()] : dayjs(d.ngay).format("DD/MM"),
  }));
  const chartMax = Math.max(4, ...chart.map((d) => Math.max(d.tong || 0, d.oto || 0, d.moto || 0)));
  const badgeOffsets = computeLastBadgeOffsets(chart[chart.length - 1], chartMax, 138);
  const columns = COT_HIEN.map((c) => {
    const col = { ...c, dataIndex: c.key === "stt" || c.key === "phai_thu" ? undefined : c.key };
    delete col.xuat;
    delete col.always;
    return col;
  });
  columns.push({
    key: "thao_tac",
    title: "",
    width: 34,
    align: "center",
    fixed: "right",
    render: (_, r) => (
      <Dropdown trigger={["click"]} menu={menuDong(r)}>
        <button
          type="button"
          aria-label="Thao tác"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
        >
          <MoreOutlined />
        </button>
      </Dropdown>
    ),
  });
  const tableWidth = columns.reduce((t, c) => t + (c.width || 96), 30);
  const theoHang = tk?.theo_hang || {};
  const kyLabel = ky === 1 ? "hôm nay" : `${ky} ngày`;
  const tongAll = the.tong || 0;
  const tongLuong = (k) => LUONG[k].nhom.reduce((t, h) => t + (theoHang[h]?.tong || 0), 0);
  const coCau = Object.entries(NHOM_HANG).map(([h, n]) => ({ h, ...n, v: theoHang[h]?.tong || 0 }));
  const maxHang = Math.max(1, ...coCau.map((x) => x.v));
  const bayNgay = [...(tk?.bieu_do || [])].slice(-7).reverse();

  const traRow = rows.find((r) => r.id === traId) || (sel?.id === traId ? sel : null);

  return (
    <div
      className="ts-overview relative -m-4 flex h-[calc(100vh-64px)] min-h-[680px] flex-col overflow-x-hidden overflow-y-auto px-3.5 pb-2.5 pt-2 sm:px-4"
      style={{
        background:
          "linear-gradient(180deg, #E2EFFD 0%, #E7F1FD 180px, #EAF2FD 52%, #EDF4FC 100%)",
      }}
    >
      <div className="pointer-events-none opacity-65">
        <CampusBackdrop />
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col gap-2.5">
        {/* ─── Hàng 1: Tiêu đề + 2 nút thao tác + Thanh trạng thái ─── */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex shrink-0 text-[38px] leading-none" style={{ color: "#1A73E8" }}>
              <FaUsers />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[20px] font-extrabold leading-tight tracking-[-0.015em]" style={{ color: NAVY }}>
                Tiếp sinh – Tổng quan tiếp nhận hồ sơ
              </div>
              <div className="truncate text-[12.5px] font-medium text-[#3B4C6B]">
                Theo dõi, thống kê và xử lý hồ sơ Mô-tô (A, A1) và Ô-tô (B, B01, C1)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-3 rounded-[10px] border bg-white/90 px-3 py-[6px] text-[12.5px] text-slate-800 backdrop-blur"
              style={{ borderColor: "#C8DCF5", boxShadow: "0 2px 8px rgba(11,77,171,0.06)" }}
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap font-medium">
                <FaRegCalendarAlt className="text-[14px]" style={{ color: NAVY }} />
                {WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}
              </span>
              <span className="flex items-center gap-1.5 font-bold tabular-nums" style={{ color: NAVY }}>
                <FaRegClock className="text-[14px]" style={{ color: NAVY }} />
                {now.format("HH:mm:ss")}
              </span>
              <span className="hidden items-center gap-1.5 font-semibold text-[#15803D] sm:flex" title="Trực tuyến">
                <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                Trực tuyến
              </span>
              <BellThongBao onOpenHoSo={openPopup} />
              <button
                type="button"
                className="flex items-center text-[16px] transition hover:opacity-75"
                style={{ color: NAVY }}
                aria-label="Toàn màn hình"
                onClick={() => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())}
              >
                {full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              </button>
            </div>
          </div>
        </div>

        {/* ─── Hàng 2: 5 thẻ KPI tổng quan ─── */}
        <div className="grid shrink-0 grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-5">
          <KpiCard
            dark
            icon={<FaUsers className="text-[38px]" />}
            value={so(tongAll)}
            label="Tổng hồ sơ"
            color={MAU.chinh}
            from="#0D5AD1"
            mid="#1F7BF2"
            to="#3894FF"
            active={!filters.trang_thai && !filters.canh_bao && !filters.tu_ngay}
            onClick={xemTatCa}
            extra={
              <Popover
                trigger="click"
                placement="bottomRight"
                title={<span className="text-[12.5px] font-bold" style={{ color: NAVY }}>Số mới trong kỳ</span>}
                content={
                  <Segmented
                    size="small"
                    className="ts-seg"
                    value={ky}
                    onChange={setKy}
                    options={KY_OPTIONS}
                  />
                }
              >
                <Tooltip title={`Số mới trong ${kyLabel} — bấm để đổi kỳ`}>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="inline-block rounded-lg px-1.5 py-0.5 transition hover:bg-white/15"
                  >
                    <span className="block text-[13px] font-bold text-white">▲ +{so(the.ky_moi)}</span>
                    <span className="block text-[11.5px] font-medium text-white/90">
                      (+{phanTram(the.ky_moi, Math.max(1, tongAll - (the.ky_moi || 0)))})
                    </span>
                  </span>
                </Tooltip>
              </Popover>
            }
          />
          <KpiCard
            icon={<GreenCheckIcon />}
            value={so(the.tong_da_xu_ly)}
            label="Đã duyệt"
            extra={phanTram(the.tong_da_xu_ly, tongAll)}
            color="#15803D"
            from="#FFFFFF"
            mid="#F1FCF5"
            to="#DCF7E7"
            border="#B5E8C9"
            active={filters.trang_thai === "duyet"}
            onClick={() => setStatusFilter("duyet")}
          />
          <KpiCard
            icon={<FaRegClock className="text-[32px]" />}
            value={so(the.cho_duyet)}
            label="Đang chờ duyệt"
            extra={phanTram(the.cho_duyet, tongAll)}
            color="#EA7A10"
            from="#FFFFFF"
            mid="#FFF9F0"
            to="#FFEED6"
            border="#FAD7A7"
            active={filters.trang_thai === "cho_duyet"}
            onClick={() => setStatusFilter("cho_duyet")}
          />
          <KpiCard
            icon={<FaExclamationCircle className="text-[34px]" />}
            value={so(the.can_bo_sung)}
            label="Cần bổ sung"
            extra={phanTram(the.can_bo_sung, tongAll)}
            color="#F5A60A"
            from="#FFFFFF"
            mid="#FFFDF0"
            to="#FFF4C8"
            border="#FBE394"
            active={filters.trang_thai === "can_bo_sung"}
            onClick={() => setStatusFilter("can_bo_sung")}
          />
          <KpiCard
            icon={<FaTrashAlt className="text-[30px]" />}
            value={so(the.tong_da_xoa)}
            label="Đã xoá"
            extra={phanTram(the.tong_da_xoa, tongAll + (the.tong_da_xoa || 0))}
            color="#E11D48"
            from="#FFFFFF"
            mid="#FFF5F6"
            to="#FDE2E6"
            border="#F8C5CC"
            active={daXoaOpen}
            onClick={() => setDaXoaOpen(true)}
          />
        </div>

        {/* ─── Hàng 3: Mô-tô (A, A1) & Ô-tô (B, B01, C1) ─── */}
        <div className="grid shrink-0 gap-2.5 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,2.9fr)]">
          {["moto", "oto"].map((k) => (
            <LuongPanel
              key={k}
              k={k}
              theoHang={theoHang}
              tongAll={tongAll}
              kyLabel={kyLabel}
              active={filters.luong === k}
              nhomChon={filters.nhom_hang}
              onLuong={chonLuong}
              onNhom={chonNhom}
            />
          ))}
        </div>

        {/* ─── Hàng 4: Tiến độ · Cơ cấu · Tình hình theo hạng · Cảnh báo ─── */}
        <div className={`grid shrink-0 auto-rows-[238px] gap-2.5 lg:grid-cols-2 ${GRID_4COL}`}>
          <Card
            title="Tiến độ tiếp nhận hồ sơ"
            icon={<FaChartBar />}
            iconColor="#1D6FEB"
            bodyClassName="px-2.5 pb-1.5"
            extra={
              <Segmented
                size="small"
                className="ts-seg"
                value={soNgay}
                onChange={setSoNgay}
                options={[
                  { value: 7, label: "7 ngày" },
                  { value: 14, label: "14 ngày" },
                  { value: 30, label: "30 ngày" },
                ]}
              />
            }
          >
            <div className="flex justify-center gap-4 text-[11.5px] font-medium text-slate-700">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "#1873EB" }} />Tổng hồ sơ</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "#16A34A" }} />Mô-tô</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "#8B5CF6" }} />Ô-tô</span>
            </div>
            <div className="h-[calc(100%-18px)]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 12, right: 44, left: -24, bottom: 2 }}>
                  <defs>
                    <linearGradient id="tsAreaTong" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1873EB" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#1873EB" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="tsAreaOto" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="tsAreaMoto" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#16A34A" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#16A34A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#E5ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "#475569" }} axisLine={false} tickLine={false} minTickGap={10} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10.5, fill: "#475569" }} axisLine={false} tickLine={false} domain={[0, chartMax]} />
                  <RTooltip
                    formatter={(v, n) => [so(v), ({ tong: "Tổng hồ sơ", moto: "Mô-tô", oto: "Ô-tô" })[n] || n]}
                    labelFormatter={(_, p) => (p?.[0] ? fmtDate(p[0].payload.ngay) : "")}
                  />
                  <Area type="linear" dataKey="tong" stroke="#1873EB" strokeWidth={2} fill="url(#tsAreaTong)"
                    dot={{ r: 2.5, fill: "#1873EB", strokeWidth: 0 }} isAnimationActive={false}
                    label={(p) => <LastBadge {...p} last={chart.length - 1} color="#1873EB" dyPx={badgeOffsets.tong} />} />
                  <Area type="linear" dataKey="oto" stroke="#8B5CF6" strokeWidth={2} fill="url(#tsAreaOto)"
                    dot={{ r: 2.5, fill: "#8B5CF6", strokeWidth: 0 }} isAnimationActive={false}
                    label={(p) => <LastBadge {...p} last={chart.length - 1} color="#8B5CF6" dyPx={badgeOffsets.oto} />} />
                  <Area type="linear" dataKey="moto" stroke="#16A34A" strokeWidth={2} fill="url(#tsAreaMoto)"
                    dot={{ r: 2.5, fill: "#16A34A", strokeWidth: 0 }} isAnimationActive={false}
                    label={(p) => <LastBadge {...p} last={chart.length - 1} color="#16A34A" dyPx={badgeOffsets.moto} />} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Cơ cấu hồ sơ theo hạng" icon={<FaChartPie />} iconColor="#1D6FEB">
            <div className="flex h-full items-center gap-2">
              <div className="relative aspect-square h-full max-h-[156px] min-h-[116px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={tongAll ? coCau : [{ v: 1 }]}
                      dataKey="v"
                      innerRadius="48%"
                      outerRadius="98%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="#fff"
                      strokeWidth={1.5}
                      labelLine={false}
                      label={tongAll ? renderDonutLabel : false}
                      isAnimationActive={false}
                    >
                      {tongAll ? coCau.map((x) => <Cell key={x.h} fill={x.color} />) : <Cell fill="#dfe5ee" />}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-[19px] font-extrabold leading-none tabular-nums" style={{ color: NAVY }}>{so(tongAll)}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-slate-600">Hồ sơ</div>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {coCau.map((x) => (
                  <div key={x.h} className="flex items-center gap-1.5 whitespace-nowrap text-[11.5px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: x.color }} />
                    <b className="w-[34px] shrink-0" style={{ color: NAVY }}>{x.label}</b>
                    <span className="text-slate-400">:</span>
                    <span className="font-semibold tabular-nums text-slate-800">{so(x.v)}</span>
                    <span className="tabular-nums text-slate-500">({phanTram(x.v, tongAll)})</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card title="Tình hình theo hạng" icon={<FaChartBar className="rotate-90" />} iconColor="#1D6FEB">
            <div className="flex h-full flex-col justify-around gap-1 pb-0.5">
              {coCau.map((x) => (
                <button
                  key={x.h}
                  type="button"
                  onClick={() => chonNhom(x.h)}
                  className="flex items-center gap-2.5 rounded-lg px-1 py-0.5 text-left transition hover:bg-blue-50/70"
                >
                  <b className="w-9 shrink-0 text-[13px]" style={{ color: NAVY }}>{x.label}</b>
                  <span className="h-3.5 flex-1 overflow-hidden rounded-full bg-[#EDF2F7]">
                    <span
                      className="block h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(x.v ? 4 : 0, (x.v / maxHang) * 100)}%`,
                        background: `linear-gradient(90deg, ${x.barFrom}, ${x.barTo})`,
                      }}
                    />
                  </span>
                  <b className="w-11 shrink-0 text-right text-[13px] tabular-nums" style={{ color: NAVY }}>{so(x.v)}</b>
                </button>
              ))}
            </div>
          </Card>

          <Card title="Cảnh báo & công việc cần xử lý" icon={<FaBell />} iconColor="#0F2557">
            <div className="flex h-full flex-col justify-between gap-2 pb-1 pt-0.5">
              {[
                {
                  key: "cd",
                  ic: <FaRegClock />,
                  color: "#E11D48",
                  from: "#FDE8EB",
                  to: "#FFF5F6",
                  border: "#F9D5DA",
                  n: the.cho_duyet,
                  text: "hồ sơ đang chờ duyệt",
                  onClick: () => setHangDoiOpen(true),
                },
                {
                  key: "bs",
                  ic: <FaExclamationTriangle />,
                  color: "#F59E0B",
                  from: "#FEF2CB",
                  to: "#FFFBEA",
                  border: "#F9E29C",
                  n: the.can_bo_sung,
                  text: "hồ sơ cần bổ sung",
                  onClick: () => setStatusFilter("can_bo_sung"),
                },
                {
                  key: "24",
                  ic: <ClockCircleOutlined />,
                  color: "#1D6FEB",
                  from: "#E0EEFF",
                  to: "#F2F7FF",
                  border: "#C9DFFC",
                  n: the.qua_24h,
                  text: "hồ sơ quá 24 giờ chưa xử lý",
                  onClick: () => chonCanhBao("qua_24h"),
                },
                {
                  key: "tr",
                  ic: <FaIdCard />,
                  color: "#1E3A8A",
                  from: "#E4EAF5",
                  to: "#F3F6FB",
                  border: "#CFD9EA",
                  n: the.trung_cccd,
                  text: "hồ sơ trùng CCCD",
                  onClick: () => chonCanhBao("trung_cccd"),
                },
              ].map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={c.onClick}
                  className="flex flex-1 items-center gap-2.5 rounded-[10px] border px-3 text-left text-[12.5px] transition hover:brightness-[0.97]"
                  style={{
                    background: `linear-gradient(90deg, ${c.from} 0%, ${c.to} 100%)`,
                    borderColor: c.border,
                    boxShadow: filters.canh_bao && ((c.key === "24" && filters.canh_bao === "qua_24h") || (c.key === "tr" && filters.canh_bao === "trung_cccd")) ? `inset 0 0 0 1.5px ${c.color}` : undefined,
                  }}
                >
                  <span className="flex shrink-0 text-[16px]" style={{ color: c.color }}>{c.ic}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-[#1E293B]">
                    <b className="text-[13.5px] font-extrabold tabular-nums" style={{ color: NAVY }}>{so(c.n)}</b> {c.text}
                  </span>
                  <RightOutlined className="shrink-0 text-[11px] font-bold text-[#475569]" />
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* ─── Hàng 5: Danh sách · Thống kê theo ngày · Thao tác nhanh (dùng chung lưới 4 cột với Hàng 4) ─── */}
        <div className={`grid min-h-[296px] flex-1 gap-2.5 lg:grid-cols-2 ${GRID_4COL}`}>
          <Card
            className="min-h-[296px] lg:col-span-2"
            bodyClassName="flex flex-col px-3.5 pb-2"
            icon={<FaUsers />}
            iconColor="#1D6FEB"
            title={
              <span className="flex items-center gap-2">
                <span>Danh sách hồ sơ tiếp nhận gần nhất</span>
                {filters.luong && (
                  <span className="rounded-md px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: LUONG[filters.luong].mid }}>
                    {LUONG[filters.luong].ten}
                  </span>
                )}
              </span>
            }
            extra={
              <div className="flex items-center gap-1.5">
                {(filters.luong || filters.nhom_hang || filters.canh_bao) && (
                  <button
                    type="button"
                    className="text-[12px] font-semibold text-blue-600 hover:underline"
                    onClick={() => { setFilters((f) => ({ ...f, luong: undefined, nhom_hang: undefined, canh_bao: undefined })); resetPage(); }}
                  >
                    Bỏ lọc ✕
                  </button>
                )}
                <ChonDauMoi
                  size="small"
                  className="ts-head-select"
                  style={{ width: 132 }}
                  value={filters.dau_moi}
                  onChange={(v) => { setFilters((f) => ({ ...f, dau_moi: v })); resetPage(); }}
                />
                <Popover
                  trigger="click"
                  placement="bottomRight"
                  title="Hiển thị cột"
                  content={
                    <div className="flex w-48 flex-col gap-1">
                      {COT.filter((c) => !c.always).map((c) => (
                        <Checkbox
                          key={c.key}
                          checked={!cotAn.includes(c.key)}
                          onChange={(e) => setCotAn((a) => (e.target.checked ? a.filter((k) => k !== c.key) : [...a, c.key]))}
                        >
                          {c.title}
                        </Checkbox>
                      ))}
                      <Button size="small" type="link" className="!px-0 text-left" disabled={!cotAn.length} onClick={() => setCotAn([])}>
                        Hiện tất cả
                      </Button>
                    </div>
                  }
                >
                  <Tooltip title={`Hiển thị cột${cotAn.length ? ` (đang ẩn ${cotAn.length})` : ""}`}>
                    <Button size="small" icon={<SettingOutlined />} />
                  </Tooltip>
                </Popover>
                <Tooltip title={checked.length ? `Xuất ${checked.length} hồ sơ đã tích chọn` : "Xuất toàn bộ danh sách theo bộ lọc hiện tại"}>
                  <Button size="small" icon={<FaFileExcel className="text-green-600" />} loading={dangXuat} onClick={xuatExcel}>
                    Excel{checked.length ? ` (${checked.length})` : ""}
                  </Button>
                </Tooltip>
              </div>
            }
          >
            <div className="ts-filter-bar mb-2 flex shrink-0 flex-wrap items-center gap-1.5 xl:flex-nowrap">
              <DatePicker
                value={filters.tu_ngay}
                format="DD/MM/YYYY"
                placeholder="Từ ngày"
                style={{ width: 116 }}
                prefix={<FaRegCalendarAlt className="text-[11px] text-slate-500" />}
                onChange={(v) => { setFilters((f) => ({ ...f, tu_ngay: v })); resetPage(); }}
              />
              <DatePicker
                value={filters.den_ngay}
                format="DD/MM/YYYY"
                placeholder="Đến ngày"
                style={{ width: 116 }}
                prefix={<FaRegCalendarAlt className="text-[11px] text-slate-500" />}
                onChange={(v) => { setFilters((f) => ({ ...f, den_ngay: v })); resetPage(); }}
              />
              <Select
                allowClear
                placeholder="Tất cả hạng"
                style={{ width: 102 }}
                value={filters.nhom_hang}
                onChange={(v) => { setFilters((f) => ({ ...f, nhom_hang: v, luong: v ? NHOM_HANG[v].luong : f.luong })); resetPage(); }}
                options={Object.entries(NHOM_HANG)
                  .filter(([, n]) => !filters.luong || n.luong === filters.luong)
                  .map(([h, n]) => ({ value: h, label: `Hạng ${n.label}` }))}
              />
              <Select
                allowClear
                placeholder="Trạng thái"
                style={{ width: 108 }}
                value={filters.trang_thai}
                onChange={(v) => { setFilters((f) => ({ ...f, trang_thai: v })); resetPage(); }}
                options={LOC_TRANG_THAI}
                labelRender={(o) => ({ da_in: "Duyệt (đã in)", da_duyet: "Duyệt" })[o.value] || o.label}
              />
              <Input
                allowClear
                prefix={<SearchOutlined className="cursor-pointer text-slate-400 hover:text-blue-600" onClick={doSearch} />}
                placeholder="Tìm mã hồ sơ, họ tên, CCCD..."
                className="!min-w-[130px] flex-1"
                value={searchText}
                onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) setFilters((f) => ({ ...f, search: "" })); }}
                onPressEnter={doSearch}
              />
            </div>
            <div ref={tableBoxRef} className="ts-table relative min-h-[210px] flex-1">
              <div className="absolute inset-0">
                <Table
                  rowKey="id"
                  size="small"
                  columns={columns}
                  dataSource={rows}
                  loading={listLoading}
                  scroll={{ x: tableWidth, y: Math.max(100, tableBoxH - 36 - 38) }}
                  rowSelection={{ selectedRowKeys: checked, onChange: setChecked, columnWidth: 30 }}
                  onRow={(r) => ({ onClick: () => setSelectedId(r.id), onDoubleClick: () => openPopup(r.id), className: "cursor-pointer" })}
                  rowClassName={(r) =>
                    r.kt_duyet_at
                      ? r.id === selectedId ? "[&>td]:!bg-[#7FCF9C]" : "[&>td]:!bg-[#A8E0BC] hover:[&>td]:!bg-[#95D8AD]"
                      : r.id === selectedId ? "[&>td]:!bg-blue-50/80" : ""}
                  pagination={{
                    current: page.page,
                    pageSize: page.limit,
                    total: listRes?.pagination?.total || 0,
                    showSizeChanger: false,
                    size: "small",
                    showTotal: (t, [a, b]) => `Hiển thị ${a} – ${b} / ${so(t)} hồ sơ`,
                    onChange: (p, l) => setPage({ page: l !== page.limit ? 1 : p, limit: l }),
                  }}
                />
              </div>
            </div>
          </Card>

          <Card
            title={
              <span className="whitespace-nowrap">
                Thống kê theo ngày{" "}
                <span className="text-[11.5px] font-medium" style={{ color: MAU.chuPhu }}>
                  (7 ngày gần nhất)
                </span>
              </span>
            }
            icon={<FaCalendarAlt />}
            iconColor="#1D6FEB"
            className="min-h-0"
            bodyClassName="flex flex-col px-3 pb-2.5"
          >
            <div className="flex-1 overflow-hidden rounded-[10px] border" style={{ borderColor: "#DDE7F5" }}>
              <table className="h-full w-full border-collapse text-center text-[12.5px]">
                <thead>
                  <tr className="text-white">
                    <th className="py-1.5 font-semibold" style={{ background: "#1557B8" }}>Ngày</th>
                    <th className="py-1.5 font-semibold" style={{ background: "#1557B8" }}>Tổng</th>
                    <th className="py-1.5 font-semibold" style={{ background: "#22C55E" }}>Mô-tô</th>
                    <th className="py-1.5 font-semibold" style={{ background: "#8B5CF6" }}>Ô-tô</th>
                  </tr>
                </thead>
                <tbody>
                  {bayNgay.map((d) => (
                    <tr key={d.ngay} className="border-t border-[#E6EDF7]">
                      <td className="py-1.5 font-medium tabular-nums text-slate-700">{dayjs(d.ngay).format("DD/MM")}</td>
                      <td className="py-1.5 font-extrabold tabular-nums" style={{ color: NAVY }}>{so(d.tong)}</td>
                      <td className="py-1.5 font-bold tabular-nums text-[#15803D]" style={{ background: "#EDFBF2" }}>{so(d.moto)}</td>
                      <td className="py-1.5 font-bold tabular-nums text-[#6D28D9]" style={{ background: "#F5F0FF" }}>{so(d.oto)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Thao tác nhanh" icon={<FaBolt />} iconColor="#1D6FEB" className="min-h-0" bodyClassName="px-3 pb-2.5">
            <div className="grid h-full min-h-[220px] grid-cols-2 grid-rows-2 gap-2.5">
              {[
                {
                  label: "Tiếp nhận Mô-tô",
                  sub: "(A, A1)",
                  icon: <FaMotorcycle />,
                  color: "#16A34A",
                  from: "#F0FDF5",
                  to: "#DCF7E8",
                  border: "#BCEACD",
                  onClick: () => navigate("/tiep-nhan-ho-so"),
                },
                {
                  label: "Tiếp nhận Ô-tô",
                  sub: "(B, B01, C1)",
                  icon: <FaCar />,
                  color: "#9333EA",
                  from: "#F8F5FF",
                  to: "#EEE5FF",
                  border: "#D9C6FC",
                  onClick: () => navigate("/tiep-nhan-ho-so-o-to"),
                },
                {
                  label: "Nhập DS hàng loạt",
                  sub: "",
                  icon: <FaFileUpload />,
                  color: "#1D6FEB",
                  from: "#F2F7FF",
                  to: "#E0EDFF",
                  border: "#BBD7FC",
                  onClick: () => navigate("/nhap-anh-cccd"),
                },
                {
                  label: "Báo cáo thống kê",
                  sub: "",
                  icon: <FaChartBar />,
                  color: "#EA7A10",
                  from: "#FFF9F0",
                  to: "#FFECD2",
                  border: "#FBD6A6",
                  onClick: baoCao,
                },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.onClick}
                  className="flex min-h-0 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-center transition hover:-translate-y-0.5 hover:shadow-sm"
                  style={{ background: `linear-gradient(135deg, ${b.from} 0%, ${b.to} 100%)`, borderColor: b.border }}
                >
                  <span className="text-[28px] leading-none" style={{ color: b.color }}>{b.icon}</span>
                  <span className="text-[12.5px] font-bold leading-snug" style={{ color: NAVY }}>{b.label}</span>
                  {b.sub && <span className="text-[11px] font-medium leading-tight text-slate-600">{b.sub}</span>}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* ─── Hàng 6: Thanh trạng thái chân trang ─── */}
        <div
          className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl border bg-white/90 px-4 py-1.5 text-[12px] text-slate-700 backdrop-blur"
          style={{ borderColor: MAU.vien, boxShadow: "0 2px 10px rgba(11,77,171,0.05)" }}
        >
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <FaShieldAlt className="text-[13px] text-[#16A34A]" /> Hệ thống hoạt động ổn định
          </span>
          <span className="text-slate-300">|</span>
          <span>Tổng: <b className="tabular-nums" style={{ color: NAVY }}>{so(tongAll)}</b> hồ sơ</span>
          <span className="text-slate-300">|</span>
          <span>Mô-tô: <b className="tabular-nums" style={{ color: NAVY }}>{so(tongLuong("moto"))}</b> ({phanTram(tongLuong("moto"), tongAll)})</span>
          <span className="text-slate-300">|</span>
          <span>Ô-tô: <b className="tabular-nums" style={{ color: NAVY }}>{so(tongLuong("oto"))}</b> ({phanTram(tongLuong("oto"), tongAll)})</span>
          <span className="text-slate-300">|</span>
          <span>Đã duyệt: <b className="tabular-nums" style={{ color: NAVY }}>{so(the.tong_da_xu_ly)}</b> ({phanTram(the.tong_da_xu_ly, tongAll)})</span>
          <span className="ml-auto flex items-center text-[13.5px] font-bold italic" style={{ color: "#0F2D6B" }}>
            <span className="ts-footer-stripes" aria-hidden>
              <span style={{ background: "#1D4ED8" }} />
              <span style={{ background: "#2563EB" }} />
              <span style={{ background: "#60A5FA" }} />
              <span style={{ background: "#93C5FD" }} />
            </span>
            Lập Phương Thành – Vững bước tương lai
          </span>
        </div>
      </div>

      <Modal
        open={popupOpen}
        onCancel={closePopup}
        footer={null}
        closable={false}
        width="min(1500px, 96vw)"
        style={{ top: 16 }}
        destroyOnHidden
        styles={{ container: { padding: 0, background: "transparent", boxShadow: "none" }, content: { padding: 0, background: "transparent", boxShadow: "none" }, body: { padding: 0 } }}
      >
        {popupOpen && (
          <TiepNhanView id={popupId} inModal prefill={popupPrefill} onOpen={(newId) => setPopupId(newId ? String(newId) : null)} onBack={closePopup} />
        )}
      </Modal>
      <OcrCccdModal
        open={ocrOpen}
        onClose={() => setOcrOpen(false)}
        onResult={(data, nguon) => {
          setOcrOpen(false);
          openPopup(null, { data, nguon });
        }}
      />
      <HoSoDetailModal id={detailId} open={!!detailId} onClose={() => setDetailId(null)} />
      <DaXoaModal open={daXoaOpen} ky={ky} onClose={() => setDaXoaOpen(false)} />
      {/* Hàng đợi tiếp nhận (hồ sơ chờ duyệt theo thời gian nộp) */}
      <Modal open={hangDoiOpen} onCancel={() => setHangDoiOpen(false)} footer={null} width={720} destroyOnHidden
        title={<span className="flex items-center gap-2"><FaBolt className="text-amber-500" /> {xemDaAn ? "Hồ sơ đã ẩn khỏi hàng đợi" : `Hàng đợi tiếp nhận (${so(the.cho_duyet)} hồ sơ chờ duyệt)`}</span>}>
        <div className="mb-2 flex items-center justify-end gap-3">
          {(xemDaAn || tk?.hang_doi_an?.length > 0) && (
            <Button size="small" icon={xemDaAn ? <ArrowRightOutlined className="rotate-180" /> : <EyeInvisibleOutlined />} onClick={() => setXemDaAn((v) => !v)}>
              {xemDaAn ? "Quay lại hàng đợi" : `Đã ẩn (${tk.hang_doi_an.length})`}
            </Button>
          )}
          <Button size="small" type="link" onClick={() => { setHangDoiOpen(false); setStatusFilter("cho_duyet"); }}>Xem tất cả trong danh sách <ArrowRightOutlined /></Button>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          {tkLoading && !tk ? (
            <div className="py-10 text-center"><Spin /></div>
          ) : !(xemDaAn ? tk?.hang_doi_an : tk?.hang_doi)?.length ? (
            <Empty description={xemDaAn ? "Không có hồ sơ nào đang ẩn" : "Không có hồ sơ chờ duyệt"} image={Empty.PRESENTED_IMAGE_SIMPLE} className="py-6" />
          ) : (
            (xemDaAn ? tk.hang_doi_an : tk.hang_doi).map((q, i) => (
              <div key={q.id} role="button" tabIndex={0}
                onClick={() => { setHangDoiOpen(false); openPopup(q.id); }}
                onKeyDown={(e) => e.key === "Enter" && openPopup(q.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-left transition hover:bg-blue-50 ${i === 0 && !xemDaAn ? "border-2 border-blue-300 bg-blue-50/60 shadow-sm" : "border-b border-slate-100"}`}>
                <span className="w-6 shrink-0 text-right text-[13px] font-bold tabular-nums" style={{ color: "#2f6fe4" }}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-slate-800">{q.ho_ten}</span>
                <span className="w-12 shrink-0 text-center text-[13px] font-semibold text-slate-600">{q.hang || "-"}</span>
                <span className="flex w-[140px] shrink-0 justify-center">
                  <span className="max-w-full truncate rounded-full bg-indigo-50 px-2 py-0.5 text-[12.5px] font-medium text-indigo-700">{q.dau_moi || "TT"}</span>
                </span>
                <Tooltip title={`Khai lúc ${fmtDateTime(q.thoi_gian_khai)}`}>
                  <span className="flex w-[92px] shrink-0 items-center justify-end gap-1.5 whitespace-nowrap text-[14px] tabular-nums text-slate-700">
                    <ClockCircleOutlined /> {fmtWait(now.diff(dayjs(q.thoi_gian_khai), "second"))}
                  </span>
                </Tooltip>
                <Tooltip title={xemDaAn ? "Hiện lại trong hàng đợi" : "Ẩn khỏi hàng đợi (HV làm thủ tục trước, đến sau)"}>
                  <button type="button" onClick={(e) => { e.stopPropagation(); anHangDoi(q, !xemDaAn); }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[14px] text-slate-500 transition hover:border-blue-400 hover:text-blue-600">
                    {xemDaAn ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                  </button>
                </Tooltip>
              </div>
            ))
          )}
        </div>
      </Modal>
      <NopKeToanModal open={nopKtOpen} ids={checked} onClose={() => { setNopKtOpen(false); setChecked([]); refresh(); }} />
      <TraBoSungModal
        open={!!traId}
        onClose={() => setTraId(null)}
        loading={busy}
        thieu={traRow?.thieu_truong || []}
        onSubmit={async (lyDo) => {
          const ok = await act(() => traBoSungHoSo(traId, lyDo), "Đã trả hồ sơ yêu cầu bổ sung");
          if (ok) setTraId(null);
        }}
      />
    </div>
  );
}
