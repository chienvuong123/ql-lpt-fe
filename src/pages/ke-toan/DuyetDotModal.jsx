import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dropdown, Empty, Input, Modal, Pagination, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaClipboardList, FaClipboardUser, FaUsers, FaClock, FaCircleCheck, FaCubes, FaIdCard, FaPhone, FaRegCalendarDays,
  FaGraduationCap, FaFileInvoiceDollar, FaDownload, FaRegFileLines, FaPrint, FaCheck, FaLock, FaUser, FaXmark,
  FaMagnifyingGlass, FaFilter, FaChevronDown, FaAnglesLeft, FaAnglesRight, FaUserSlash,
} from "react-icons/fa6";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { getKtDot, getKtChiTietDot, getKtPhieuThuDot, getKtChiTiet, ktDuyetDot, ktDuyetBoHoc, errMsg } from "../../apis/apiTiepSinh";
import { chonCotExcel } from "../../components/chonCotExcel";
import { COT_GPLX_KSK, excelGplxKsk, fmtDate, fmtTien } from "../tiep-sinh/tiepSinhShared";
import { bienBanHtml } from "../tiep-sinh/bienBanNopKt";
import { tenKhoa, phieuThuDotHtml, phieuThuDotNhieuHtml, inHtml, maKeToan } from "./phieuThu";

// Bảng màu chung với màn Phòng Kế toán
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
};
const SHADOW = "0 4px 16px rgba(30,100,190,0.12)";
const HEAD = `linear-gradient(90deg, ${C.sidebar}, ${C.primary} 65%, ${C.light})`;
const LOC = [
  { key: "tat_ca", label: "Tất cả" },
  { key: "cho_duyet", label: "Chờ duyệt" },
  { key: "da_duyet", label: "Đã duyệt" },
];
const TAT_CA = "tat_ca";
// Gom các dòng theo đợt: [[dot, rows], ...]
const theoDot = (rows, dotMacDinh) => {
  const m = new Map();
  for (const r of rows) {
    const d = r._dot || dotMacDinh;
    if (!m.has(d.id)) m.set(d.id, [d, []]);
    m.get(d.id)[1].push(r);
  }
  return [...m.values()];
};
const fmtGio = (v) => (v ? dayjs(v).format("HH:mm - DD/MM/YYYY") : "—");
// Các khoản thu — kế toán tích khoản thu lần này; khoản chưa tích chuyển vào công nợ
const KHOAN = [
  { key: "hoc_phi", label: "Học phí" },
  { key: "phi_sk", label: "Phí SK" },
  { key: "phi_sh", label: "Phí SH" },
  { key: "phi_gplx", label: "Phí GPLX" },
  { key: "phi_khac", label: "Phí khác" },
];
const TAT_CA_KHOAN = KHOAN.map((k) => k.key);
const tenKhoan = (keys) => KHOAN.filter((k) => keys.includes(k.key)).map((k) => k.label).join(", ");
/** Số thu lần này / chuyển công nợ của 1 dòng chờ duyệt theo các khoản đang tích (null = chưa có giá) */
function tachThu(r, khoan) {
  if (r.so_tien === null || r.so_tien === undefined) return { thu: null, no: 0, khoanNo: [] };
  const no = r.con_no_khoan;
  if (!no) return { thu: r.so_tien, no: 0, khoanNo: [] };
  const thu = khoan.reduce((s, k) => s + (no[k] || 0), 0);
  const khoanNo = TAT_CA_KHOAN.filter((k) => !khoan.includes(k) && no[k] > 0);
  return { thu, no: khoanNo.reduce((s, k) => s + no[k], 0), khoanNo };
}
/** Khoản có trong phiếu (chi_tiet) */
const khoanPhieu = (ps) => TAT_CA_KHOAN.filter((k) => ps.some((p) => p.chi_tiet?.[k]));

function Stat({ icon, label, value, valueColor = C.title }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-white px-4 py-3" style={{ borderColor: C.border, boxShadow: SHADOW }}>
      {icon}
      <div className="min-w-0">
        <div className="text-[13px] font-medium" style={{ color: C.text }}>{label}</div>
        <div className="truncate text-[22px] font-extrabold leading-tight tabular-nums" style={{ color: valueColor }}>{value}</div>
      </div>
    </div>
  );
}

const tron = (bg, children) => (
  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[22px] text-white" style={{ background: bg, boxShadow: "0 4px 10px rgba(0,0,0,0.12)" }}>
    {children}
  </span>
);

function SecTitle({ icon, children }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[15px] font-bold" style={{ background: C.bg, color: C.title }}>
      <span className="text-[18px]" style={{ color: C.sidebar }}>{icon}</span> {children}
    </div>
  );
}

function Line({ label, children, color = C.title }) {
  return (
    <div className="grid grid-cols-[150px_1fr] items-baseline gap-2 px-3 py-[3px] text-[14px]">
      <span style={{ color: C.text }}>{label}</span>
      <span className="text-right font-bold" style={{ color }}>{children}</span>
    </div>
  );
}

