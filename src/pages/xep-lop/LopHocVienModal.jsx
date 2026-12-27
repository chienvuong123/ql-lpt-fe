import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox, DatePicker, Dropdown, Empty, Input, Modal, Pagination, Select, Spin, Switch, Table, Tooltip, message } from "antd";
import {
  FaUsers, FaPrint, FaFileExcel, FaQrcode, FaXmark, FaGraduationCap, FaCircleCheck, FaClock, FaBookOpen, FaRegCircleCheck, FaFlag,
  FaMagnifyingGlass, FaList, FaTableCellsLarge, FaEye, FaPen, FaEllipsis, FaUser, FaCalendarDays, FaIdCard, FaPhone, FaUserGroup, FaCar,
  FaFileLines, FaHeartPulse, FaChalkboardUser, FaSchool, FaCoins, FaChevronDown, FaArrowRightArrowLeft, FaBell, FaTrashCan, FaReceipt,
  FaCircleXmark, FaDownload, FaFolderOpen, FaAward,
} from "react-icons/fa6";
import dayjs from "dayjs";
import QRCode from "qrcode";
import {
  getLhvDanhSach, getLhvChiTiet, lhvSua, lhvDaoTao, lhvChuyenLop, lhvXuatExcel, anhHocVienUrl, xlBoKhoiLop, errMsg,
} from "../../apis/apiTiepSinh";
import { fmtDate, fmtDateTime } from "../tiep-sinh/tiepSinhShared";
import { inHtml } from "../ke-toan/phieuThu";
import ChiTietHocVienModal from "../ke-toan/ChiTietHocVienModal";
import { C, SHADOW, HEAD, TABLE_HEAD, tenLop, danhSachLopHtml } from "./xepLopShared";
import { ChonCotExcel, COT_EXCEL_LOP, coChonCot, docCotChon, luuCotChon } from "../../components/chonCotExcel";


const tien = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const fmtSdt = (s) => (s && /^\d{10}$/.test(s) ? `${s.slice(0, 4)}.${s.slice(4, 7)}.${s.slice(7)}` : s || "—");

const THU = {
  da_thu: { label: "Đã thu", bg: "#DCF5E5", color: C.success, icon: <FaCircleCheck /> },
  thu_thieu: { label: "Thu thiếu", bg: "#FFF1C2", color: "#B7791F", icon: <FaClock /> },
  chua_thu: { label: "Chưa thu", bg: "#FFEBD6", color: "#E8730C", icon: <FaClock /> },
  bo_hoc: { label: "Bỏ học", bg: "#FDE2E2", color: C.danger, icon: <FaCircleXmark /> },
};
const DAO_TAO = {
  cho_khai_giang: { label: "Chờ khai giảng", bg: C.soft, color: C.sidebar, icon: <FaClock /> },
  dang_hoc: { label: "Đang học", bg: "#DCF5E5", color: C.success, icon: <FaBookOpen /> },
  da_sat_hach: { label: "Đã sát hạch", bg: "#E4E9FF", color: "#4F46E5", icon: <FaRegCircleCheck /> },
  hoan_thanh: { label: "Hoàn thành", bg: "#F3E8FF", color: C.purple, icon: <FaFlag /> },
  bo_hoc: { label: "Bỏ học", bg: "#FDE2E2", color: C.danger, icon: <FaCircleXmark /> },
};

function Tag({ m, nho }) {
  if (!m) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg font-semibold ${nho ? "px-2 py-0.5 text-[12.5px]" : "px-2.5 py-1 text-[13px]"}`} style={{ background: m.bg, color: m.color }}>
      {m.icon} {m.label}
    </span>
  );
}

/** Ảnh chân dung HV (thumbnail từ server), không có ảnh -> icon */
function Anh({ hv, w = 80, className = "", style }) {
  const [loi, setLoi] = useState(false);
  if (!hv?.co_anh || loi) {
    return (
      <span className={`flex items-center justify-center ${className}`} style={{ background: C.bg, color: "#A9BCD6", ...style }}>
        <FaUser className="h-1/2 w-1/2" />
      </span>
    );
  }
  return <img src={anhHocVienUrl(hv.id, w, hv.updated_at)} alt={hv.ho_ten} loading="lazy" onError={() => setLoi(true)} className={`object-cover object-top ${className}`} style={style} />;
}

function The({ icon, label, value, pct, color, bg }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border px-4 py-2.5" style={{ borderColor: C.border, background: bg, boxShadow: SHADOW }}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[24px]" style={{ color, background: "rgba(255,255,255,0.75)" }}>{icon}</span>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold" style={{ color: color === C.sidebar ? C.title : color }}>{label}</div>
        <div className="text-[27px] font-extrabold leading-tight tabular-nums" style={{ color: color === C.sidebar ? C.title : color }}>
          {value}{pct !== undefined && <span className="ml-1.5 text-[17px] font-bold">({pct}%)</span>}
        </div>
      </div>
    </div>
  );
}

function Dong({ icon, label, children }) {
  return (
    <div className="flex items-center gap-2.5 border-b py-[7px] last:border-0" style={{ borderColor: "#EEF3FA" }}>
      <span className="w-5 shrink-0 text-center text-[15px]" style={{ color: C.primary }}>{icon}</span>
      <span className="w-[140px] shrink-0 text-[14px]" style={{ color: C.text }}>{label}</span>
      <span className="min-w-0 flex-1 break-words text-[14.5px] font-bold" style={{ color: C.title }}>{children || <span className="font-normal" style={{ color: C.sub }}>—</span>}</span>
    </div>
  );
}

/** Panel phải: thông tin 1 học viên */
function ThongTinHv({ id, lop }) {
  const [tab, setTab] = useState("tong_quan");
  const { data, isFetching } = useQuery({ queryKey: ["lhv-chi-tiet", id], queryFn: () => getLhvChiTiet(id), enabled: !!id, staleTime: 0 });
  const hv = data?.data && data.data.id === id ? data.data : null;
  if (!id) return <Empty className="mt-16" image={Empty.PRESENTED_IMAGE_SIMPLE} description="Bấm vào một học viên để xem thông tin" />;
  if (!hv) return <div className="py-16 text-center"><Spin /></div>;
  const tuoi = hv.ngay_sinh ? dayjs().diff(dayjs(hv.ngay_sinh), "year") : null;
  const lopHv = hv.lop || lop;
  const TABS = [["tong_quan", "Tổng quan"], ["hoc_phi", "Học phí"], ["dao_tao", "Đào tạo"], ["sat_hach", "Sát hạch"], ["ho_so", "Hồ sơ"]];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex gap-3 rounded-xl border bg-white p-3" style={{ borderColor: C.border }}>
        <Anh hv={hv} w={300} className="h-[150px] w-[120px] shrink-0 rounded-xl text-[48px]" style={{ boxShadow: SHADOW }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[20px] font-extrabold leading-tight" style={{ color: C.title }}>{hv.ho_ten}{isFetching && <Spin size="small" />}</div>
          <div className="mb-1.5 mt-1.5 flex flex-wrap gap-1.5">
            <span className="rounded-md px-2 py-0.5 text-[13px] font-bold" style={{ background: C.soft, color: C.sidebar }}>{hv.ma_ho_so}</span>
            <Tag m={DAO_TAO[hv.trang_thai_dao_tao]} nho />
          </div>
          <div className="space-y-[3px] text-[13.5px]" style={{ color: C.text }}>
            <div className="flex gap-2"><FaCalendarDays className="mt-0.5 shrink-0" style={{ color: C.primary }} /> Ngày sinh: <b style={{ color: C.title }}>{fmtDate(hv.ngay_sinh) || "—"}{tuoi !== null ? ` (${tuoi} tuổi)` : ""}</b></div>
            <div className="flex gap-2"><FaIdCard className="mt-0.5 shrink-0" style={{ color: C.primary }} /> CCCD: <b style={{ color: C.title }}>{hv.cccd || "—"}</b></div>
            <div className="flex gap-2"><FaPhone className="mt-0.5 shrink-0" style={{ color: C.primary }} /> SĐT: <b style={{ color: C.title }}>{fmtSdt(hv.dien_thoai)}</b></div>
            <div className="flex gap-2"><FaUserGroup className="mt-0.5 shrink-0" style={{ color: C.primary }} /> Đầu mối: <b className="truncate" style={{ color: C.title }}>{hv.dau_moi || "—"}</b></div>
            <div className="flex gap-2"><FaCar className="mt-0.5 shrink-0" style={{ color: C.primary }} /> Hạng: <b style={{ color: C.title }}>{hv.hang || "—"}</b></div>
          </div>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl p-1" style={{ background: C.bg }}>
        {TABS.map(([k, t]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className="flex-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[14px] font-semibold transition"
            style={tab === k ? { background: C.primary, color: "#fff" } : { color: C.title }}>{t}</button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border bg-white px-3 py-1" style={{ borderColor: C.border }}>
        {tab === "tong_quan" && (
          <>
            <Dong icon={<FaFileLines />} label="Mã hồ sơ:">{hv.ma_ho_so}</Dong>
            <Dong icon={<FaCalendarDays />} label="Ngày tiếp nhận:">{fmtDate(hv.thoi_gian_khai)}</Dong>
            <Dong icon={<FaHeartPulse />} label="Khám sức khỏe:">
              {hv.thoi_gian_kham || hv.ngay_kham
                ? <Tag nho m={{ ...THU.da_thu, label: `Đã có (${hv.thoi_gian_kham ? dayjs(hv.thoi_gian_kham).format("HH:mm DD/MM/YYYY") : fmtDate(hv.ngay_kham)})` }} />
                : <span className="font-semibold" style={{ color: "#E8730C" }}>{hv.kham_suc_khoe || "Chưa có"}</span>}
            </Dong>
            <Dong icon={<FaCalendarDays />} label="Ngày KG dự kiến:">{fmtDate(lopHv?.ngay_khai_giang)}</Dong>
            <Dong icon={<FaSchool />} label="Lớp học:">{lopHv ? tenLop(lopHv) : null}</Dong>
            <Dong icon={<FaChalkboardUser />} label="Giáo viên phụ trách:">{lopHv?.giao_vien || lopHv?.nguoi_phu_trach}</Dong>
            <Dong icon={<FaCoins />} label="Học phí:"><Tag nho m={THU[hv.trang_thai_thu]} /></Dong>
            {hv.ghi_chu && <Dong icon={<FaPen />} label="Ghi chú:">{hv.ghi_chu}</Dong>}
          </>
        )}
        {tab === "hoc_phi" && (
          <>
            <Dong icon={<FaCoins />} label={hv.phai_thu_tam ? "Phải thu (tạm tính):" : "Phải thu:"}>{hv.phai_thu === null ? null : tien(hv.phai_thu)}</Dong>
            <Dong icon={<FaCircleCheck />} label="Đã thu:"><span style={{ color: C.success }}>{tien(hv.da_thu)}</span></Dong>
            <Dong icon={<FaClock />} label="Còn lại:"><span style={{ color: hv.con_lai ? C.danger : C.success }}>{tien(hv.con_lai)}</span></Dong>
            <Dong icon={<FaRegCircleCheck />} label="Trạng thái:"><Tag nho m={THU[hv.trang_thai_thu]} /></Dong>
            <div className="mb-1 mt-3 text-[14px] font-bold" style={{ color: C.title }}>Phiếu thu ({hv.phieu_thu.length})</div>
            {hv.phieu_thu.map((p) => (
              <div key={p.id} className="mb-1.5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13.5px]" style={{ background: C.bg2 }}>
                <FaReceipt style={{ color: C.primary }} />
                <span className="flex-1"><b style={{ color: C.title }}>{p.so_phieu}</b> · {fmtDateTime(p.created_at)}<br /><span style={{ color: C.sub }}>{p.nguoi_thu || ""}{p.hinh_thuc === "chuyen_khoan" ? " · Chuyển khoản" : " · Tiền mặt"}</span></span>
                <b style={{ color: C.success }}>{tien(p.so_tien)}</b>
              </div>
            ))}
            {!hv.phieu_thu.length && <div className="pb-2 text-[13.5px]" style={{ color: C.sub }}>Chưa có phiếu thu</div>}
          </>
        )}
        {tab === "dao_tao" && (
          <>
            <Dong icon={<FaSchool />} label="Lớp học:">{lopHv ? tenLop(lopHv) : null}</Dong>
            <Dong icon={<FaCalendarDays />} label="Ngày vào lớp:">{fmtDateTime(hv.xep_lop_at)}</Dong>
            <Dong icon={<FaCalendarDays />} label="Khai giảng:">{hv.khai_giang_at ? fmtDate(hv.khai_giang_at) : lopHv?.ngay_khai_giang ? `${fmtDate(lopHv.ngay_khai_giang)} (dự kiến)` : null}</Dong>
            <Dong icon={<FaChalkboardUser />} label="Giáo viên:">{lopHv?.giao_vien}</Dong>
            <Dong icon={<FaCar />} label="Xe thực hành:">{lopHv?.xe_thuc_hanh}</Dong>
            <Dong icon={<FaSchool />} label="Phòng học:">{lopHv?.phong_hoc}</Dong>
            <Dong icon={<FaBookOpen />} label="Trạng thái:"><Tag nho m={DAO_TAO[hv.trang_thai_dao_tao]} /></Dong>
          </>
        )}
        {tab === "sat_hach" && (
          <>
            <Dong icon={<FaRegCircleCheck />} label="Sát hạch:">{hv.sat_hach_at ? `Đã sát hạch (${fmtDate(hv.sat_hach_at)})` : <span style={{ color: C.sub }}>Chưa sát hạch</span>}</Dong>
            <Dong icon={<FaAward />} label="Hoàn thành:">{hv.hoan_thanh_at ? `Hoàn thành (${fmtDate(hv.hoan_thanh_at)})` : <span style={{ color: C.sub }}>Chưa hoàn thành</span>}</Dong>
            <Dong icon={<FaIdCard />} label="GPLX đã có:">{hv.gplx_hang ? `Hạng ${hv.gplx_hang}${hv.gplx_so ? ` · số ${hv.gplx_so}` : ""}` : null}</Dong>
            <div className="py-2 text-[12.5px]" style={{ color: C.sub }}>Cập nhật bằng nút “Cập nhật đào tạo” ở thanh dưới.</div>
          </>
        )}
        {tab === "ho_so" && (
          <>
            <Dong icon={<FaUser />} label="Giới tính:">{hv.gioi_tinh}</Dong>
            <Dong icon={<FaIdCard />} label="Ngày cấp CCCD:">{fmtDate(hv.ngay_cap_cccd)}{hv.noi_cap ? ` · ${hv.noi_cap}` : ""}</Dong>
            <Dong icon={<FaFileLines />} label="Địa chỉ:">{hv.dia_chi}</Dong>
            <Dong icon={<FaCar />} label="Loại hình:">{hv.loai_hinh}</Dong>
            <Dong icon={<FaUser />} label="Người tiếp nhận:">{hv.nguoi_tiep_nhan}</Dong>
            <Dong icon={<FaRegCircleCheck />} label="Kế toán duyệt:">{hv.kt_nguoi_duyet}</Dong>
            <div className="mb-1 mt-3 text-[14px] font-bold" style={{ color: C.title }}>Lịch sử hồ sơ</div>
            {hv.lich_su.slice(0, 15).map((l, i) => (
              <div key={i} className="border-b py-1 text-[13px] last:border-0" style={{ borderColor: "#EEF3FA", color: C.text }}>
                <span style={{ color: C.sub }}>{fmtDateTime(l.created_at)}</span> · {l.noi_dung}{l.nguoi ? <span style={{ color: C.sub }}> — {l.nguoi}</span> : ""}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Popup "Danh sách học viên trong lớp" (màn Vào khóa).
 * dsLop: các lớp dự kiến (để chuyển lớp).
 */
export default function LopHocVienModal({ open, lop, dsLop = [], onClose, onChanged }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [loc, setLoc] = useState({ q: "", thu: undefined, dao_tao: undefined, hang: undefined, dau_moi: undefined, chua_thu: false });
  const [kieu, setKieu] = useState("bang");
  const [trang, setTrang] = useState({ page: 1, limit: 10 });
  const [checked, setChecked] = useState([]);
  const [xemId, setXemId] = useState(null);
  const [day, setDay] = useState(null); // ChiTietHocVienModal (xem đầy đủ)
  const [sua, setSua] = useState(null); // { id, ho_ten, dien_thoai, thoi_gian_kham, ghi_chu }
  const [xuat, setXuat] = useState(null); // { kem_anh, thu_muc, chi_chon }
  const [dangXuat, setDangXuat] = useState(false);
  const [qr, setQr] = useState(null); // data URL
  const [chuyen, setChuyen] = useState(null); // { ids, lop_moi }
  const [nhacThu, setNhacThu] = useState(null);
  const [dangLam, setDangLam] = useState(false);

  const { data, isFetching } = useQuery({ queryKey: ["lhv", lop?.id], queryFn: () => getLhvDanhSach(lop.id), enabled: open && !!lop?.id, staleTime: 0 });
  const dd = data?.data && data.data.lop?.id === lop?.id ? data.data : null;
  const hv = useMemo(() => dd?.hoc_vien || [], [dd]);
  const tk = dd?.thong_ke || {};

  useEffect(() => {
    if (!open) return;
    setChecked([]);
    setXemId(null);
    setTrang((t) => ({ ...t, page: 1 }));
  }, [open, lop?.id]);
  useEffect(() => {
    if (open && !xemId && hv.length) setXemId(hv[0].id);
  }, [open, hv, xemId]);

  const hvLoc = useMemo(() => {
    const q = boDau(loc.q.trim());
    return hv.filter((h) => (!loc.thu || h.trang_thai_thu === loc.thu) && (!loc.dao_tao || h.trang_thai_dao_tao === loc.dao_tao)
      && (!loc.hang || h.hang === loc.hang) && (!loc.dau_moi || h.dau_moi === loc.dau_moi)
      && (!loc.chua_thu || ["chua_thu", "thu_thieu"].includes(h.trang_thai_thu))
      && (!q || boDau(h.ho_ten).includes(q) || String(h.cccd || "").includes(q) || String(h.dien_thoai || "").includes(q) || boDau(h.ma_ho_so).includes(q)));
  }, [hv, loc]);
  const doiLoc = (k, v) => {
    setLoc((l) => ({ ...l, [k]: v }));
    setTrang((t) => ({ ...t, page: 1 }));
  };
  const trangNay = hvLoc.slice((trang.page - 1) * trang.limit, trang.page * trang.limit);
  const dsChon = hv.filter((h) => checked.includes(h.id));
  const opts = (k) => [...new Set(hv.map((h) => h[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "vi")).map((v) => ({ value: v, label: v }));
  const pct = (n) => (tk.tong ? Math.round((n / tk.tong) * 100) : 0);

  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["lhv"] });
    qc.invalidateQueries({ queryKey: ["lhv-chi-tiet"] });
    onChanged?.();
  };
  const canChon = (fn) => (dsChon.length ? fn() : message.warning("Tick chọn học viên trong danh sách"));

  // ─── Thao tác ───
  const capNhatHocPhi = (ds = dsChon) => {
    const p = new URLSearchParams();
    if (ds.length === 1) p.set("search", ds[0].ma_ho_so);
    onClose();
    // học viên ô tô -> màn Kế toán Ô-tô
    const oto = ds.length > 0 && ds.every((x) => /^(B|B1|B2|C|C1)$/i.test(String(x.hang || "")));
    navigate(`/ke-toan${oto ? "-o-to" : ""}${p.toString() ? `?${p}` : ""}`);
  };
  const capNhatDaoTao = (tt) => canChon(async () => {
    try {
      await lhvDaoTao(lop.id, checked, tt);
      message.success(`Đã cập nhật ${checked.length} học viên: ${DAO_TAO[tt].label}`);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không cập nhật được"));
    }
  });
  const xoaKhoiLop = (ds = dsChon) => {
    if (!ds.length) return message.warning("Tick chọn học viên trong danh sách");
    Modal.confirm({
      title: `Xóa ${ds.length === 1 ? ds[0].ho_ten : `${ds.length} học viên`} khỏi lớp ${tenLop(lop)}?`,
      content: "Học viên quay về danh sách chờ xếp lớp.",
      okText: "Xóa khỏi lớp", okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await xlBoKhoiLop(lop.id, ds.map((h) => h.id));
          message.success("Đã xóa khỏi lớp");
          setChecked((c) => c.filter((id) => !ds.some((h) => h.id === id)));
          if (ds.some((h) => h.id === xemId)) setXemId(null);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Không xóa được"));
        }
      },
    });
  };
  const lopKhac = dsLop.filter((l) => l.id !== lop?.id && l.hang === lop?.hang);
  const moChuyen = (ds = dsChon) => {
    if (!ds.length) return message.warning("Tick chọn học viên trong danh sách");
    if (!lopKhac.length) return message.warning(`Không có lớp dự kiến hạng ${lop.hang} nào khác — tạo lớp mới trước`);
    setChuyen({ ids: ds.map((h) => h.id), lop_moi: lopKhac[0].id });
  };
  const chuyenLop = async () => {
    setDangLam(true);
    try {
      await lhvChuyenLop(lop.id, chuyen.ids, chuyen.lop_moi);
      const moi = dsLop.find((l) => l.id === chuyen.lop_moi);
      message.success(`Đã chuyển ${chuyen.ids.length} học viên sang lớp ${tenLop(moi)}`);
      setChecked([]);
      setChuyen(null);
      setXemId(null);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không chuyển được lớp"));
    } finally {
      setDangLam(false);
    }
  };
  const guiNhacThu = () => {
    const ds = (dsChon.length ? dsChon : hv).filter((h) => h.con_lai > 0);
    if (!ds.length) return message.info("Không có học viên nào còn nợ học phí");
    setNhacThu([
      `Thông báo học phí lớp ${tenLop(lop)}${lop.ngay_khai_giang ? ` (khai giảng ${fmtDate(lop.ngay_khai_giang)})` : ""}:`,
      ...ds.map((h, i) => `${i + 1}. ${h.ho_ten} (${h.ma_ho_so})${h.dau_moi ? ` - đầu mối ${h.dau_moi}` : ""}: còn ${tien(h.con_lai)}`),
      `Tổng: ${ds.length} học viên - ${tien(ds.reduce((s, h) => s + h.con_lai, 0))}.`,
      "Đề nghị hoàn thành học phí trước ngày khai giảng. Trân trọng!",
    ].join("\n"));
  };
  const luuSua = async () => {
    setDangLam(true);
    try {
      await lhvSua(sua.id, { dien_thoai: sua.dien_thoai, thoi_gian_kham: sua.thoi_gian_kham || null, ghi_chu: sua.ghi_chu });
      message.success("Đã cập nhật");
      setSua(null);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không lưu được"));
    } finally {
      setDangLam(false);
    }
  };
  const xuatExcel = async () => {
    setDangXuat(true);
    try {
      const { blob, filename } = await lhvXuatExcel(lop.id, { kem_anh: xuat.kem_anh, thu_muc: xuat.thu_muc, ids: xuat.chi_chon ? checked : undefined, ...(coChonCot() ? { cot: xuat.cot } : {}) });
      if (coChonCot()) luuCotChon("lop-hoc-vien", COT_EXCEL_LOP(lop.hang), xuat.cot);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      message.success(xuat.thu_muc ? "Đã xuất file .zip (Excel + thư mục ảnh học viên)" : "Đã xuất Excel");
      setXuat(null);
    } catch (e) {
      message.error(errMsg(e, "Xuất Excel thất bại"));
    } finally {
      setDangXuat(false);
    }
  };
  const moQr = async () => {
    const noiDung = `LOP|${lop.id}|${tenLop(lop)}${lop.ngay_khai_giang ? `|${lop.ngay_khai_giang}` : ""}`;
    setQr(await QRCode.toDataURL(noiDung, { width: 360, margin: 1 }));
  };

  const menuHv = (h) => ({
    items: [
      { key: "xem", icon: <FaEye />, label: "Xem đầy đủ (kế toán)", onClick: () => setDay(h.id) },
      { key: "hp", icon: <FaCoins />, label: "Cập nhật học phí", onClick: () => capNhatHocPhi([h]) },
      { key: "chuyen", icon: <FaArrowRightArrowLeft />, label: "Chuyển lớp", onClick: () => moChuyen([h]) },
      { type: "divider" },
      { key: "xoa", icon: <FaTrashCan />, danger: true, label: "Xóa khỏi lớp", onClick: () => xoaKhoiLop([h]) },
    ],
  });
  const moSua = (h) => setSua({ id: h.id, ho_ten: h.ho_ten, dien_thoai: h.dien_thoai || "", thoi_gian_kham: h.thoi_gian_kham || "", ghi_chu: h.ghi_chu || "" });
  const iconBtn = "flex h-8 w-8 items-center justify-center rounded-lg text-[17px] transition hover:bg-blue-50";

  const columns = [
    { title: "STT", width: 56, align: "center", render: (_, __, i) => (trang.page - 1) * trang.limit + i + 1 },
    { title: "Ảnh", width: 62, align: "center", render: (_, h) => <Anh hv={h} w={80} className="mx-auto h-11 w-11 rounded-full text-[18px]" /> },
    { title: "Họ và tên", dataIndex: "ho_ten", width: 175, ellipsis: true, render: (v) => <b style={{ color: C.title }}>{v}</b> },
    { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, align: "center", render: (v) => fmtDate(v) },
    { title: "CCCD", dataIndex: "cccd", width: 125 },
    { title: "SĐT", dataIndex: "dien_thoai", width: 115, render: fmtSdt },
    { title: "Hạng", dataIndex: "hang", width: 60, align: "center" },
    { title: "Đầu mối", dataIndex: "dau_moi", width: 130, ellipsis: true },
    { title: "Học phí", dataIndex: "trang_thai_thu", width: 115, align: "center", render: (v) => <Tag m={THU[v]} nho /> },
    { title: "Đào tạo", dataIndex: "trang_thai_dao_tao", width: 135, align: "center", render: (v) => <Tag m={DAO_TAO[v]} nho /> },
    {
      title: "Thao tác", width: 118, align: "center", fixed: "right",
      render: (_, h) => (
        <span className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Tooltip title="Xem thông tin"><button type="button" aria-label="Xem" className={iconBtn} style={{ color: C.primary }} onClick={() => setXemId(h.id)}><FaEye /></button></Tooltip>
          <Tooltip title="Sửa SĐT / khám SK / ghi chú"><button type="button" aria-label="Sửa" className={iconBtn} style={{ color: C.primary }} onClick={() => moSua(h)}><FaPen /></button></Tooltip>
          <Dropdown trigger={["click"]} menu={menuHv(h)}><button type="button" aria-label="Thêm" className={iconBtn} style={{ color: C.primary }}><FaEllipsis /></button></Dropdown>
        </span>
      ),
    },
  ];

  const nutTren = "flex h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 text-[15px] font-semibold transition hover:-translate-y-0.5";
  const nutDuoi = "flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-[15px] font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0";

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1640px, 98vw)" centered destroyOnHidden
      styles={{ content: { padding: 0, overflow: "hidden", borderRadius: 22 }, body: { padding: 0 } }}>
      <div className="flex h-[min(920px,94vh)] flex-col">
        {/* Thanh tiêu đề */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 px-5 py-3 text-white" style={{ background: HEAD }}>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-[22px]"><FaUsers /></span>
          <span className="min-w-0 flex-1 truncate text-[24px] font-bold">Danh sách học viên trong lớp: {tenLop(lop)}</span>
          <button type="button" className={nutTren} style={{ color: C.sidebar }} onClick={() => inHtml(danhSachLopHtml(lop, hvLoc))}><FaPrint /> In danh sách</button>
          <button type="button" className={nutTren} style={{ color: C.sidebar }} disabled={!hv.length}
            onClick={() => setXuat({ kem_anh: true, thu_muc: false, chi_chon: checked.length > 0, cot: docCotChon("lop-hoc-vien", COT_EXCEL_LOP(lop.hang)) })}>
            <FaFileExcel style={{ color: C.success }} /> Xuất Excel
          </button>
          <button type="button" className={nutTren} style={{ color: C.sidebar }} onClick={moQr}><FaQrcode /> QR lớp</button>
          <button type="button" aria-label="Đóng" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl text-[24px] transition hover:bg-white/15"><FaXmark /></button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pb-4 pt-4" style={{ background: `linear-gradient(180deg, ${C.bg2}, #fff)` }}>
          {/* Số liệu */}
          <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
            <The icon={<FaGraduationCap />} label="Tổng học viên" value={tk.tong ?? "…"} color={C.sidebar} bg="#fff" />
            <The icon={<FaCircleCheck />} label="Đã thu đủ" value={tk.da_thu ?? "…"} pct={pct(tk.da_thu)} color={C.success} bg="linear-gradient(100deg,#DDF6E7,#F2FBF5)" />
            <The icon={<FaClock />} label="Chưa thu" value={tk.chua_thu ?? "…"} pct={pct(tk.chua_thu)} color="#E8730C" bg="linear-gradient(100deg,#FFEBD6,#FFF6EC)" />
            <The icon={<FaBookOpen />} label={tk.cho_khai_giang ? `Đang học (${tk.cho_khai_giang} chờ KG)` : "Đang học"} value={tk.dang_hoc ?? "…"} color={C.sidebar} bg="#fff" />
            <The icon={<FaRegCircleCheck />} label="Đã sát hạch" value={tk.da_sat_hach ?? "…"} color="#64748B" bg="#fff" />
            <The icon={<FaFlag />} label="Hoàn thành" value={tk.hoan_thanh ?? "…"} color={C.purple} bg="linear-gradient(100deg,#F3E8FF,#FBF7FF)" />
          </div>

          {/* Bộ lọc */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Input allowClear size="large" placeholder="Tìm theo tên, CCCD, SĐT..." value={loc.q} onChange={(e) => doiLoc("q", e.target.value)}
              prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!w-[300px]" />
            <Select allowClear size="large" placeholder="Trạng thái học phí" value={loc.thu} onChange={(v) => doiLoc("thu", v)} className="w-[180px]"
              options={Object.entries(THU).map(([k, v]) => ({ value: k, label: v.label }))} />
            <Select allowClear size="large" placeholder="Trạng thái đào tạo" value={loc.dao_tao} onChange={(v) => doiLoc("dao_tao", v)} className="w-[180px]"
              options={Object.entries(DAO_TAO).map(([k, v]) => ({ value: k, label: v.label }))} />
            <Select allowClear size="large" placeholder="Hạng" value={loc.hang} onChange={(v) => doiLoc("hang", v)} className="w-[110px]" options={opts("hang")} />
            <Select allowClear showSearch size="large" placeholder="Đầu mối" value={loc.dau_moi} onChange={(v) => doiLoc("dau_moi", v)} className="w-[170px]" options={opts("dau_moi")} popupMatchSelectWidth={false} />
            <label className="ml-2 flex cursor-pointer items-center gap-2 text-[15px]" style={{ color: C.text }}>
              <Switch checked={loc.chua_thu} onChange={(v) => doiLoc("chua_thu", v)} /> Chỉ hiển thị chưa thu
            </label>
            <div className="ml-auto flex overflow-hidden rounded-xl border" style={{ borderColor: C.border }}>
              {[["bang", <FaList key="l" />, "Dạng bảng"], ["luoi", <FaTableCellsLarge key="g" />, "Dạng lưới"]].map(([k, ic, t]) => (
                <Tooltip key={k} title={t}>
                  <button type="button" aria-label={t} onClick={() => setKieu(k)} className="flex h-10 w-12 items-center justify-center text-[18px]"
                    style={kieu === k ? { background: C.primary, color: "#fff" } : { background: "#fff", color: C.primary }}>{ic}</button>
                </Tooltip>
              ))}
            </div>
          </div>

          {/* Bảng + thông tin HV */}
          <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
            <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
              {kieu === "bang" ? (
                <Table rowKey="id" size="small" columns={columns} dataSource={trangNay} pagination={false} loading={isFetching && !dd}
                  scroll={{ x: 1300, y: "calc(min(920px, 94vh) - 430px)" }}
                  rowSelection={{
                    selectedRowKeys: checked, columnWidth: 46, fixed: true,
                    onChange: (keys) => setChecked((cu) => [...cu.filter((id) => !trangNay.some((h) => h.id === id)), ...keys]),
                  }}
                  onRow={(h) => ({ onClick: () => setXemId(h.id), className: "cursor-pointer" })}
                  rowClassName={(h) => (h.id === xemId ? "[&>td]:!bg-[#EAF3FF]" : "")}
                  components={{ header: { cell: (p) => <th {...p} style={{ ...p.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 14, whiteSpace: "nowrap" }} /> } }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có học viên" /> }}
                  className="[&_.ant-table-tbody>tr.ant-table-row>td]:!py-[6px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]" />
              ) : (
                <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto p-3 md:grid-cols-3 2xl:grid-cols-5">
                  {trangNay.map((h) => (
                    <div key={h.id} role="button" tabIndex={0} onClick={() => setXemId(h.id)} onKeyDown={(e) => e.key === "Enter" && setXemId(h.id)}
                      className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 bg-white p-3 text-center transition hover:-translate-y-0.5"
                      style={{ borderColor: h.id === xemId ? C.primary : C.border, boxShadow: SHADOW }}>
                      <span className="absolute left-2 top-2" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={checked.includes(h.id)} onChange={(e) => setChecked((c) => (e.target.checked ? [...c, h.id] : c.filter((x) => x !== h.id)))} />
                      </span>
                      <Anh hv={h} w={200} className="h-[110px] w-[88px] rounded-xl text-[36px]" />
                      <b className="line-clamp-1 text-[15px]" style={{ color: C.title }}>{h.ho_ten}</b>
                      <span className="text-[12.5px]" style={{ color: C.sub }}>{h.ma_ho_so} · {h.hang}</span>
                      <div className="flex flex-wrap justify-center gap-1"><Tag m={THU[h.trang_thai_thu]} nho /><Tag m={DAO_TAO[h.trang_thai_dao_tao]} nho /></div>
                    </div>
                  ))}
                  {!trangNay.length && <Empty className="col-span-full" image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có học viên" />}
                </div>
              )}
            </div>
            <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border" style={{ borderColor: C.border, boxShadow: SHADOW, background: C.bg2 }}>
              <div className="flex shrink-0 items-center gap-2.5 px-4 py-3 text-[19px] font-bold" style={{ background: C.soft, color: C.title }}>
                <FaUser style={{ color: C.primary }} /> Thông tin học viên
              </div>
              <div className="flex min-h-0 flex-1 flex-col p-3"><ThongTinHv id={xemId} lop={lop} /></div>
            </div>
          </div>

          {/* Thanh thao tác */}
          <div className="flex shrink-0 items-center gap-2.5 overflow-x-auto">
            <label className="flex shrink-0 cursor-pointer items-center gap-2 pr-2 text-[15.5px]" style={{ color: C.text }}>
              <Checkbox checked={hvLoc.length > 0 && hvLoc.every((h) => checked.includes(h.id))}
                indeterminate={checked.length > 0 && !hvLoc.every((h) => checked.includes(h.id))}
                onChange={(e) => setChecked(e.target.checked ? hvLoc.map((h) => h.id) : [])} />
              Đã chọn: <b style={{ color: C.title }}>{checked.length}</b>
            </label>
            <button type="button" className={nutDuoi} onClick={() => capNhatHocPhi()} style={{ background: "#E9F8EF", borderColor: "#A7E3BF", color: C.success }}>
              <FaCoins /> Cập nhật học phí
            </button>
            <Dropdown trigger={["click"]} disabled={!checked.length} menu={{
              items: Object.entries(DAO_TAO).filter(([k]) => ["dang_hoc", "da_sat_hach", "hoan_thanh"].includes(k))
                .map(([k, v]) => ({ key: k, icon: v.icon, label: k === "dang_hoc" ? "Đang học (bỏ đánh dấu)" : v.label, onClick: () => capNhatDaoTao(k) })),
            }}>
              <button type="button" disabled={!checked.length} className={nutDuoi} style={{ background: "#EEF5FF", borderColor: "#B9D5FB", color: C.sidebar }}>
                <FaBookOpen /> Cập nhật đào tạo <FaChevronDown className="text-[12px]" />
              </button>
            </Dropdown>
            <button type="button" disabled={!checked.length} className={nutDuoi} onClick={() => moChuyen()} style={{ background: "#EEF5FF", borderColor: "#B9D5FB", color: C.sidebar }}>
              <FaArrowRightArrowLeft /> Chuyển lớp
            </button>
            <button type="button" className={nutDuoi} onClick={guiNhacThu} style={{ background: "#F4EDFF", borderColor: "#D7C2FB", color: C.purple }}>
              <FaBell /> Gửi nhắc thu
            </button>
            <button type="button" disabled={!checked.length} className={nutDuoi} onClick={() => xoaKhoiLop()} style={{ background: "#FFF1F1", borderColor: "#F7B4B4", color: C.danger }}>
              <FaTrashCan /> Xóa khỏi lớp
            </button>
            <div className="flex-1" />
            <Pagination current={trang.page} pageSize={trang.limit} total={hvLoc.length} showSizeChanger pageSizeOptions={[10, 20, 50, 100]}
              onChange={(p, l) => setTrang({ page: l !== trang.limit ? 1 : p, limit: l })}
              className="shrink-0 [&_.ant-pagination-item-active]:!border-[#0878F9] [&_.ant-pagination-item-active]:!bg-[#0878F9] [&_.ant-pagination-item-active_a]:!text-white" />
          </div>
        </div>
      </div>

      {/* Xuất Excel */}
      <Modal open={!!xuat} onCancel={() => setXuat(null)} title="Xuất Excel danh sách lớp" okText={<span className="inline-flex items-center gap-1.5"><FaDownload /> Xuất file</span>}
        cancelText="Huỷ" onOk={xuatExcel} confirmLoading={dangXuat} width={560} destroyOnHidden okButtonProps={{ disabled: !!xuat && coChonCot() && !xuat.cot?.length }}>
        {xuat && (
          <div className="flex flex-col gap-3 py-1 text-[14.5px]">
            <Checkbox checked={xuat.kem_anh} onChange={(e) => setXuat({ ...xuat, kem_anh: e.target.checked })}>Gắn ảnh học viên vào file Excel</Checkbox>
            <Checkbox checked={xuat.thu_muc} onChange={(e) => setXuat({ ...xuat, thu_muc: e.target.checked })}>
              <span className="inline-flex items-center gap-1.5"><FaFolderOpen style={{ color: "#E8A90C" }} /> Xuất kèm thư mục ảnh học viên</span>
            </Checkbox>
            {checked.length > 0 && (
              <Checkbox checked={xuat.chi_chon} onChange={(e) => setXuat({ ...xuat, chi_chon: e.target.checked })}>Chỉ xuất {checked.length} học viên đang chọn</Checkbox>
            )}
            {coChonCot() && (
              <ChonCotExcel cot={COT_EXCEL_LOP(lop.hang)} value={xuat.cot} onChange={(v) => setXuat((x) => ({ ...x, cot: v }))} />
            )}
            <div className="rounded-lg px-3 py-2 text-[13px]" style={{ background: C.bg2, color: C.text }}>
              {xuat.thu_muc
                ? <>Tải về file <b>.zip</b> gồm file Excel và thư mục <b>anh_hoc_vien</b> (ảnh đặt tên theo STT_mã hồ sơ_họ tên).</>
                : <>Tải về file <b>.xlsx</b>{xuat.kem_anh ? " — mỗi dòng có ảnh chân dung học viên" : ""}.</>}
            </div>
          </div>
        )}
      </Modal>

      {/* QR lớp */}
      <Modal open={!!qr} onCancel={() => setQr(null)} footer={null} title={`QR lớp ${tenLop(lop)}`} width={420} centered>
        {qr && (
          <div className="flex flex-col items-center gap-3">
            <img src={qr} alt="QR lớp" className="h-[300px] w-[300px]" />
            <div className="text-center text-[14px]" style={{ color: C.text }}>
              Lớp <b>{tenLop(lop)}</b>{lop?.ngay_khai_giang ? ` · khai giảng ${fmtDate(lop.ngay_khai_giang)}` : ""} · {tk.tong || 0} học viên
            </div>
            <div className="flex gap-2">
              <a href={qr} download={`QR_lop_${tenLop(lop).replace(/\s+/g, "")}.png`} className="flex h-9 items-center gap-1.5 rounded-lg px-4 font-semibold text-white" style={{ background: C.primary }}><FaDownload /> Tải ảnh QR</a>
              <button type="button" onClick={() => inHtml(`<div style="text-align:center;font-family:Arial;padding-top:40px"><h2>LỚP ${tenLop(lop)}</h2><img src="${qr}" style="width:320px"/><p>${lop?.ngay_khai_giang ? `Khai giảng: ${fmtDate(lop.ngay_khai_giang)}` : ""}</p></div>`)}
                className="flex h-9 items-center gap-1.5 rounded-lg border px-4 font-semibold" style={{ borderColor: C.border, color: C.sidebar }}><FaPrint /> In</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Chuyển lớp */}
      <Modal open={!!chuyen} onCancel={() => setChuyen(null)} title={`Chuyển ${chuyen?.ids.length || 0} học viên sang lớp khác`} okText="Chuyển lớp"
        confirmLoading={dangLam} onOk={chuyenLop} width={480} destroyOnHidden>
        <div className="mb-1 text-[14px]" style={{ color: C.text }}>Lớp dự kiến cùng hạng {lop?.hang}:</div>
        <Select className="w-full" size="large" value={chuyen?.lop_moi} onChange={(v) => setChuyen({ ...chuyen, lop_moi: v })}
          options={lopKhac.map((l) => ({ value: l.id, label: `${tenLop(l)}${l.ngay_khai_giang ? ` (${fmtDate(l.ngay_khai_giang)})` : ""} — ${l.si_so}/${l.suc_chua}` }))} />
      </Modal>

      {/* Nhắc thu */}
      <Modal open={!!nhacThu} onCancel={() => setNhacThu(null)} title="Nhắc thu học phí" width={620} destroyOnHidden cancelText="Đóng" okText="Sao chép nội dung"
        onOk={async () => {
          try {
            await navigator.clipboard.writeText(nhacThu);
            message.success("Đã sao chép — dán vào Zalo/SMS để gửi");
          } catch {
            message.error("Không sao chép được, hãy bôi đen và copy thủ công");
          }
        }}>
        <Input.TextArea rows={12} value={nhacThu || ""} onChange={(e) => setNhacThu(e.target.value)} />
      </Modal>

      {/* Sửa nhanh */}
      <Modal open={!!sua} onCancel={() => setSua(null)} title={`Sửa thông tin — ${sua?.ho_ten || ""}`} okText="Lưu" cancelText="Huỷ" confirmLoading={dangLam} onOk={luuSua} width={480} destroyOnHidden>
        {sua && (
          <div className="flex flex-col gap-1 text-[14px]">
            <span style={{ color: C.text }}>Số điện thoại</span>
            <Input value={sua.dien_thoai} onChange={(e) => setSua({ ...sua, dien_thoai: e.target.value })} prefix={<FaPhone style={{ color: C.sub }} />} />
            <span className="mt-2" style={{ color: C.text }}>Thời gian khám sức khỏe</span>
            <DatePicker showTime={{ format: "HH:mm" }} format="HH:mm DD/MM/YYYY" value={sua.thoi_gian_kham ? dayjs(sua.thoi_gian_kham) : null}
              onChange={(d) => setSua({ ...sua, thoi_gian_kham: d ? d.format("YYYY-MM-DD HH:mm") : "" })} />
            <span className="mt-2" style={{ color: C.text }}>Ghi chú</span>
            <Input.TextArea rows={3} maxLength={1000} value={sua.ghi_chu} onChange={(e) => setSua({ ...sua, ghi_chu: e.target.value })} />
          </div>
        )}
      </Modal>

      <ChiTietHocVienModal id={day} open={!!day} onClose={() => setDay(null)} />
    </Modal>
  );
}