/** Ảnh + thông tin học viên đang chọn trong đợt */
function ThongTin({ row, khoan }) {
  const { data } = useQuery({ queryKey: ["kt-hoc-vien", row?.id], queryFn: () => getKtChiTiet(row.id), enabled: !!row, staleTime: 30000 });
  const anh = row && data?.data?.id === row.id ? data.data.anh_chan_dung : null;
  if (!row) return <Empty className="py-10" image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chọn một học viên" />;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-4">
        {anh ? (
          <img src={anh} alt={row.ho_ten} className="h-[136px] w-[112px] shrink-0 rounded-xl object-cover" style={{ boxShadow: SHADOW }} />
        ) : (
          <span className="flex h-[136px] w-[112px] shrink-0 items-center justify-center rounded-xl text-5xl" style={{ background: C.bg, color: "#9cc3f5" }}><FaUser /></span>
        )}
        <div className="min-w-0 flex-1 pt-1">
          <div className="truncate text-[20px] font-bold" style={{ color: C.title }}>{row.ho_ten}</div>
          <span className="mb-2.5 mt-0.5 inline-block rounded-md px-2.5 py-0.5 text-[15px] font-bold" style={{ background: C.soft, color: C.sidebar }}>{row.ma_ho_so}</span>
          <div className="flex flex-col gap-1.5 text-[14px]" style={{ color: C.text }}>
            <span className="flex items-center gap-2"><FaRegCalendarDays className="shrink-0" style={{ color: C.sidebar }} />Ngày sinh: <b style={{ color: C.title }}>{fmtDate(row.ngay_sinh) || "—"}</b></span>
            <span className="flex items-center gap-2"><FaIdCard className="shrink-0" style={{ color: C.sidebar }} />CCCD: <b style={{ color: C.title }}>{row.cccd || "—"}</b></span>
            <span className="flex items-center gap-2"><FaPhone className="shrink-0" style={{ color: C.sidebar }} />SĐT: <b style={{ color: C.title }}>{row.dien_thoai || "—"}</b></span>
          </div>
        </div>
      </div>

      <div>
        <SecTitle icon={<FaGraduationCap />}>Thông tin đào tạo</SecTitle>
        <div className="pt-1">
          <div className="grid grid-cols-[150px_1fr] gap-2 px-3 py-[3px] text-[14px]"><span style={{ color: C.text }}>Hạng đăng ký:</span><b style={{ color: C.title }}>{row.hang || "—"}</b></div>
          <div className="grid grid-cols-[150px_1fr] gap-2 px-3 py-[3px] text-[14px]"><span style={{ color: C.text }}>Khóa học:</span><b style={{ color: C.title }}>{tenKhoa(row) || "—"}</b></div>
        </div>
      </div>

      <div>
        <SecTitle icon={<FaFileInvoiceDollar />}>Thông tin thu phí</SecTitle>
        <div className="pt-1">
          {row.nhap_tay !== null && row.nhap_tay !== undefined ? (
            <Line label="Học phí (tiếp sinh nhập tay):">{fmtTien(row.nhap_tay)}</Line>
          ) : (
            <>
              <Line label={row.ma_tinh_tien ? <>Học phí theo mã <b style={{ color: C.title }}>{row.ma_tinh_tien}</b>:</> : "Học phí theo bảng giá:"}>{row.gia_goc === null ? <span className="font-normal" style={{ color: C.sub }}>Chưa có giá</span> : fmtTien(row.gia_goc)}</Line>
              <Line label="Giảm trừ (nếu có):" color={C.success}>{fmtTien(row.giam_tru || 0)}</Line>
              {row.phi_kham > 0 && <Line label={row.ma_tinh_tien ? "TSSK · Phí sức khoẻ:" : "Phí khám sức khoẻ:"}>{fmtTien(row.phi_kham)}</Line>}
              {row.phi_sh > 0 && <Line label="Phí sát hạch:">{fmtTien(row.phi_sh)}</Line>}
              {row.phi_gplx > 0 && <Line label="Phí GPLX:">{fmtTien(row.phi_gplx)}</Line>}
              {row.phi_khac > 0 && <Line label={row.ma_tinh_tien ? "TSHS · Phí hồ sơ:" : "Phí khác:"}>{fmtTien(row.phi_khac)}</Line>}
            </>
          )}
          {row.duoc_chuyen > 0 && <Line label="Tiền HV khác chuyển sang:" color={C.success}>−{fmtTien(row.duoc_chuyen)}</Line>}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg px-3 py-2.5" style={{ background: C.bg }}>
          <span className="text-[16px] font-bold" style={{ color: C.title }}>Số tiền phải thu:</span>
          <span className="text-[20px] font-extrabold tabular-nums" style={{ color: C.primary }}>{row.so_tien === null ? "Chưa có giá" : fmtTien(row.so_tien)}</span>
        </div>
        {/* Chờ duyệt: thu lần này theo khoản đang tích / còn lại chuyển công nợ. Đã duyệt: đã thu / còn nợ */}
        {!row.bo_hoc && row.con_no_khoan && (() => {
          const cho = !row.kt_duyet_at;
          const t = cho ? tachThu(row, khoan) : null;
          const noKeys = cho ? t.khoanNo : TAT_CA_KHOAN.filter((k) => row.con_no_khoan[k] > 0);
          const tienNo = cho ? t.no : noKeys.reduce((s, k) => s + row.con_no_khoan[k], 0);
          const daThu = cho ? t.thu : row.da_thu || 0;
          const daKeys = cho ? khoan.filter((k) => row.con_no_khoan[k] > 0) : TAT_CA_KHOAN.filter((k) => row.da_thu_khoan?.[k] > 0);
          return (
            <div className="mt-1.5 flex flex-col gap-1 text-[14px]">
              <div className="flex items-start justify-between gap-2 rounded-lg bg-green-50 px-3 py-1.5">
                <span style={{ color: C.text }}>{cho ? "Thu lần này" : "Đã thu"}{daKeys.length ? <span className="text-[12.5px]" style={{ color: C.sub }}> ({tenKhoan(daKeys)})</span> : null}</span>
                <b className="whitespace-nowrap tabular-nums" style={{ color: C.success }}>{fmtTien(daThu)}</b>
              </div>
              {tienNo > 0 && (
                <div className="flex items-start justify-between gap-2 rounded-lg bg-orange-50 px-3 py-1.5">
                  <span style={{ color: C.text }}>{cho ? "Chuyển công nợ" : "Còn nợ"} <span className="text-[12.5px]" style={{ color: C.sub }}>({tenKhoan(noKeys)})</span></span>
                  <b className="whitespace-nowrap tabular-nums text-orange-600">{fmtTien(tienNo)}</b>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {row.bo_hoc && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13.5px] text-red-700">
          <div className="flex items-center gap-2 font-bold"><FaUserSlash /> Bỏ học{row.ly_do_bo_hoc ? ` - ${row.ly_do_bo_hoc}` : ""}</div>
          {row.bo_hoc_so_tien_cu ? <div className="mt-0.5">Học phí về 0 — số tiền trước đó: <b>{fmtTien(row.bo_hoc_so_tien_cu)}</b></div> : null}
          {row.chuyen_den_id ? (
            <div className="mt-0.5">Giữ lại để chuyển: <b>{fmtTien(row.chuyen_so_tien)}</b> sang <b>{row.chuyen_den_ten || `#${row.chuyen_den_id}`}</b>
              {row.kt_bo_hoc_at ? " — đã chuyển" : " — chuyển khi kế toán duyệt bỏ học"}</div>
          ) : null}
          {row.kt_bo_hoc_at ? (
            <div className="mt-0.5">
              Kế toán đã duyệt {fmtGio(row.kt_bo_hoc_at)}{row.kt_bo_hoc_nguoi ? ` bởi ${row.kt_bo_hoc_nguoi}` : ""}
              {row.kt_bo_hoc_ghi_chu && <div>Ghi chú KT: <b>{row.kt_bo_hoc_ghi_chu}</b></div>}
            </div>
          ) : row.bao_bo_hoc ? <div className="mt-0.5">Chờ kế toán duyệt bỏ học</div> : null}
        </div>
      )}
      {row.kt_duyet_at && (
        <div className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-[13px]" style={{ color: C.success }}>
          <FaLock /> Đã duyệt {fmtGio(row.kt_duyet_at)}{row.kt_nguoi_duyet ? ` bởi ${row.kt_nguoi_duyet}` : ""} — dữ liệu đã khoá
        </div>
      )}
    </div>
  );
}

function NutVien({ icon, children, ...rest }) {
  return (
    <button type="button" {...rest}
      className="flex h-12 items-center gap-2.5 rounded-xl border-2 bg-white px-5 text-[16px] font-bold transition hover:bg-[#F5F9FF] disabled:cursor-not-allowed disabled:opacity-50"
      style={{ borderColor: "#9cc3f5", color: C.sidebar, boxShadow: SHADOW }}>
      <span className="text-[18px]">{icon}</span> {children}
    </button>
  );
}

/**
 * Duyệt danh sách thu học phí từ Phòng Tiếp sinh (theo đợt gửi).
 * Duyệt thu = chốt số tiền, lập + in phiếu thu, khoá dữ liệu hồ sơ bên tiếp sinh.
 */
/** nguon: "tiep_sinh" | "dao_tao" — chỉ hiện đợt do bên đó gửi (nút Tiếp sinh / Đào tạo ở màn Kế toán) */
/** loai = moto | oto: màn Kế toán Mô-tô / Ô-tô chỉ hiện học viên của loại xe đó trong các đợt */
export default function DuyetDotModal({ open, onClose, onChanged, nguon = "tiep_sinh", loai }) {
  const tenBen = nguon === "dao_tao" ? "Phòng Đào tạo" : "Phòng Tiếp sinh";
  const qc = useQueryClient();
  const [dotId, setDotId] = useState(null);
  const [search, setSearch] = useState("");
  // Mặc định ẩn học viên đã duyệt (chỉ hiện chờ duyệt); xem phiếu thu đã thu ở tab "Phiếu thu đã thu"
  const [loc, setLoc] = useState("cho_duyet");
  const [view, setView] = useState("hv"); // hv | phieu
  const [checked, setChecked] = useState([]);
  const [chonPhieu, setChonPhieu] = useState([]); // số phiếu đang tick ở tab "Phiếu thu đã thu"
  const [selectedId, setSelectedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [xemDot, setXemDot] = useState(false);
  const [page, setPage] = useState({ page: 1, limit: 10 });
  const [khoanThu, setKhoanThu] = useState(TAT_CA_KHOAN);
  const doiKhoan = (k) => setKhoanThu((cu) => {
    const moi = cu.includes(k) ? cu.filter((x) => x !== k) : [...cu, k];
    if (!moi.length) {
      message.warning("Phải tích ít nhất 1 khoản thu");
      return cu;
    }
    return TAT_CA_KHOAN.filter((x) => moi.includes(x));
  });

  const { data: dsRes, isLoading: dsLoading } = useQuery({ queryKey: ["kt-dot", loai], queryFn: () => getKtDot({ loai }), enabled: open, staleTime: 0 });
  const dots = useMemo(() => (dsRes?.data || []).filter((d) => (d.nguon || "tiep_sinh") === nguon), [dsRes, nguon]);
  useEffect(() => {
    if (!open) return;
    setSearch("");
    setLoc("cho_duyet");
    setKhoanThu(TAT_CA_KHOAN);
  }, [open]);
  // Nhiều đợt còn chờ duyệt -> mặc định gộp "Tất cả đợt chờ duyệt" (khớp số trên nút Tiếp sinh)
  const dotCho = useMemo(() => dots.filter((d) => d.cho_duyet > 0), [dots]);
  const coTatCa = dotCho.length > 1;
  useEffect(() => {
    if (!open || !dots.length) return;
    if (dotId === TAT_CA ? !coTatCa : !dots.some((d) => d.id === dotId)) setDotId(coTatCa ? TAT_CA : dots[0].id);
  }, [open, dots, dotId, coTatCa]);

  const { data: ctRes, isFetching } = useQuery({
    queryKey: ["kt-dot", loai, dotId, dotId === TAT_CA ? dotCho.map((d) => d.id).join(",") : ""],
    queryFn: async () => {
      if (dotId !== TAT_CA) return getKtChiTietDot(dotId, { loai });
      // Gộp các đợt còn chờ duyệt; mỗi dòng nhớ đợt của nó để duyệt / in phiếu theo đúng đợt
      const ds = await Promise.all(dotCho.map((d) => getKtChiTietDot(d.id, { loai })));
      const data = [];
      for (const r of ds) for (const x of r.data.data) data.push({ ...x, _dot: r.data.dot });
      return {
        data: {
          dot: {
            id: TAT_CA, ma_dot: `Tất cả đợt chờ duyệt (${ds.length})`, tu_ngay: null, den_ngay: null, ghi_chu: null,
            nguoi: [...new Set(ds.map((r) => r.data.dot.nguoi).filter(Boolean))].join(", "),
            created_at: ds.map((r) => r.data.dot.created_at).sort().pop(),
          },
          data,
          tong_hv: data.length,
          cho_duyet: ds.reduce((t, r) => t + r.data.cho_duyet, 0),
          da_duyet: ds.reduce((t, r) => t + r.data.da_duyet, 0),
          tong_tien: ds.reduce((t, r) => t + r.data.tong_tien, 0),
        },
      };
    },
    enabled: open && !!dotId && (dotId !== TAT_CA || dotCho.length > 0),
    staleTime: 0,
  });
  const ct = ctRes?.data?.dot?.id === dotId ? ctRes.data : null;
  const dotCua = (r) => r?._dot || ct?.dot;
  const all = useMemo(() => ct?.data || [], [ct]);

  // Phiếu thu đã thu của MỌI đợt (cùng bên gửi) — chọn in / xuất lại không phụ thuộc đợt đang xem
  // (trước đây chỉ lấy phiếu của đợt đang chọn; đợt mặc định là đợt chờ duyệt chưa có phiếu -> bảng trống, không tick được)
  const { data: phRes, isFetching: phFetching } = useQuery({
    queryKey: ["kt-dot", "phieu-thu", nguon, loai],
    queryFn: () => getKtPhieuThuDot({ nguon, loai }),
    enabled: open,
    staleTime: 0,
  });
  const allPhieu = useMemo(() => phRes?.data?.data || [], [phRes]);
  // gom theo số phiếu (1 lần duyệt = 1 phiếu chung cho nhiều HV)
  const dsPhieu = useMemo(() => {
    const nhom = new Map();
    for (const r of allPhieu) {
      for (const p of r.phieu_thu || []) {
        const g = nhom.get(p.so_phieu) || { so_phieu: p.so_phieu, created_at: p.created_at, nguoi_thu: p.nguoi_thu, so_tien: 0, ho_so: [], _p: [] };
        g.so_tien += p.so_tien;
        g.ho_so.push({ ...r, so_tien_thu: p.so_tien });
        g._p.push(p);
        nhom.set(p.so_phieu, g);
      }
    }
    return [...nhom.values()]
      .map(({ _p, ...g }) => ({ ...g, khoan: khoanPhieu(_p).map((k) => KHOAN.find((x) => x.key === k).label) }))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }, [allPhieu]);
  // Đổi đợt / dữ liệu mới -> bỏ các phiếu đã tick không còn
  useEffect(() => {
    setChonPhieu((cu) => cu.filter((so) => dsPhieu.some((p) => p.so_phieu === so)));
  }, [dsPhieu]);
  const phieuDaChon = dsPhieu.filter((p) => chonPhieu.includes(p.so_phieu));
  // Học viên bỏ học kế toán đã duyệt (lưu lại như phiếu thu)
  const dsBoHoc = useMemo(
    () => all.filter((r) => r.kt_bo_hoc_at).sort((a, b) => String(b.kt_bo_hoc_at).localeCompare(String(a.kt_bo_hoc_at))),
    [all],
  );
  // Đổi đợt: còn HV chờ duyệt -> danh sách chờ duyệt; duyệt xong hết -> danh mục phiếu thu (hoặc bỏ học)
  const ctDotId = ct?.dot?.id;
  const ctCho = ct?.cho_duyet;
  useEffect(() => {
    if (ctDotId) setView(ctCho ? "hv" : !dsPhieu.length && dsBoHoc.length ? "bo_hoc" : "phieu");
  }, [ctDotId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mặc định tick các học viên chờ duyệt — chỉ khi đổi đợt; dữ liệu tự tải lại thì GIỮ lựa chọn đang tick
  // (trước đây mỗi lần tải lại bị reset nên không tick được học viên đã duyệt để in / xuất lại)
  useEffect(() => {
    setChecked(all.filter((r) => !r.xong).map((r) => r.id));
  }, [ctDotId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setChecked((cu) => cu.filter((id) => all.some((r) => r.id === id)));
    setSelectedId((id) => (all.some((r) => r.id === id) ? id : all[0]?.id ?? null));
  }, [all]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (r) =>
        (loc === "tat_ca" || (loc === "da_duyet") === !!r.xong) &&
        (!q || [r.ho_ten, r.cccd, r.ma_ho_so].some((v) => String(v || "").toLowerCase().includes(q))),
    );
  }, [all, search, loc]);
  // Đổi đợt / lọc / tìm -> về trang 1
  useEffect(() => { setPage((p) => ({ ...p, page: 1 })); }, [dotId, search, loc]);
  const soTrang = Math.max(1, Math.ceil(rows.length / page.limit));
  const trang = Math.min(page.page, soTrang);
  const rowsTrang = rows.slice((trang - 1) * page.limit, trang * page.limit);

  const selected = all.find((r) => r.id === selectedId) || null;
  const chon = all.filter((r) => checked.includes(r.id));
  // chờ duyệt thu (HV thường) / chờ duyệt bỏ học (tiếp sinh báo bỏ học ở đợt này)
  const chonChoDuyet = chon.filter((r) => !r.xong && !r.bao_bo_hoc);
  const chonBoHoc = chon.filter((r) => !r.xong && r.bao_bo_hoc);
  const chonDaDuyet = chon.filter((r) => r.kt_duyet_at);

  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["kt-dot"] });
    onChanged?.();
  };

  const duyet = () => {
    if (!chonChoDuyet.length) return message.warning("Chọn học viên chờ duyệt");
    const tong = chonChoDuyet.reduce((s, r) => s + (tachThu(r, khoanThu).thu || 0), 0);
    const no = chonChoDuyet.reduce((s, r) => s + tachThu(r, khoanThu).no, 0);
    const soNo = chonChoDuyet.filter((r) => tachThu(r, khoanThu).no > 0).length;
    Modal.confirm({
      title: `Duyệt thu ${chonChoDuyet.length} học viên?`,
      width: 500,
      content: (
        <div>
          <div>Khoản thu: <b>{tenKhoan(khoanThu)}</b></div>
          <div>Thu lần này: <b style={{ color: C.success }}>{fmtTien(tong)}</b></div>
          {no > 0 && <div>Chuyển công nợ: <b className="text-orange-600">{fmtTien(no)}</b> ({soNo} học viên — khoản chưa tích)</div>}
          <div className="mt-1 text-slate-600">Hệ thống lập phiếu thu, in phiếu và <b>khoá dữ liệu</b> các hồ sơ này — tiếp sinh không sửa được nữa.</div>
        </div>
      ),
      okText: "Duyệt thu & In phiếu",
      onOk: async () => {
        setSaving(true);
        try {
          // mỗi đợt duyệt riêng (mỗi đợt 1 phiếu thu chung)
          const phieu = [];
          let soHv = 0;
          for (const [d, ds] of theoDot(chonChoDuyet, ct.dot)) {
            const r = await ktDuyetDot(d.id, ds.map((x) => x.id), khoanThu);
            soHv += r.data.vua_duyet.length;
            if (r.data.phieu_chung) phieu.push({ phieu: r.data.phieu_chung, dot: r.data.dot });
          }
          message.success(`Đã duyệt thu ${soHv} học viên${phieu.length ? ` — phiếu thu ${phieu.map((x) => x.phieu.so_phieu).join(", ")}` : ""}${no > 0 ? ` — ${fmtTien(no)} chuyển công nợ` : ""}`);
          if (phieu.length === 1) inHtml(phieuThuDotHtml(phieu[0].phieu, phieu[0].dot));
          else if (phieu.length > 1) inHtml(phieuThuDotNhieuHtml(phieu));
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Duyệt thu thất bại"));
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const duyetBoHoc = () => {
    if (!chonBoHoc.length) return message.warning("Chọn học viên bỏ học chờ duyệt");
    let gc = "";
    Modal.confirm({
      title: `Duyệt ${chonBoHoc.length} học viên bỏ học?`,
      width: 520,
      content: (
        <div>
          <div className="mb-1">{chonBoHoc.map((r) => `${r.ho_ten} (${r.ma_ho_so})`).join(", ")}</div>
          <div className="mb-2 text-slate-600">Sau khi duyệt, học phí của các học viên này về <b>0</b> (vẫn lưu số tiền cũ đã nộp).</div>
          {chonBoHoc.some((r) => r.chuyen_den_id) && (
            <div className="mb-2 rounded-lg bg-blue-50 px-3 py-2 text-[13px] text-blue-800">
              <div className="font-semibold">Xác nhận chuyển học phí:</div>
              {chonBoHoc.filter((r) => r.chuyen_den_id).map((r) => (
                <div key={r.id}>{r.ho_ten} → <b>{r.chuyen_den_ten}</b>: {fmtTien(r.chuyen_so_tien)}</div>
              ))}
            </div>
          )}
          <div className="mb-1 font-semibold">Ghi chú của kế toán</div>
          <Input.TextArea rows={3} maxLength={500} placeholder="VD: đã hoàn tiền cho HV / giữ tiền chuyển HV khác..."
            onChange={(e) => { gc = e.target.value; }} />
        </div>
      ),
      okText: "Duyệt bỏ học",
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true);
        try {
          for (const [d, ds] of theoDot(chonBoHoc, ct.dot)) await ktDuyetBoHoc(d.id, ds.map((x) => x.id), gc.trim());
          message.success(`Đã duyệt ${chonBoHoc.length} học viên bỏ học`);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Duyệt bỏ học thất bại"));
        } finally {
          setSaving(false);
        }
      },
    });
  };

  // In lại phiếu của học viên đã duyệt (đang tick; không tick ai thì cả đợt)
  const inLai = () => {
    // Tab "Phiếu thu đã thu": in các phiếu đang tick (không tick thì tất cả)
    if (view === "phieu") {
      const list = phieuDaChon.length ? phieuDaChon : dsPhieu;
      if (!list.length) return message.info("Chưa có phiếu thu đã duyệt để in");
      return inHtml(phieuThuDotNhieuHtml(list.map((phieu) => ({ phieu, dot: dotCua(phieu.ho_so[0]) }))));
    }
    const ds = (chonDaDuyet.length ? chonDaDuyet : all.filter((r) => r.kt_duyet_at)).filter((r) => r.phieu_thu?.length);
    if (!ds.length) return message.info("Chưa có phiếu thu đã duyệt để in");
    // Gom theo số phiếu: mỗi lần duyệt = 1 phiếu chung cho nhiều hồ sơ
    const nhom = new Map();
    for (const r of ds) {
      for (const p of r.phieu_thu) {
        const g = nhom.get(p.so_phieu) || { so_phieu: p.so_phieu, created_at: p.created_at, nguoi_thu: p.nguoi_thu, so_tien: 0, ho_so: [], _p: [] };
        g.so_tien += p.so_tien;
        g.ho_so.push({ ...r, so_tien_thu: p.so_tien });
        g._p.push(p);
        nhom.set(p.so_phieu, g);
      }
    }
    const list = [...nhom.values()]
      .map(({ _p, ...g }) => ({ ...g, khoan: khoanPhieu(_p).map((k) => KHOAN.find((x) => x.key === k).label) }))
      .sort((a, b) => a.so_phieu.localeCompare(b.so_phieu));
    inHtml(phieuThuDotNhieuHtml(list.map((phieu) => ({ phieu, dot: dotCua(phieu.ho_so[0]) }))));
  };

  const xuatExcel = async () => {
    const tabPhieu = view === "phieu";
    // Tab "Phiếu thu đã thu": xuất học viên thuộc các phiếu đang tick (không tick = mọi phiếu đã thu)
    const nguonXuat = tabPhieu
      ? phieuDaChon.length ? allPhieu.filter((r) => (r.phieu_thu || []).some((p) => chonPhieu.includes(p.so_phieu))) : allPhieu
      : chon.length ? chon : all;
    if (!nguonXuat.length) return message.info("Không có dữ liệu để xuất");
    const nhieuDot = tabPhieu || dotId === TAT_CA;
    const tatCa = nguonXuat.map((r, i) => ({
      STT: i + 1,
      ...(nhieuDot ? { "Đợt gửi": dotCua(r)?.ma_dot || "" } : {}),
      "Mã hồ sơ": r.ma_ho_so,
      "Họ và tên": r.ho_ten,
      "Ngày sinh": fmtDate(r.ngay_sinh),
      CCCD: r.cccd || "",
      "Mã kế toán": maKeToan(r),
      "Điện thoại": r.dien_thoai || "",
      "Địa chỉ": r.dia_chi || "",
      Hạng: r.hang || "",
      ...excelGplxKsk(r),
      "Khoá học": tenKhoa(r),
      "Mã tính tiền": r.ma_tinh_tien || "",
      "Học phí theo bảng giá": r.gia_goc ?? "",
      "Giảm trừ": r.giam_tru || 0,
      "Phí SK": r.phi_kham || 0,
      "Phí SH": r.phi_sh || 0,
      "Phí GPLX": r.phi_gplx || 0,
      "Phí khác": r.phi_khac || 0,
      "Phải thu": r.so_tien ?? "",
      "Đã thu / Thu lần này": r.kt_duyet_at ? r.da_thu || 0 : tachThu(r, khoanThu).thu ?? "",
      "Công nợ": r.kt_duyet_at ? TAT_CA_KHOAN.reduce((t, k) => t + (r.con_no_khoan?.[k] || 0), 0) : tachThu(r, khoanThu).no,
      "Trạng thái": r.kt_bo_hoc_at ? "Đã duyệt bỏ học" : r.bao_bo_hoc ? "Bỏ học - chờ duyệt" : r.kt_duyet_at ? "Đã duyệt" : "Chờ duyệt",
      "Thời gian duyệt": r.kt_bo_hoc_at || r.kt_duyet_at ? dayjs(r.kt_bo_hoc_at || r.kt_duyet_at).format("HH:mm DD/MM/YYYY") : "",
      "Số phiếu thu": (r.phieu_thu || []).map((p) => p.so_phieu).join(", "),
      "Lý do bỏ học": r.bo_hoc ? r.ly_do_bo_hoc || "" : "",
      "Số tiền trước bỏ học": r.bo_hoc ? r.bo_hoc_so_tien_cu ?? "" : "",
      "Chuyển học phí cho": r.chuyen_den_id ? `${r.chuyen_den_ten || ""} (${r.chuyen_so_tien || 0})` : "",
      "Người duyệt bỏ học": r.kt_bo_hoc_nguoi || "",
      "Ghi chú KT": r.kt_bo_hoc_ghi_chu || "",
    }));
    // admin: chọn cột xuất (lưu lựa chọn cho lần sau)
    const data = await chonCotExcel(tatCa, "ke-toan-dot");
    if (!data) return;
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = Object.keys(data[0]).map((k) => ({ wch: Math.min(40, Math.max(k.length + 2, ...data.map((d) => String(d[k] ?? "").length + 1))) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Dot gui");
    XLSX.writeFile(wb, `${tabPhieu ? `phieu-thu-da-thu-${dayjs().format("YYYYMMDD-HHmm")}` : dotId === TAT_CA ? "cac-dot-cho-duyet" : ct.dot.ma_dot}.xlsx`);
  };

  const columns = [
    { title: "STT", width: 56, align: "center", render: (_, __, i) => (trang - 1) * page.limit + i + 1 },
    ...(dotId === TAT_CA ? [{ title: "Đợt gửi", width: 150, render: (_, r) => <span className="whitespace-nowrap text-[13px]" style={{ color: C.sub }}>{dotCua(r)?.ma_dot}</span> }] : []),
    { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
    { title: "Họ và tên", dataIndex: "ho_ten", width: 170, ellipsis: true },
    { title: "Hạng", dataIndex: "hang", width: 64, align: "center" },
    ...COT_GPLX_KSK.map((c) => ({ ...c, dataIndex: c.key, xuat: undefined })),
    { title: "Khóa học", width: 110, render: (_, r) => tenKhoa(r) },
    { title: "Phải thu", dataIndex: "so_tien", width: 120, align: "right", render: (v, r) => (r.bo_hoc ? (
      <div className="whitespace-nowrap leading-tight">0 đ{r.bo_hoc_so_tien_cu ? <div className="text-[11px] line-through" style={{ color: C.sub }}>{fmtTien(r.bo_hoc_so_tien_cu)}</div> : null}</div>
    ) : v === null ? <span style={{ color: C.sub }}>Chưa có giá</span> : <span className="whitespace-nowrap">{fmtTien(v)}</span>) },
    {
      title: "Thu / Công nợ", width: 140, align: "right",
      render: (_, r) => {
        if (r.bo_hoc || r.so_tien === null) return <span style={{ color: C.sub }}>—</span>;
        const thu = r.kt_duyet_at ? r.da_thu || 0 : tachThu(r, khoanThu).thu;
        const no = r.kt_duyet_at ? TAT_CA_KHOAN.reduce((t, k) => t + (r.con_no_khoan?.[k] || 0), 0) : tachThu(r, khoanThu).no;
        return (
          <div className="whitespace-nowrap leading-tight">
            <b style={{ color: C.success }}>{fmtTien(thu)}</b>
            {no > 0 && <div className="text-[12px] font-semibold text-orange-600">nợ {fmtTien(no)}</div>}
          </div>
        );
      },
    },
    {
      title: "Trạng thái", width: 130, align: "center",
      render: (_, r) =>
        r.bao_bo_hoc ? (
          <Tooltip title={r.ly_do_bo_hoc ? `Bỏ học - ${r.ly_do_bo_hoc}` : "Bỏ học"}>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-red-100 px-2.5 py-1 text-[13px] font-semibold text-red-600">
              <FaUserSlash /> {r.kt_bo_hoc_at ? "Đã duyệt bỏ học" : "Bỏ học - chờ duyệt"}
            </span>
          </Tooltip>
        ) : r.bo_hoc ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-red-100 px-2.5 py-1 text-[13px] font-semibold text-red-600"><FaUserSlash /> Bỏ học</span>
        ) : r.kt_duyet_at ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#DCF5E5", color: C.success }}><FaCircleCheck /> Đã duyệt</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-semibold" style={{ background: "#FFF1DC", color: "#E8730C" }}><FaClock /> Chờ duyệt</span>
        ),
    },
  ];

  const navBtn = "flex h-8 w-8 items-center justify-center rounded-md border bg-white text-[12px] transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1500px, 96vw)" style={{ top: 16 }} destroyOnHidden
      styles={{ container: { padding: 0, overflow: "hidden", borderRadius: 24 }, content: { padding: 0 }, body: { padding: 0 } }}>
      {/* Tiêu đề */}
      <div className="flex items-center gap-4 px-6 py-4 text-white" style={{ background: `linear-gradient(110deg, ${C.sidebar}, ${C.primary} 55%, #5aa8ff)` }}>
        <span className="flex h-12 w-12 items-center justify-center rounded-xl text-[26px]" style={{ background: "rgba(255,255,255,0.2)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)" }}>
          <FaClipboardList />
        </span>
        <span className="flex-1 text-[24px] font-bold">Duyệt danh sách thu học phí từ {tenBen}</span>
        <button type="button" onClick={onClose} aria-label="Đóng" title="Đóng"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[20px] transition hover:bg-blue-50" style={{ color: C.primary }}>
          <FaXmark />
        </button>
      </div>

      <div className="flex flex-col gap-4 p-5" style={{ background: C.bg2 }}>
        {dsLoading ? (
          <div className="py-16 text-center"><Spin /></div>
        ) : !dots.length ? (
          <Empty className="py-16" description={`Chưa có đợt gửi nào từ ${tenBen}`} />
        ) : (
          <>
            {/* Đợt gửi + số liệu */}
            <div className="grid gap-3 xl:grid-cols-[minmax(480px,2.4fr)_repeat(3,minmax(0,0.8fr))_minmax(0,1.25fr)]">
              <div className="flex items-center gap-4 rounded-2xl border bg-white px-4 py-3" style={{ borderColor: C.border, boxShadow: SHADOW }}>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-[28px] text-white"
                  style={{ background: "linear-gradient(160deg, #3fd3e6, #0ea5c6)", boxShadow: "0 6px 14px rgba(14,165,198,0.3)" }}>
                  <FaClipboardUser />
                </span>
                <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 text-[14px] md:grid-cols-[auto_minmax(0,1fr)]" style={{ color: C.text }}>
                  <div className="flex min-w-0 items-center gap-1">
                    <span className="whitespace-nowrap text-[17px] font-bold" style={{ color: C.title }}>Đợt gửi:</span>
                    <Select variant="borderless" value={dotId} onChange={setDotId} popupMatchSelectWidth={false}
                      className="min-w-[170px]"
                      labelRender={(o) => <span className="text-[17px] font-extrabold" style={{ color: C.title }}>{o.label}</span>}
                      style={{ color: C.title }}
                      options={[
                        ...(coTatCa ? [{
                          value: TAT_CA,
                          label: `Tất cả đợt chờ duyệt (${dotCho.length})`,
                          hint: `(${dotCho.reduce((t, d) => t + d.cho_duyet, 0)} chờ duyệt)`,
                          cho: 1,
                        }] : []),
                        ...dots.map((d) => ({
                          value: d.id,
                          label: d.ma_dot,
                          nguon: d.nguon,
                          hint: d.cho_duyet ? `(${d.cho_duyet} chờ duyệt)` : "(đã duyệt xong)",
                          cho: d.cho_duyet,
                        })),
                      ]}
                      optionRender={(o) => (
                        <span className="font-bold" style={{ color: C.title }}>
                          {o.data.label}{" "}
                          <span className={`text-[12px] font-normal ${o.data.cho ? "text-orange-600" : "text-green-700"}`}>{o.data.hint}</span>
                        </span>
                      )} />
                  </div>
                  <span className="truncate">Thời gian gửi: <b style={{ color: C.title }}>{fmtGio(ct?.dot.created_at)}</b></span>
                  <span className="truncate">Người gửi: <b style={{ color: C.title }}>{ct?.dot.nguoi || "—"}</b> ({nguon === "dao_tao" ? "Đào tạo" : "Tiếp sinh"})</span>
                  <span className="truncate" title={ct?.dot.ghi_chu || ""}>Ghi chú: <b style={{ color: C.title }}>{ct?.dot.ghi_chu || "—"}</b></span>
                </div>
              </div>
              <Stat icon={<FaUsers className="shrink-0 text-[34px]" style={{ color: C.primary }} />} label="Tổng học viên" value={ct?.tong_hv ?? 0} />
              <Stat icon={tron("linear-gradient(160deg,#ffb347,#f59e0b)", <FaClock />)} label="Chờ duyệt" value={ct?.cho_duyet ?? 0} />
              <Stat icon={tron("linear-gradient(160deg,#3ddc84,#16a34a)", <FaCheck />)} label="Đã duyệt" value={ct?.da_duyet ?? 0} />
              <Stat icon={tron("linear-gradient(160deg,#b98cff,#873FF0)", <FaCubes />)} label="Tổng tiền" value={fmtTien(ct?.tong_tien ?? 0)} />
            </div>

            {/* Danh sách + thông tin học viên */}
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
              <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
                <div className="flex flex-wrap items-center gap-3 p-3 pb-0">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 rounded-xl px-4 py-2 text-white" style={{ background: HEAD }}>
                    <div className="mr-auto flex items-center gap-1.5">
                      {[
                        { k: "hv", icon: <FaClipboardList />, label: loc === "cho_duyet" ? `Chờ duyệt (${ct?.cho_duyet ?? 0})` : `Danh sách học viên (${rows.length})` },
                        { k: "phieu", icon: <FaFileInvoiceDollar />, label: `Phiếu thu đã thu (${dsPhieu.length})` },
                        ...(dsBoHoc.length || view === "bo_hoc" ? [{ k: "bo_hoc", icon: <FaUserSlash />, label: `Bỏ học đã duyệt (${dsBoHoc.length})` }] : []),
                      ].map((t) => (
                        <button key={t.k} type="button" onClick={() => setView(t.k)}
                          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-[15.5px] font-bold transition"
                          style={view === t.k ? { background: "#fff", color: C.sidebar } : { color: "#fff", background: "rgba(255,255,255,0.12)" }}>
                          {t.icon} {t.label}
                        </button>
                      ))}
                    </div>
                    {view === "hv" && <Input allowClear prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} placeholder="Tìm theo họ tên, CCCD, mã hồ sơ..."
                      value={search} onChange={(e) => setSearch(e.target.value)} className="!h-9 !rounded-lg" style={{ width: 300 }} />}
                  </div>
                  {view === "hv" && <Dropdown trigger={["click"]} menu={{ selectable: true, selectedKeys: [loc], items: LOC.map((l) => ({ key: l.key, label: l.label })), onClick: (e) => setLoc(e.key) }}>
                    <button type="button" className="flex h-[52px] items-center gap-2.5 rounded-xl border bg-white px-4 text-[15px] font-bold transition hover:border-blue-400"
                      style={{ borderColor: C.border, color: C.sidebar }}>
                      <FaFilter /> {LOC.find((l) => l.key === loc).label} <FaChevronDown className="text-[12px]" />
                    </button>
                  </Dropdown>}
                </div>
                {view === "bo_hoc" ? (
                  <div className="p-3">
                    <Table rowKey="id" size="small" dataSource={dsBoHoc} loading={isFetching} scroll={{ x: 1150 }}
                      pagination={dsBoHoc.length > 10 ? { pageSize: 10, size: "small", showSizeChanger: false } : false}
                      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Đợt này chưa có học viên bỏ học được duyệt" /> }}
                      onRow={(r) => ({ onClick: () => setSelectedId(r.id), className: "cursor-pointer" })}
                      rowClassName={(r) => (r.id === selectedId ? "[&>td]:!bg-[#EAF3FF]" : "[&>td]:!bg-red-50")}
                      columns={[
                        { title: "STT", width: 56, align: "center", render: (_, __, i) => i + 1 },
                        ...(dotId === TAT_CA ? [{ title: "Đợt gửi", width: 150, render: (_, r) => <span className="whitespace-nowrap text-[13px]">{dotCua(r)?.ma_dot}</span> }] : []),
                        { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
                        { title: "Họ và tên", dataIndex: "ho_ten", width: 170, ellipsis: true },
                        { title: "Lý do bỏ học", dataIndex: "ly_do_bo_hoc", width: 200, ellipsis: true, render: (v) => <span className="text-red-600">{v || "—"}</span> },
                        { title: "Số tiền trước đó", dataIndex: "bo_hoc_so_tien_cu", width: 140, align: "right", render: (v) => <b className="whitespace-nowrap text-red-600">{fmtTien(v || 0)}</b> },
                        { title: "Chuyển học phí cho", dataIndex: "chuyen_den_ten", width: 220, ellipsis: true,
                          render: (v, r) => (r.chuyen_den_id ? <span className="whitespace-nowrap">{v} · <b>{fmtTien(r.chuyen_so_tien)}</b></span> : "—") },
                        { title: "Thời gian duyệt", dataIndex: "kt_bo_hoc_at", width: 160, render: (v) => <span className="whitespace-nowrap">{fmtGio(v)}</span> },
                        { title: "Người duyệt", dataIndex: "kt_bo_hoc_nguoi", width: 160, ellipsis: true, render: (v) => v || "—" },
                        { title: "Ghi chú KT", dataIndex: "kt_bo_hoc_ghi_chu", width: 220, ellipsis: true, render: (v) => v || "—" },
                      ]}
                      summary={() => dsBoHoc.length > 0 && (
                        <Table.Summary.Row>
                          <Table.Summary.Cell index={0} colSpan={dotId === TAT_CA ? 5 : 4} align="right"><b>Tổng số tiền trước đó</b></Table.Summary.Cell>
                          <Table.Summary.Cell index={1} align="right"><b className="text-red-600">{fmtTien(dsBoHoc.reduce((t, r) => t + (r.bo_hoc_so_tien_cu || 0), 0))}</b></Table.Summary.Cell>
                          <Table.Summary.Cell index={2} colSpan={3} />
                        </Table.Summary.Row>
                      )} />
                  </div>
                ) : view === "phieu" ? (
                  <div className="p-3">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-[14px]" style={{ color: C.title }}>
                      <span>Đã chọn <b>{phieuDaChon.length}</b> / {dsPhieu.length} phiếu{phieuDaChon.length > 0 && <> — <b style={{ color: C.success }}>{fmtTien(phieuDaChon.reduce((t, p) => t + p.so_tien, 0))}</b></>}</span>
                      <span className="text-slate-500">· Tick phiếu rồi bấm “In phiếu thu” / “Xuất Excel” bên dưới để in / xuất lại (không tick = tất cả) · gồm phiếu của mọi đợt</span>
                      {phieuDaChon.length > 0 && <button type="button" className="ml-auto text-blue-600 hover:underline" onClick={() => setChonPhieu([])}>Bỏ chọn</button>}
                    </div>
                    <Table rowKey="so_phieu" size="small" dataSource={dsPhieu} loading={phFetching && !allPhieu.length} scroll={{ x: 760 }}
                      rowSelection={{ selectedRowKeys: chonPhieu, onChange: (keys) => setChonPhieu(keys), columnWidth: 44, preserveSelectedRowKeys: true }}
                      pagination={dsPhieu.length > 10 ? { pageSize: 10, size: "small", showSizeChanger: false } : false}
                      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Đợt này chưa có phiếu thu" /> }}
                      columns={[
                        { title: "STT", width: 56, align: "center", render: (_, __, i) => i + 1 },
                        { title: "Số phiếu", dataIndex: "so_phieu", width: 140, render: (v) => <b style={{ color: C.title }}>{v}</b> },
                        { title: "Thời gian thu", dataIndex: "created_at", width: 160, render: (v) => <span className="whitespace-nowrap">{fmtGio(v)}</span> },
                        { title: "Người thu", dataIndex: "nguoi_thu", width: 170, ellipsis: true, render: (v) => v || "—" },
                        { title: "Học viên", width: 220, ellipsis: { showTitle: false },
                          render: (_, p) => (
                            <Tooltip title={p.ho_so.map((h) => `${h.ho_ten} (${h.ma_ho_so})`).join(", ")}>
                              <span>{p.ho_so.length} HV — {p.ho_so.map((h) => h.ho_ten).join(", ")}</span>
                            </Tooltip>
                          ) },
                        { title: "Số tiền", dataIndex: "so_tien", width: 130, align: "right", render: (v) => <b className="whitespace-nowrap" style={{ color: C.success }}>{fmtTien(v)}</b> },
                        { title: "", width: 70, align: "center",
                          render: (_, p) => (
                            <Tooltip title="In phiếu thu">
                              <button type="button" onClick={() => inHtml(phieuThuDotNhieuHtml([{ phieu: p, dot: dotCua(p.ho_so[0]) }]))}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition hover:brightness-110"
                                style={{ background: C.primary, color: "#fff" }}><FaPrint /></button>
                            </Tooltip>
                          ) },
                      ]}
                      summary={() => dsPhieu.length > 0 && (
                        <Table.Summary.Row>
                          <Table.Summary.Cell index={0} colSpan={5} align="right"><b>Tổng đã thu</b></Table.Summary.Cell>
                          <Table.Summary.Cell index={1} align="right"><b style={{ color: C.success }}>{fmtTien(dsPhieu.reduce((t, p) => t + p.so_tien, 0))}</b></Table.Summary.Cell>
                          <Table.Summary.Cell index={2} />
                        </Table.Summary.Row>
                      )} />
                  </div>
                ) : (
                <div className="p-3">
                  {ct?.cho_duyet > 0 && (
                    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: C.border, background: C.bg2 }}>
                      <span className="mr-1 text-[15px] font-bold" style={{ color: C.title }}>Khoản thu lần này:</span>
                      {KHOAN.map((k) => {
                        const on = khoanThu.includes(k.key);
                        return (
                          <button key={k.key} type="button" onClick={() => doiKhoan(k.key)} aria-pressed={on}
                            className="flex h-9 items-center gap-2 rounded-lg border-2 px-3 text-[14.5px] font-semibold transition"
                            style={on ? { background: C.success, borderColor: C.success, color: "#fff" } : { background: "#fff", borderColor: C.border, color: C.sub }}>
                            <span className="flex h-4 w-4 items-center justify-center rounded border text-[10px]"
                              style={{ borderColor: on ? "#fff" : "#94A3B8", background: on ? "#fff" : "transparent", color: C.success }}>
                              {on && <FaCheck />}
                            </span>
                            {k.label}
                          </button>
                        );
                      })}
                      <span className="ml-auto text-[13px]" style={{ color: C.sub }}>Khoản chưa tích <b className="text-orange-600">chuyển vào công nợ</b></span>
                    </div>
                  )}
                  <Table rowKey="id" size="small" columns={columns} dataSource={rowsTrang} loading={isFetching} pagination={false}
                    locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={loc === "cho_duyet" ? "Đã duyệt hết học viên trong đợt — xem tab “Phiếu thu đã thu”" : "Không có học viên"} /> }}
                    scroll={{ x: "max-content" }}
                    rowSelection={{ selectedRowKeys: checked, onChange: (keys) => {
                      // giữ lựa chọn của các trang khác
                      const trangIds = rowsTrang.map((r) => r.id);
                      setChecked((cu) => [...cu.filter((id) => !trangIds.includes(id)), ...keys]);
                    }, columnWidth: 48 }}
                    onRow={(r) => ({ onClick: () => setSelectedId(r.id), className: "cursor-pointer" })}
                    rowClassName={(r) => (r.id === selectedId ? "[&>td]:!bg-[#EAF3FF]" : r.bo_hoc ? "[&>td]:!bg-red-50" : "")}
                    components={{
                      header: {
                        cell: (props) => <th {...props} style={{ ...props.style, background: "#fff", color: C.title, fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", borderBottom: `1px solid ${C.border}` }} />,
                      },
                    }}
                    className="[&_.ant-table-tbody>tr.ant-table-row>td]:!border-[#EDF2FA] [&_.ant-table-tbody>tr.ant-table-row>td]:!py-[9px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[15px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#102D62]" />
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className="text-[15px]" style={{ color: C.title }}>
                      Đã chọn: <b>{chon.length}</b> / {all.length} học viên
                      {chonChoDuyet.length > 0 && (() => {
                        const thu = chonChoDuyet.reduce((s, r) => s + (tachThu(r, khoanThu).thu || 0), 0);
                        const no = chonChoDuyet.reduce((s, r) => s + tachThu(r, khoanThu).no, 0);
                        return <> — thu lần này: <b style={{ color: C.success }}>{fmtTien(thu)}</b>{no > 0 && <> · công nợ: <b className="text-orange-600">{fmtTien(no)}</b></>}</>;
                      })()}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                      <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={trang <= 1} onClick={() => setPage((p) => ({ ...p, page: 1 }))}><FaAnglesLeft /></button>
                      <Pagination size="small" current={trang} pageSize={page.limit} total={rows.length} showSizeChanger={false}
                        onChange={(p) => setPage((s) => ({ ...s, page: p }))}
                        className="[&_.ant-pagination-item]:!h-8 [&_.ant-pagination-item]:!min-w-8 [&_.ant-pagination-item]:!rounded-md [&_.ant-pagination-item]:!border-[#D7E5F8] [&_.ant-pagination-item]:!leading-[30px] [&_.ant-pagination-item-active]:!border-[#0878F9] [&_.ant-pagination-item-active]:!bg-[#0878F9] [&_.ant-pagination-item-active_a]:!text-white [&_.ant-pagination-next]:!h-8 [&_.ant-pagination-next]:!min-w-8 [&_.ant-pagination-next]:!rounded-md [&_.ant-pagination-next]:!border [&_.ant-pagination-next]:!border-[#D7E5F8] [&_.ant-pagination-prev]:!h-8 [&_.ant-pagination-prev]:!min-w-8 [&_.ant-pagination-prev]:!rounded-md [&_.ant-pagination-prev]:!border [&_.ant-pagination-prev]:!border-[#D7E5F8]" />
                      <button type="button" className={navBtn} style={{ color: C.title, borderColor: C.border }} disabled={trang >= soTrang} onClick={() => setPage((p) => ({ ...p, page: soTrang }))}><FaAnglesRight /></button>
                      <Select value={page.limit} onChange={(l) => setPage({ page: 1, limit: l })} className="ml-1 w-[104px]"
                        options={[10, 20, 50, 100].map((n) => ({ value: n, label: `${n} / trang` }))} />
                    </div>
                  </div>
                </div>
                )}
              </div>

              <div className="self-start overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
                <div className="flex items-center gap-2.5 px-4 py-3 text-[17px] font-bold text-white" style={{ background: HEAD }}>
                  <FaUser /> Thông tin học viên
                </div>
                <div className="p-4"><ThongTin row={selected} khoan={khoanThu} /></div>
              </div>
            </div>

            {/* Thao tác */}
            <div className="flex flex-wrap items-center gap-3">
              <NutVien icon={<FaDownload />} disabled={view === "phieu" ? !dsPhieu.length : !all.length} onClick={xuatExcel}>Xuất Excel</NutVien>
              <NutVien icon={<FaRegFileLines />} disabled={!ct || dotId === TAT_CA} onClick={() => setXemDot(true)}>Xem chi tiết đợt gửi</NutVien>
              <div className="ml-auto flex flex-wrap gap-3">
                <Tooltip title={view === "phieu"
                  ? phieuDaChon.length ? `In lại ${phieuDaChon.length} phiếu đang chọn` : "In lại mọi phiếu thu đã thu"
                  : chonDaDuyet.length ? `In lại phiếu của ${chonDaDuyet.length} học viên đã duyệt đang chọn` : "In lại phiếu thu của mọi học viên đã duyệt trong đợt"}>
                  <span>
                    <NutVien icon={<FaPrint />} disabled={!ct?.da_duyet && !dsPhieu.length} onClick={inLai}>
                      In phiếu thu (đã duyệt){view === "phieu" && phieuDaChon.length ? ` (${phieuDaChon.length})` : ""}
                    </NutVien>
                  </span>
                </Tooltip>
                {all.some((r) => r.bao_bo_hoc) && (
                  <button type="button" disabled={!chonBoHoc.length || saving} onClick={duyetBoHoc}
                    className="flex h-12 items-center gap-3 rounded-xl px-6 text-[17px] font-bold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: "linear-gradient(180deg, #f05252, #c81e1e)", color: "#fff", boxShadow: "0 6px 16px rgba(200,30,30,0.3)" }}>
                    <FaUserSlash className="text-[20px]" />
                    Duyệt bỏ học{chonBoHoc.length ? ` (${chonBoHoc.length})` : ""}
                  </button>
                )}
                <button type="button" disabled={!chonChoDuyet.length || saving} onClick={duyet}
                  className="flex h-12 items-center gap-3 rounded-xl px-7 text-[17px] font-bold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)", color: "#fff", boxShadow: "0 6px 16px rgba(22,163,74,0.35)" }}>
                  {saving ? <Spin size="small" /> : <FaCheck className="text-[20px]" />}
                  Duyệt thu & In phiếu thu{chonChoDuyet.length ? ` (${chonChoDuyet.length})` : ""}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal open={xemDot} onCancel={() => setXemDot(false)} width={900} destroyOnHidden footer={null}
        title={ct ? `Đợt gửi ${ct.dot.ma_dot} — biên bản xác nhận của ${ct.dot.nguon === "dao_tao" ? "đào tạo" : "tiếp sinh"}` : ""}>
        {ct && (
          <iframe title="Biên bản đợt gửi" className="h-[70vh] w-full rounded border"
            srcDoc={bienBanHtml({ rows: all, tu: ct.dot.tu_ngay, den: ct.dot.den_ngay, nguoi: ct.dot.nguoi, ghiChu: ct.dot.ghi_chu, thoiGian: ct.dot.created_at })} />
        )}
      </Modal>
    </Modal>
  );
}
