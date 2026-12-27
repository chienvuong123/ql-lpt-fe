// Nhập ảnh CCCD hàng loạt: tải nhiều ảnh -> OCR từng ảnh -> kiểm tra & sửa -> lưu thành hồ sơ tiếp sinh.
// Mỗi ảnh = 1 học viên (mặt trước CCCD hoặc ảnh chụp VNeID). Thông tin chung (loại hình, khám SK, đầu mối) áp cho cả lô.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AutoComplete, Checkbox, Empty, Image, Input, Modal, Progress, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaIdCard, FaRegCalendarDays, FaCloudArrowUp, FaImages, FaCircleCheck, FaTriangleExclamation, FaFloppyDisk,
  FaGear, FaMagnifyingGlass, FaFileExcel, FaPen, FaArrowLeft, FaArrowsRotate, FaCheck, FaTrashCan, FaCircleXmark,
  FaCircleInfo, FaRotate, FaArrowRight, FaUser, FaLink, FaLinkSlash, FaPlus,
} from "react-icons/fa6";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { chonCotExcel } from "../../components/chonCotExcel";
import { ocrAnhCccd, taoHoSo, capNhatAnhHoSo, getDauMoiTiepSinh, getXlDauMoi, xlGuiKeToan, errMsg } from "../../apis/apiTiepSinh";
import { WEEKDAYS, useNow, LOAI_HINH_OPTIONS, KHAM_SK_OPTIONS, KHAM_SK_TRUNG_TAM, hangTuLoaiHinh, DAU_MOI_MAC_DINH, boDau, fileToPortraitDataUrl } from "./tiepSinhShared";

const C = {
  sidebar: "#0646A8", primary: "#0878F9", light: "#2495FF", bg: "#EAF3FF", bg2: "#F5F9FF", soft: "#DCEBFF", border: "#D7E5F8",
  title: "#0B2B66", text: "#3E5679", sub: "#8A9BB5", success: "#16A34A", warning: "#F08C00", danger: "#EF4444", purple: "#873FF0",
};
const SHADOW = "0 6px 22px rgba(13, 71, 161, 0.08)";
const HEAD = `linear-gradient(90deg, ${C.sidebar}, ${C.primary} 70%, ${C.light})`;
const TABLE_HEAD = "#163A7A";
const TOI_DA = 50;
const SONG_SONG = 10; // số ảnh OCR cùng lúc (khớp số worker OCR_WORKERS ở backend)

const TRANG_THAI = {
  cho: { label: "Chờ đọc", bg: "#EEF2F7", color: "#64748B", icon: <FaRotate /> },
  dang: { label: "Đang đọc", bg: C.soft, color: C.sidebar, icon: <Spin size="small" /> },
  hop_le: { label: "Hợp lệ", bg: "#DCF5E5", color: C.success, icon: <FaCircleCheck /> },
  can_kiem_tra: { label: "Cần kiểm tra", bg: "#FFEBD6", color: "#E8730C", icon: <FaTriangleExclamation /> },
  trung: { label: "Trùng CCCD", bg: "#FFEBD6", color: "#E8730C", icon: <FaTriangleExclamation /> },
  loi: { label: "Không đọc được", bg: "#FDE2E2", color: C.danger, icon: <FaCircleXmark /> },
  dang_luu: { label: "Đang lưu", bg: C.soft, color: C.sidebar, icon: <Spin size="small" /> },
  da_luu: { label: "Đã lưu", bg: "#E4E9FF", color: C.purple, icon: <FaFloppyDisk /> },
  luu_loi: { label: "Lưu lỗi", bg: "#FDE2E2", color: C.danger, icon: <FaCircleXmark /> },
  chan_dung: { label: "Chân dung chưa ghép", bg: "#FFF1D6", color: "#B45309", icon: <FaUser /> },
};

const fmtNgay = (iso) => (iso ? dayjs(iso).format("DD/MM/YYYY") : "");
/** "DD/MM/YYYY" (hoặc D/M/YYYY, DD-MM-YYYY) -> "YYYY-MM-DD"; sai -> null */
const docNgay = (s) => {
  const m = String(s || "").trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return dayjs(iso).isValid() && dayjs(iso).format("YYYY-MM-DD") === iso ? iso : null;
};
const anCccd = (s) => (s && s.length > 8 ? `${s.slice(0, 8)}****` : s || "");

/** Thiếu trường nào -> cần kiểm tra */
function thieuTruong(d) {
  const t = [];
  if (!d.ho_ten) t.push("họ tên");
  if (!d.ngay_sinh) t.push("ngày sinh");
  if (!/^\d{12}$/.test(d.cccd || "")) t.push("số CCCD (12 số)");
  if (!d.dia_chi) t.push("địa chỉ");
  return t;
}

/** Trạng thái sau khi đọc / sửa: thiếu trường, độ tin cậy thấp, đánh dấu tay hoặc trùng CCCD trong lô */
function tinhTrangThai(it, ds, kem) {
  if (["cho", "dang"].includes(it.trang_thai)) return it.trang_thai;
  if (it.la_cd) return "chan_dung";
  if (["loi", "dang_luu", "da_luu"].includes(it.trang_thai)) return it.trang_thai;
  if (it.d.cccd && ds.some((x) => x.id !== it.id && x.id < it.id && !x.la_cd && x.d.cccd === it.d.cccd && x.trang_thai !== "loi")) return "trung";
  if (it.danh_dau || thieuTruong(it.d).length || (it.nguon === "ocr" && it.tin_cay < 55) || (kem && !it.cd_id)) return "can_kiem_tra";
  return "hop_le";
}

/**
 * Chế độ "CCCD + chân dung": ảnh không đọc ra số CCCD = ảnh chân dung, tự ghép với ảnh CCCD đứng ngay trước
 * (hoặc ngay sau) theo thứ tự tải lên. gan_cho: undefined = tự ghép · 0 = không ghép · id = ghép tay với ảnh CCCD đó.
 * Gắn: la_cd (là ảnh chân dung), cd_id (ảnh CCCD -> id ảnh chân dung), cua_id (ảnh chân dung -> id ảnh CCCD) + trạng thái.
 */
function chuanHoa(list, kem) {
  const ds = list.map((x) => ({ ...x, la_cd: !!kem && (x.loai_tay ? x.loai_tay === "cd" : !!x.tu_dong_cd) }));
  const cdCua = new Map(); // id ảnh CCCD -> id ảnh chân dung
  const cuaCd = new Map(); // id ảnh chân dung -> id ảnh CCCD
  if (kem) {
    const byId = new Map(ds.map((x) => [x.id, x]));
    const laCccd = (x) => x && !x.la_cd && !["cho", "dang"].includes(x.trang_thai);
    const noi = (p, c) => { cdCua.set(c.id, p.id); cuaCd.set(p.id, c.id); };
    // ghép tay trước
    for (const p of ds) {
      if (!p.la_cd || !p.gan_cho) continue;
      const c = byId.get(p.gan_cho);
      if (laCccd(c) && !cdCua.has(c.id)) noi(p, c);
    }
    // tự ghép: ảnh đứng ngay trước, không được thì ngay sau
    ds.forEach((p, i) => {
      const ghepTay = p.gan_cho === 0 || (p.gan_cho != null && byId.has(p.gan_cho)); // ghép tay còn hiệu lực
      if (!p.la_cd || ghepTay) return;
      if (p.trang_thai === "cho" || p.trang_thai === "dang") return;
      const c = [ds[i - 1], ds[i + 1]].find((x) => laCccd(x) && !cdCua.has(x.id) && x.trang_thai !== "da_luu");
      if (c) noi(p, c);
    });
  }
  const moi = ds.map((x) => ({ ...x, cd_id: cdCua.get(x.id) || null, cua_id: cuaCd.get(x.id) || null }));
  return moi.map((x) => ({ ...x, trang_thai: tinhTrangThai(x, moi, kem) }));
}

const CHE_DO_KEY = "nhap-cccd-che-do";

function StatCard({ icon, label, value, sub, color, bg }) {
  return (
    <div className="relative flex h-[86px] items-center gap-3.5 overflow-hidden rounded-2xl border border-white px-4" style={{ background: bg, boxShadow: SHADOW }}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[22px] text-white" style={{ background: color, boxShadow: `0 6px 14px ${color}55` }}>{icon}</span>
      <div className="min-w-0">
        <div className="truncate text-[14.5px] font-bold" style={{ color: C.title }}>{label}</div>
        <div className="text-[26px] font-extrabold leading-tight tabular-nums" style={{ color: C.title }}>{value}</div>
        {sub && <div className="text-[12.5px]" style={{ color: C.text }}>{sub}</div>}
      </div>
      <span className="pointer-events-none absolute -bottom-2 right-3 text-[56px]" style={{ color, opacity: 0.12 }}>{icon}</span>
    </div>
  );
}

function Buoc({ so, label, active, done, disabled, onClick }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`flex items-center gap-2 rounded-full border-2 px-3 py-1.5 transition ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-blue-50"}`}
      style={{ borderColor: active ? C.primary : "transparent", background: active ? "#fff" : undefined, boxShadow: active ? SHADOW : undefined }}>
      <span className="flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-extrabold"
        style={active || done ? { background: done ? C.success : C.primary, color: "#fff", boxShadow: `0 4px 12px ${done ? C.success : C.primary}55` } : { background: "#E3EAF5", color: C.sub }}>
        {done ? <FaCheck /> : so}
      </span>
      <span className="whitespace-nowrap text-[14px] font-bold" style={{ color: active ? C.title : done ? C.text : C.sub }}>{label}</span>
    </button>
  );
}

function TTTag({ value }) {
  const m = TRANG_THAI[value];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[12.5px] font-semibold" style={{ background: m.bg, color: m.color }}>
      {m.icon} {m.label}
    </span>
  );
}

function Dong({ label, children }) {
  return (
    <div className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2 py-1 text-[13.5px]">
      <span style={{ color: C.text }}>{label}</span>
      {children}
    </div>
  );
}

/**
 * vaoKhoa = true: mở từ màn "Vào khóa" (Nhập DS hàng loạt) — học viên lưu xong được đưa thẳng vào danh sách Vào khóa
 * (không chờ kế toán thu phí).
 */
export default function NhapAnhCccd({ vaoKhoa = false }) {
  // vào từ màn Vào khóa ô tô (?ve=oto) -> quay về đúng màn đó
  const tuOto = vaoKhoa && new URLSearchParams(window.location.search).get("ve") === "oto";
  const trangVe = vaoKhoa ? (tuOto ? "/xep-lop-o-to" : "/xep-lop-hoc-vien") : "/tiep-nhan-ho-so";
  // Vào khóa ô tô -> chỉ hạng ô tô; Vào khóa mô tô -> chỉ hạng mô tô; Tiếp sinh -> tất cả
  const loaiHinhOpts = vaoKhoa ? LOAI_HINH_OPTIONS.filter((o) => !!o.oto === tuOto) : LOAI_HINH_OPTIONS;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const now = useNow();
  const inputRef = useRef(null);
  const [ds, setDs] = useState([]); // { id, file, url, trang_thai, d, nguon, tin_cay, danh_dau, loi, ho_so_id, da_ton_tai }
  const [chonId, setChonId] = useState(null);
  const [checked, setChecked] = useState([]);
  const [search, setSearch] = useState("");
  const [keoTha, setKeoTha] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [buoc, setBuoc] = useState(1); // 1 Tải ảnh · 2 Kiểm tra & sửa · 3 Xác nhận & lưu · 4 Hoàn tất
  const [chung, setChung] = useState({ loai_hinh: loaiHinhOpts[0].value, kham_suc_khoe: KHAM_SK_TRUNG_TAM, dau_moi: vaoKhoa ? new URLSearchParams(window.location.search).get("dau_moi") || "" : "", bo_trung: true });
  // Cách đọc ảnh: "cccd" = chỉ đọc CCCD · "kem_cd" = CCCD + ảnh chân dung (tải theo cặp, tự ghép)
  const [cheDo, setCheDoState] = useState(() => (localStorage.getItem(CHE_DO_KEY) === "kem_cd" ? "kem_cd" : "cccd"));
  const kem = cheDo === "kem_cd";
  const kemRef = useRef(kem);
  const setCheDo = (v) => {
    setCheDoState(v);
    kemRef.current = v === "kem_cd";
    localStorage.setItem(CHE_DO_KEY, v);
  };
  const toiDa = kem ? TOI_DA * 2 : TOI_DA;
  const anhCdRef = useRef(null); // chọn ảnh chân dung từ máy cho HV đang xem
  const dsRef = useRef(ds);
  useEffect(() => {
    dsRef.current = ds;
  }, [ds]);
  const idRef = useRef(1);
  const fileRef = useRef(new Map()); // id -> File (hàng đợi OCR đọc từ đây, không phụ thuộc lần render)

  const { data: dmRes } = useQuery({ queryKey: ["tiep-sinh-dau-moi"], queryFn: getDauMoiTiepSinh, staleTime: 60000 });
  // Vào khóa: chọn CTV trong danh sách tạo ở màn Quản lý CTV
  const { data: ctvRes } = useQuery({ queryKey: ["xl-dau-moi"], queryFn: getXlDauMoi, enabled: vaoKhoa, staleTime: 0 });
  const ctvOptions = (ctvRes?.data?.data || []).map((d) => ({ value: d.ten, label: `${d.ten} (${d.ma})`, tim: boDau(`${d.ten} ${d.ma} ${d.dien_thoai || ""}`) }));
  const nhanDm = vaoKhoa ? "CTV" : "đầu mối";
  // Vào khóa: bắt buộc chọn CTV trước khi xác nhận & lưu
  const [loiCtv, setLoiCtv] = useState(false);
  const thieuCtv = vaoKhoa && !chung.dau_moi;
  const canChonCtv = () => {
    if (!thieuCtv) return false;
    setLoiCtv(true);
    setBuoc(1);
    message.error("Cần phải chọn cộng tác viên (CTV) trước khi xác nhận và lưu");
    return true;
  };
  const dauMoiOptions = (dmRes?.data || []).filter((d) => !chung.dau_moi || boDau(d.ten).includes(boDau(chung.dau_moi))).slice(0, 12).map((d) => ({ value: d.ten }));

  // Giải phóng URL ảnh khi rời trang
  useEffect(() => () => dsRef.current.forEach((x) => URL.revokeObjectURL(x.url)), []);

  const capNhat = (id, thay) => setDs((cu) =>
    chuanHoa(cu.map((x) => (x.id === id ? { ...x, ...(typeof thay === "function" ? thay(x) : thay) } : x)), kemRef.current));

  /** Ghép ảnh chân dung pId với ảnh CCCD cId (cId = 0: bỏ ghép). Ảnh chân dung cũ của cId thành "chưa ghép". */
  const ghep = (pId, cId) => setDs((cu) =>
    chuanHoa(cu.map((x) => (x.id === pId ? { ...x, gan_cho: cId } : cId && x.la_cd && x.cua_id === cId ? { ...x, gan_cho: 0 } : x)), kemRef.current));

  /** Chọn ảnh chân dung từ máy cho ảnh CCCD cId (không cần đọc OCR) */
  const themAnhCd = (file, cId) => {
    if (!file || !/^image\//.test(file.type)) return message.warning("Chỉ nhận file ảnh");
    const p = { id: idRef.current++, file, url: URL.createObjectURL(file), trang_thai: "chan_dung", d: {}, nguon: null, tin_cay: 0, danh_dau: false, loai_tay: "cd", gan_cho: cId };
    fileRef.current.set(p.id, file);
    setDs((cu) => chuanHoa([...cu.map((x) => (x.la_cd && x.cua_id === cId ? { ...x, gan_cho: 0 } : x)), p], kemRef.current));
  };

  // ─── Nhận diện (OCR) lần lượt, tối đa SONG_SONG ảnh cùng lúc ───
  const hangDoi = useRef([]);
  const dangChay = useRef(0);
  const chayTiep = () => {
    while (dangChay.current < SONG_SONG && hangDoi.current.length) {
      const id = hangDoi.current.shift();
      const file = fileRef.current.get(id);
      if (!file) continue;
      dangChay.current += 1;
      capNhat(id, { trang_thai: "dang" });
      ocrAnhCccd([file])
        .then((r) => {
          const d = r?.data?.data || {};
          // không đọc ra số CCCD -> coi là ảnh chân dung (chỉ dùng ở chế độ CCCD + chân dung)
          capNhat(id, { trang_thai: "hop_le", d: { ...d }, nguon: r?.data?.nguon, tin_cay: r?.data?.do_tin_cay ?? 0, loi: null, tu_dong_cd: !/^\d{12}$/.test(d.cccd || "") });
        })
        .catch((e) => capNhat(id, { trang_thai: "loi", loi: errMsg(e, "Không đọc được ảnh"), tu_dong_cd: true }))
        .finally(() => {
          dangChay.current -= 1;
          chayTiep();
        });
    }
  };
  const docLai = (ids) => {
    ids.forEach((id) => capNhat(id, { trang_thai: "cho", loi: null }));
    hangDoi.current.push(...ids);
    setTimeout(chayTiep, 0);
  };

  const themAnh = (files) => {
    const anh = [...files].filter((f) => /^image\//.test(f.type));
    if (anh.length < files.length) message.warning("Chỉ nhận file ảnh (JPG, PNG...) — đã bỏ qua file khác");
    // CCCD + chân dung: xếp theo tên file để 2 ảnh của cùng 1 HV đứng cạnh nhau
    if (kem) anh.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const conCho = toiDa - ds.filter((x) => x.trang_thai !== "da_luu").length;
    if (anh.length > conCho) message.warning(`Tối đa ${toiDa} ảnh/lần — chỉ lấy ${Math.max(0, conCho)} ảnh đầu`);
    const moi = anh.slice(0, Math.max(0, conCho)).map((file) => ({
      id: idRef.current++, file, url: URL.createObjectURL(file), trang_thai: "cho", d: {}, nguon: null, tin_cay: 0, danh_dau: false,
    }));
    if (!moi.length) return;
    moi.forEach((x) => fileRef.current.set(x.id, x.file));
    setDs((cu) => [...cu, ...moi]);
    if (!chonId) setChonId(moi[0].id);
    setBuoc(2); // vừa tải ảnh -> sang bước kiểm tra (vẫn xem được tiến độ đọc)
    hangDoi.current.push(...moi.map((x) => x.id));
    setTimeout(chayTiep, 0);
  };

  const xoa = (ids) => {
    hangDoi.current = hangDoi.current.filter((id) => !ids.includes(id));
    ids.forEach((id) => fileRef.current.delete(id));
    setDs((cu) => {
      cu.filter((x) => ids.includes(x.id)).forEach((x) => URL.revokeObjectURL(x.url));
      return chuanHoa(cu.filter((x) => !ids.includes(x.id)), kemRef.current);
    });
    setChecked((c) => c.filter((id) => !ids.includes(id)));
  };

  const lamMoi = () => {
    if (!ds.length) return;
    Modal.confirm({
      title: "Làm mới dữ liệu?",
      content: "Xoá toàn bộ ảnh và kết quả nhận diện trong lô này (hồ sơ đã lưu vẫn giữ nguyên).",
      okText: "Làm mới",
      okButtonProps: { danger: true },
      onOk: () => {
        hangDoi.current = [];
        fileRef.current.clear();
        ds.forEach((x) => URL.revokeObjectURL(x.url));
        setDs([]);
        setChecked([]);
        setChonId(null);
        setBuoc(1);
      },
    });
  };

  const danhDau = () => {
    if (!checked.length) return message.info("Tick chọn các dòng cần đánh dấu");
    const tatCa = checked.every((id) => ds.find((x) => x.id === id)?.danh_dau);
    checked.forEach((id) => capNhat(id, { danh_dau: !tatCa }));
    setChecked([]);
  };

  // ─── Lưu thành hồ sơ ───
  const choLuu = ds.filter((x) => ["hop_le", "can_kiem_tra", "luu_loi"].includes(x.trang_thai) || (x.trang_thai === "trung" && !chung.bo_trung));
  const luu = () => {
    if (canChonCtv()) return;
    const thieuTen = choLuu.filter((x) => !x.d.ho_ten);
    const luuDs = choLuu.filter((x) => x.d.ho_ten);
    if (!luuDs.length) return message.warning("Chưa có hồ sơ nào đủ họ tên để lưu");
    const canKt = luuDs.filter((x) => x.trang_thai === "can_kiem_tra").length;
    Modal.confirm({
      title: `Lưu ${luuDs.length} hồ sơ?`,
      content: (
        <div className="text-[14px]">
          <div>Áp dụng chung: <b>{chung.loai_hinh}</b> · {chung.kham_suc_khoe} · {nhanDm} <b>{chung.dau_moi || DAU_MOI_MAC_DINH}</b></div>
          {vaoKhoa && <div className="mt-1 font-semibold text-purple-700">Lưu xong, toàn bộ học viên được đưa vào danh sách Vào khóa và tự gửi lên kế toán (bên gửi: Đào tạo).</div>}
          {canKt > 0 && <div className="mt-1 text-orange-600">{canKt} hồ sơ đang “Cần kiểm tra” — vẫn lưu, NV bổ sung sau ở màn Tiếp nhận hồ sơ.</div>}
          {thieuTen.length > 0 && <div className="mt-1 text-red-500">{thieuTen.length} ảnh chưa có họ tên — bỏ qua.</div>}
          {chung.bo_trung && ds.some((x) => x.trang_thai === "trung") && <div className="mt-1 text-slate-600">Bỏ qua ảnh trùng CCCD trong lô.</div>}
          {kem && (
            <div className="mt-1 text-slate-600">
              {luuDs.filter((x) => x.cd_id).length} hồ sơ kèm ảnh chân dung
              {luuDs.some((x) => !x.cd_id) && <span className="text-orange-600"> · {luuDs.filter((x) => !x.cd_id).length} hồ sơ chưa có ảnh (chụp bổ sung sau)</span>}
              {ds.some((x) => x.la_cd && !x.cua_id) && <span className="text-orange-600"> · {ds.filter((x) => x.la_cd && !x.cua_id).length} ảnh chân dung chưa ghép sẽ bỏ qua</span>}
            </div>
          )}
          <div className="mt-1 text-slate-500">CCCD đã có hồ sơ đang mở → cập nhật vào hồ sơ cũ, không tạo mới.</div>
        </div>
      ),
      okText: "Xác nhận lưu",
      onOk: async () => {
        setDangLuu(true);
        let ok = 0;
        let loi = 0;
        let soAnh = 0;
        const daLuuIds = [];
        for (const it of luuDs) {
          capNhat(it.id, { trang_thai: "dang_luu" });
          try {
            const r = await taoHoSo({
              ...it.d,
              loai_hinh: it.loai_hinh || chung.loai_hinh,
              hang: hangTuLoaiHinh(it.loai_hinh || chung.loai_hinh),
              kham_suc_khoe: it.kham_suc_khoe || chung.kham_suc_khoe,
              dau_moi: chung.dau_moi || undefined,
              nguon: "cccd",
              da_doi_chieu_cccd: it.nguon === "qr",
              ...(vaoKhoa ? { vao_khoa: true } : {}),
            });
            if (r?.data?.id) daLuuIds.push(r.data.id);
            // kèm ảnh chân dung đã ghép -> lưu làm ảnh hồ sơ (tên file = mã hồ sơ)
            let loiAnh = null;
            const cd = it.cd_id && dsRef.current.find((x) => x.id === it.cd_id);
            if (cd && r?.data?.id) {
              try {
                await capNhatAnhHoSo(r.data.id, await fileToPortraitDataUrl(cd.file));
                soAnh += 1;
              } catch (e) {
                loiAnh = `Đã lưu hồ sơ nhưng chưa lưu được ảnh chân dung: ${errMsg(e, "lỗi")}`;
              }
            }
            capNhat(it.id, { trang_thai: "da_luu", ho_so_id: r?.data?.id, ma_ho_so: r?.data?.ma_ho_so, da_ton_tai: !!r?.data?.da_ton_tai, loi: loiAnh });
            ok += 1;
          } catch (e) {
            capNhat(it.id, { trang_thai: "luu_loi", loi: errMsg(e, "Lưu thất bại") });
            loi += 1;
          }
        }
        // Đào tạo nhập DS hàng loạt -> tự gửi kế toán thành 1 đợt (mã DT...), kế toán biết bên gửi là Đào tạo
        let dotKt = null;
        if (vaoKhoa && daLuuIds.length) {
          try {
            const g = await xlGuiKeToan({ ids: daLuuIds, ghi_chu: `Nhập DS hàng loạt (Vào khóa)${chung.dau_moi ? ` — CTV ${chung.dau_moi}` : ""}` });
            dotKt = g?.data;
            qc.invalidateQueries({ queryKey: ["kt-dot"] });
          } catch (e) {
            message.error(errMsg(e, "Lưu xong nhưng chưa gửi được kế toán"));
          }
        }
        setDangLuu(false);
        setChecked([]);
        setBuoc(4);
        qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
        qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
        if (vaoKhoa) {
          qc.invalidateQueries({ queryKey: ["xl-du-dk"] });
          qc.invalidateQueries({ queryKey: ["xl-dau-moi"] });
        }
        const guiKt = dotKt?.dot ? ` — đã gửi kế toán ${dotKt.dot.so_hv} hồ sơ (đợt ${dotKt.dot.ma_dot})` : "";
        const kemAnh = soAnh ? ` (${soAnh} hồ sơ kèm ảnh chân dung)` : "";
        if (loi) message.warning(`Đã lưu ${ok} hồ sơ${kemAnh}, ${loi} hồ sơ lỗi${guiKt}`);
        else message.success(`Đã lưu ${ok} hồ sơ${kemAnh}${guiKt}`, 6);
      },
    });
  };

  const xuatExcel = async () => {
    if (!ds.length) return message.info("Chưa có dữ liệu");
    const tatCa = ds.map((x, i) => ({
      STT: i + 1, "Tên ảnh": x.file.name, "Họ và tên": x.d.ho_ten || "", "Ngày sinh": fmtNgay(x.d.ngay_sinh), "Giới tính": x.d.gioi_tinh || "",
      "Số CCCD": x.d.cccd || "", "Ngày cấp": fmtNgay(x.d.ngay_cap_cccd), "Địa chỉ": x.d.dia_chi || "", "Trạng thái": TRANG_THAI[x.trang_thai].label,
      "Mã hồ sơ": x.ma_ho_so || "",
      ...(kem ? { "Ảnh chân dung": x.la_cd ? "(là ảnh chân dung)" : ds.find((p) => p.id === x.cd_id)?.file.name || "" } : {}),
    }));
    const data = await chonCotExcel(tatCa, "nhap-anh-cccd");
    if (!data) return;
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Nhan dien CCCD");
    XLSX.writeFile(wb, `nhap-anh-cccd-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`);
  };

  // ─── Số liệu ───
  const dem = useMemo(() => {
    const c = (k) => ds.filter((x) => k.includes(x.trang_thai)).length;
    return {
      tong: ds.length,
      hv: ds.filter((x) => !x.la_cd).length, // số ảnh CCCD (học viên)
      cd: c(["chan_dung"]),
      cd_le: ds.filter((x) => x.la_cd && !x.cua_id).length,
      xong: c(["hop_le", "can_kiem_tra", "trung", "loi", "dang_luu", "da_luu", "luu_loi", "chan_dung"]),
      hop_le: c(["hop_le", "da_luu"]),
      can_kt: c(["can_kiem_tra", "trung", "loi", "luu_loi"]),
      da_luu: c(["da_luu"]),
      dang_doc: c(["cho", "dang"]),
    };
  }, [ds]);
  const pct = (n) => (dem.hv ? `${Math.round((n / dem.hv) * 100)}%` : "0%");
  // Bước được phép mở: có ảnh -> 2, đọc xong -> 3, đã lưu -> 4
  const maxBuoc = !ds.length ? 1 : dem.dang_doc ? 2 : dem.da_luu ? 4 : 3;
  const BUOC = ["Tải ảnh CCCD", "Kiểm tra & chỉnh sửa", "Xác nhận & lưu", "Hoàn tất"];

  const q = boDau(search);
  // ảnh chân dung đã ghép không hiện thành dòng riêng (hiện ở cột "Chân dung" của ảnh CCCD)
  const rows = ds.filter((x) => !x.cua_id && (!q || [x.d.ho_ten, x.d.cccd, x.file.name].some((v) => boDau(v).includes(q))));
  const theoId = new Map(ds.map((x) => [x.id, x]));
  const it = ds.find((x) => x.id === chonId) || null;
  const khoaSua = it && ["dang", "dang_luu", "da_luu"].includes(it.trang_thai);
  const suaTruong = (k, v) => capNhat(it.id, (x) => ({ d: { ...x.d, [k]: v } }));

  const columns = [
    { title: "STT", width: 50, align: "center", render: (_, __, i) => i + 1 },
    {
      title: "Ảnh CCCD", width: 86, align: "center",
      render: (_, r) => <img src={r.url} alt={r.file.name} className="mx-auto h-9 w-[64px] rounded object-cover" style={{ border: `1px solid ${C.border}` }} />,
    },
    ...(kem ? [{
      title: "Chân dung", width: 80, align: "center",
      render: (_, r) => {
        if (r.la_cd) return <span className="text-[12px]" style={{ color: C.sub }}>—</span>;
        const p = theoId.get(r.cd_id);
        return p
          ? <img src={p.url} alt="Chân dung" className="mx-auto h-11 w-[33px] rounded object-cover" style={{ border: `1px solid ${C.border}` }} />
          : <Tooltip title="Chưa có ảnh chân dung — bấm Sửa để ghép"><span className="text-[12px] font-semibold" style={{ color: "#E8730C" }}>Chưa có</span></Tooltip>;
      },
    }] : []),
    { title: "Họ và tên", width: 170, ellipsis: true, render: (_, r) => <b style={{ color: C.title }}>{r.d.ho_ten || <span className="font-normal" style={{ color: C.sub }}>—</span>}</b> },
    { title: "Ngày sinh", width: 100, align: "center", render: (_, r) => fmtNgay(r.d.ngay_sinh) || "—" },
    { title: "Số CCCD", width: 125, render: (_, r) => <span className="tabular-nums">{anCccd(r.d.cccd) || "—"}</span> },
    {
      title: "Hạng", width: 66, align: "center",
      render: (_, r) => {
        const lh = r.loai_hinh || chung.loai_hinh;
        const h = /A\.02/.test(lh) ? "A.02" : hangTuLoaiHinh(lh);
        return r.loai_hinh || r.kham_suc_khoe
          ? <Tooltip title={`Riêng HV này: ${lh} · ${r.kham_suc_khoe || chung.kham_suc_khoe}`}><b style={{ color: C.primary }}>{h}*</b></Tooltip>
          : h;
      },
    },
    {
      title: "Trạng thái", width: 140, align: "center",
      render: (_, r) => (
        <Tooltip title={r.trang_thai === "chan_dung" ? "Ảnh không có số CCCD — coi là ảnh chân dung. Bấm Sửa để ghép với học viên" : r.loi || (r.trang_thai === "can_kiem_tra" ? (r.danh_dau ? "Đã đánh dấu cần kiểm tra" : thieuTruong(r.d).length ? `Thiếu: ${thieuTruong(r.d).join(", ")}` : kem && !r.cd_id ? "Chưa có ảnh chân dung" : `Độ tin cậy thấp (${r.tin_cay}%)`) : r.da_ton_tai ? "CCCD đã có hồ sơ — đã cập nhật vào hồ sơ cũ" : r.ma_ho_so)}>
          <span><TTTag value={r.trang_thai} /></span>
        </Tooltip>
      ),
    },
    {
      title: "Thao tác", width: 108, align: "center",
      render: (_, r) => (
        <div className="flex items-center justify-center gap-1.5">
          <button type="button" onClick={(e) => { e.stopPropagation(); setChonId(r.id); }}
            className="flex h-7 items-center gap-1 rounded-md border px-2 text-[12.5px] font-semibold transition hover:bg-blue-50" style={{ borderColor: "#b9d5fb", color: C.primary }}>
            <FaPen /> Sửa
          </button>
          {r.trang_thai !== "da_luu" && (
            <Tooltip title="Bỏ ảnh này">
              <button type="button" aria-label="Bỏ ảnh" onClick={(e) => { e.stopPropagation(); xoa([r.id, r.cd_id].filter(Boolean)); }} className="text-[13px] hover:opacity-70" style={{ color: C.danger }}>
                <FaTrashCan />
              </button>
            </Tooltip>
          )}
        </div>
      ),
    },
  ];

  const nutDuoi = "flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 text-[14.5px] font-bold transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";
  const nutTrang = { background: "#fff", borderColor: C.border, color: C.sidebar };
  const nutXanh = { background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, borderColor: C.primary, color: "#fff", boxShadow: `0 6px 14px ${C.primary}44` };
  const nutLuu = { background: "linear-gradient(180deg, #2fc46c, #148a3f)", borderColor: "#148a3f", color: "#fff", boxShadow: "0 6px 14px rgba(22,163,74,0.3)" };
  const CARD = "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-white";
  const cardStyle = { borderColor: C.border, boxShadow: SHADOW };

  /** Bảng dữ liệu nhận diện (dùng ở cả 4 bước, mỗi bước một tập dòng) */
  const bang = (tieuDe, dsDong, { chon = true, rong = "Chưa có ảnh — kéo thả hoặc bấm “Chọn nhiều ảnh”" } = {}) => (
    <div className={CARD} style={cardStyle}>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2 text-white" style={{ background: HEAD }}>
        <span className="flex-1 text-[16px] font-bold">{tieuDe} ({dsDong.length})</span>
        <Input allowClear size="middle" placeholder="Tìm theo họ tên, CCCD..." prefix={<FaMagnifyingGlass style={{ color: C.sub }} />}
          value={search} onChange={(e) => setSearch(e.target.value)} className="!w-[230px]" />
        <button type="button" onClick={xuatExcel} className="flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[13.5px] font-semibold" style={{ color: C.title }}>
          <FaFileExcel className="text-green-600" /> Xuất Excel
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2">
        <Table rowKey="id" size="small" pagination={false} dataSource={dsDong} columns={columns} scroll={{ x: 940 }} sticky
          rowSelection={chon ? { selectedRowKeys: checked, onChange: setChecked, columnWidth: 40 } : undefined}
          onRow={(r) => ({ onClick: () => { setChonId(r.id); if (buoc === 1 || buoc === 3) setBuoc(2); }, className: "cursor-pointer" })}
          rowClassName={(r) => (r.id === chonId ? "[&>td]:!bg-[#EAF3FF]" : "")}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={rong} /> }}
          components={{ header: { cell: (props) => <th {...props} style={{ ...props.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 13, whiteSpace: "nowrap" }} /> } }}
          className="[&_.ant-table-tbody>tr.ant-table-row>td]:!text-[13.5px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]" />
      </div>
    </div>
  );

  /** Cột trái: tải ảnh + thông tin áp dụng chung (bước 1 và 2) */
  const khungTrai = (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <div className="shrink-0 overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
            <div className="flex items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}><FaCloudArrowUp /> Tải ảnh CCCD</div>
            <div className="p-3">
              <div role="button" tabIndex={0} onClick={() => inputRef.current?.click()} onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setKeoTha(true); }} onDragLeave={() => setKeoTha(false)}
                onDrop={(e) => { e.preventDefault(); setKeoTha(false); themAnh(e.dataTransfer.files); }}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-3 py-5 text-center transition"
                style={{ borderColor: keoTha ? C.primary : "#b9d5fb", background: keoTha ? C.soft : C.bg2 }}>
                <FaImages className="text-[34px]" style={{ color: C.primary }} />
                <div className="text-[14px] font-semibold" style={{ color: C.title }}>Kéo thả ảnh vào đây<br />hoặc chọn file</div>
                <div className="text-[12px]" style={{ color: C.sub }}>
                  JPG, PNG · tối đa {toiDa} ảnh/lần · {kem ? "mỗi HV 1 ảnh CCCD + 1 ảnh chân dung" : "mỗi ảnh 1 học viên"}
                </div>
              </div>
              <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { themAnh(e.target.files); e.target.value = ""; }} />
              <button type="button" onClick={() => inputRef.current?.click()}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-[14.5px] font-bold text-white transition hover:brightness-110"
                style={{ background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, color: "#fff", boxShadow: `0 6px 14px ${C.primary}44` }}>
                <FaImages /> Chọn nhiều ảnh
              </button>
              {dem.tong > 0 && (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[12.5px]" style={{ color: C.text }}>
                    <span className="flex items-center gap-1.5"><FaCircleCheck style={{ color: C.success }} /> Đã chọn: {dem.tong} ảnh</span>
                    <span>Đã đọc {dem.xong}/{dem.tong}</span>
                  </div>
                  <Progress percent={Math.round((dem.xong / dem.tong) * 100)} showInfo={false} size={["100%", 6]} strokeColor={C.success} className="!m-0" />
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
            <div className="flex items-center gap-2.5 rounded-t-2xl px-4 py-2.5 text-[15px] font-bold" style={{ background: C.soft, color: C.title }}>
              <FaGear style={{ color: C.primary }} /> Tùy chọn đọc ảnh
            </div>
            <div className="flex flex-col gap-2 p-3">
              {[
                { v: "cccd", label: "Chỉ đọc ảnh CCCD", the: [{ icon: <FaIdCard />, t: "CCCD", s: "1 ảnh / HV" }] },
                { v: "kem_cd", label: "Đọc ảnh CCCD và đính kèm ảnh chân dung", the: [{ icon: <FaIdCard />, t: "CCCD", s: "1 ảnh" }, { icon: <FaUser />, t: "Ảnh chân dung", s: "1 ảnh" }] },
              ].map((o) => {
                const on = cheDo === o.v;
                const khoa = ds.length > 0 && !on;
                return (
                  <Tooltip key={o.v} title={khoa ? "Đang có ảnh trong lô — bấm “Làm mới dữ liệu” để đổi cách đọc" : null}>
                    <button type="button" disabled={khoa} onClick={() => setCheDo(o.v)}
                      className={`w-full rounded-xl border-2 px-3 py-2 text-left transition ${khoa ? "cursor-not-allowed opacity-50" : "hover:bg-blue-50"}`}
                      style={{ borderColor: on ? C.primary : C.border, background: on ? C.bg2 : "#fff" }}>
                      <div className="flex items-center gap-2 text-[13.5px] font-bold" style={{ color: C.title }}>
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2" style={{ borderColor: on ? C.primary : "#b9c6d8" }}>
                          {on && <span className="h-2 w-2 rounded-full" style={{ background: C.primary }} />}
                        </span>
                        {o.label}
                      </div>
                      <div className="ml-6 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {o.the.map((t, i) => (
                          <span key={t.t} className="flex items-center gap-1.5 whitespace-nowrap">
                            {i > 0 && <FaPlus className="text-[10px]" style={{ color: C.sub }} />}
                            <span className="flex h-6 w-7 items-center justify-center rounded-md text-[14px]" style={{ background: C.soft, color: C.primary }}>{t.icon}</span>
                            <span className="text-[11.5px]" style={{ color: C.text }}><b>{t.t}</b> ({t.s})</span>
                          </span>
                        ))}
                      </div>
                    </button>
                  </Tooltip>
                );
              })}
              {kem && (
                <div className="rounded-lg px-2.5 py-1.5 text-[12px]" style={{ background: "#FFF6EC", color: "#9A4A00" }}>
                  Tải lên theo cặp: ảnh CCCD và ảnh chân dung của cùng 1 HV đứng cạnh nhau (xếp theo tên file). Ảnh không có số CCCD được coi là ảnh chân dung và tự ghép với ảnh CCCD bên cạnh; ghép sai thì bấm <b>Sửa</b> để đổi.
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
            <div className="flex items-center gap-2.5 rounded-t-2xl px-4 py-2.5 text-[15px] font-bold" style={{ background: C.soft, color: C.title }}>
              <FaGear style={{ color: C.primary }} /> Thông tin áp dụng chung
            </div>
            <div className="flex flex-col gap-2.5 p-3 text-[13.5px]">
              <label className="flex flex-col gap-1"><span style={{ color: C.text }}>Loại hình / hạng đăng ký</span>
                <Select value={chung.loai_hinh} onChange={(v) => setChung((s) => ({ ...s, loai_hinh: v }))} options={loaiHinhOpts.map((o) => ({ value: o.value, label: o.label }))} />
              </label>
              <label className="flex flex-col gap-1"><span style={{ color: C.text }}>Khám sức khoẻ</span>
                <Select value={chung.kham_suc_khoe} onChange={(v) => setChung((s) => ({ ...s, kham_suc_khoe: v }))} options={KHAM_SK_OPTIONS} />
              </label>
              {vaoKhoa ? (
                <label className="flex flex-col gap-1"><span style={{ color: C.text }}>CTV (cộng tác viên) <span className="text-red-500">*</span></span>
                  <Select value={chung.dau_moi || undefined} onChange={(v) => { setChung((s) => ({ ...s, dau_moi: v || "" })); if (v) setLoiCtv(false); }}
                    options={ctvOptions} allowClear showSearch status={loiCtv && thieuCtv ? "error" : undefined}
                    filterOption={(q, o) => o.tim.includes(boDau(q))}
                    placeholder="Bắt buộc chọn CTV"
                    notFoundContent={<span className="text-[13px]">Chưa có CTV — thêm ở màn Quản lý CTV</span>} />
                  {loiCtv && thieuCtv && <span className="text-[12.5px] text-red-500">Cần phải chọn cộng tác viên</span>}
                </label>
              ) : (
                <label className="flex flex-col gap-1"><span style={{ color: C.text }}>Đầu mối</span>
                  <AutoComplete value={chung.dau_moi} onChange={(v) => setChung((s) => ({ ...s, dau_moi: v }))} options={dauMoiOptions} allowClear
                    placeholder={`Để trống = ${DAU_MOI_MAC_DINH} (trung tâm)`} />
                </label>
              )}
              <Checkbox checked={chung.bo_trung} onChange={(e) => setChung((s) => ({ ...s, bo_trung: e.target.checked }))}>
                Tự động bỏ qua ảnh trùng CCCD
              </Checkbox>
            </div>
          </div>
    </div>
  );

  const chiTiet = (
    <div className={CARD} style={cardStyle}>
      <div className="flex shrink-0 items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
        <FaIdCard /> Chi tiết thông tin
      </div>
          <input ref={anhCdRef} aria-label="Chọn ảnh chân dung" type="file" accept="image/*" hidden onChange={(e) => { if (it) themAnhCd(e.target.files?.[0], it.id); e.target.value = ""; }} />
          {it?.la_cd ? (
            // Ảnh chân dung: chọn học viên để ghép
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="relative overflow-hidden rounded-xl" style={{ border: `1px solid ${C.border}`, background: C.bg2 }}>
                <Image src={it.url} alt={it.file.name} className="!h-[220px] !w-full object-contain" rootClassName="!block" />
                <span className="absolute bottom-2 right-2"><TTTag value="chan_dung" /></span>
              </div>
              <div className="mt-1 truncate text-[12px]" style={{ color: C.sub }}>{it.file.name}</div>
              <div className="mt-3 text-[13.5px] font-semibold" style={{ color: C.title }}>Ghép với học viên</div>
              <Select className="mt-1 w-full" showSearch allowClear placeholder="Chọn ảnh CCCD của học viên" value={it.cua_id || undefined}
                onChange={(v) => ghep(it.id, v || 0)}
                filterOption={(s, o) => o.tim.includes(boDau(s))}
                options={ds.filter((x) => !x.la_cd && !["cho", "dang", "da_luu"].includes(x.trang_thai)).map((x) => ({
                  value: x.id,
                  tim: boDau(`${x.d.ho_ten || ""} ${x.d.cccd || ""} ${x.file.name}`),
                  label: `${x.d.ho_ten || x.file.name}${x.d.cccd ? ` · ${anCccd(x.d.cccd)}` : ""}${x.cd_id ? " (đã có ảnh — sẽ thay)" : ""}`,
                }))} />
              <button type="button" onClick={() => capNhat(it.id, { loai_tay: "cccd", gan_cho: undefined })}
                className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold hover:underline" style={{ color: C.primary }}>
                <FaIdCard /> Đây là ảnh CCCD, không phải chân dung
              </button>
            </div>
          ) : it ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="relative overflow-hidden rounded-xl" style={{ border: `1px solid ${C.border}`, background: C.bg2 }}>
                <Image src={it.url} alt={it.file.name} className="!h-[180px] !w-full object-contain" rootClassName="!block" />
                <span className="absolute bottom-2 right-2"><TTTag value={it.trang_thai} /></span>
              </div>
              <div className="mt-1 truncate text-[12px]" style={{ color: C.sub }}>{it.file.name}{it.nguon ? ` · ${it.nguon === "qr" ? "đọc QR" : `OCR ${it.tin_cay}%`}` : ""}</div>
              {it.loi && <div className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-[13px] text-red-600">{it.loi}</div>}
              {kem && (() => {
                const p = theoId.get(it.cd_id);
                const chuaGhep = ds.filter((x) => x.la_cd && !x.cua_id);
                return (
                  <div className="mt-2 flex gap-2.5 rounded-xl border p-2" style={{ borderColor: p ? "#BFE6CC" : "#FFD3A8", background: p ? "#F2FBF5" : "#FFF6EC" }}>
                    {p
                      ? <Image src={p.url} alt="Ảnh chân dung" width={66} height={88} className="rounded-md object-cover" />
                      : <span className="flex h-[88px] w-[66px] shrink-0 items-center justify-center rounded-md text-[26px]" style={{ background: "#FFE7CC", color: "#E8730C" }}><FaUser /></span>}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[12.5px]">
                      <b style={{ color: p ? C.success : "#B45309" }}>{p ? "Ảnh chân dung đã ghép" : "Chưa có ảnh chân dung"}</b>
                      {!khoaSua && (
                        <>
                          {chuaGhep.length > 0 && (
                            <Select size="small" placeholder={`Lấy ảnh chưa ghép (${chuaGhep.length})`} value={null} onChange={(v) => ghep(v, it.id)}
                              options={chuaGhep.map((x) => ({ value: x.id, label: x.file.name }))} />
                          )}
                          <div className="flex flex-wrap gap-x-3 gap-y-1">
                            <button type="button" onClick={() => anhCdRef.current?.click()} className="flex items-center gap-1 font-semibold hover:underline" style={{ color: C.primary }}>
                              <FaImages /> {p ? "Đổi ảnh" : "Chọn ảnh từ máy"}
                            </button>
                            {p && (
                              <button type="button" onClick={() => ghep(p.id, 0)} className="flex items-center gap-1 font-semibold hover:underline" style={{ color: C.danger }}>
                                <FaLinkSlash /> Bỏ ghép
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
              {it.trang_thai === "da_luu" && (
                <div className="mt-2 rounded-lg px-3 py-1.5 text-[13px]" style={{ background: "#EDE3FF", color: C.purple }}>
                  {it.da_ton_tai ? "CCCD đã có hồ sơ — đã cập nhật vào" : "Đã tạo"} hồ sơ <b>{it.ma_ho_so}</b>
                </div>
              )}
              <div className="mt-2">
                <Dong label="Họ và tên:"><Input disabled={khoaSua} value={it.d.ho_ten} onChange={(e) => suaTruong("ho_ten", e.target.value.toUpperCase())} /></Dong>
                <Dong label="Ngày sinh:">
                  <Input disabled={khoaSua} key={`ns${it.id}${it.trang_thai}`} defaultValue={fmtNgay(it.d.ngay_sinh)} placeholder="DD/MM/YYYY"
                    onBlur={(e) => suaTruong("ngay_sinh", docNgay(e.target.value))} status={it.d.ngay_sinh ? "" : "warning"} />
                </Dong>
                <Dong label="Giới tính:">
                  <Select disabled={khoaSua} value={it.d.gioi_tinh || undefined} onChange={(v) => suaTruong("gioi_tinh", v)} placeholder="Chọn"
                    options={[{ value: "Nam" }, { value: "Nữ" }]} />
                </Dong>
                <Dong label="Số CCCD:">
                  <Input disabled={khoaSua} value={it.d.cccd} maxLength={12} onChange={(e) => suaTruong("cccd", e.target.value.replace(/\D/g, ""))}
                    status={/^\d{12}$/.test(it.d.cccd || "") ? "" : "warning"} />
                </Dong>
                <Dong label="Ngày cấp:">
                  <Input disabled={khoaSua} key={`nc${it.id}${it.trang_thai}`} defaultValue={fmtNgay(it.d.ngay_cap_cccd)} placeholder="DD/MM/YYYY"
                    onBlur={(e) => suaTruong("ngay_cap_cccd", docNgay(e.target.value))} />
                </Dong>
                <Dong label="Địa chỉ:"><Input.TextArea disabled={khoaSua} autoSize={{ minRows: 2, maxRows: 3 }} value={it.d.dia_chi} onChange={(e) => suaTruong("dia_chi", e.target.value)} /></Dong>
                <Dong label="Loại hình:">
                  <Select disabled={khoaSua} allowClear value={it.loai_hinh || undefined} onChange={(v) => capNhat(it.id, { loai_hinh: v || null })}
                    placeholder={`Theo chung: ${chung.loai_hinh}`} options={loaiHinhOpts.map((o) => ({ value: o.value, label: o.label }))} />
                </Dong>
                <Dong label="Khám SK:">
                  <Select disabled={khoaSua} allowClear value={it.kham_suc_khoe || undefined} onChange={(v) => capNhat(it.id, { kham_suc_khoe: v || null })}
                    placeholder={`Theo chung: ${chung.kham_suc_khoe}`} options={KHAM_SK_OPTIONS} />
                </Dong>
              </div>
              {["loi", "luu_loi", "can_kiem_tra", "hop_le", "trung"].includes(it.trang_thai) && (
                <button type="button" onClick={() => docLai([it.id])} className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold hover:underline" style={{ color: C.primary }}>
                  <FaRotate /> Nhận diện lại ảnh này
                </button>
              )}
              {kem && !khoaSua && (
                <button type="button" onClick={() => capNhat(it.id, { loai_tay: "cd", gan_cho: undefined })}
                  className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold hover:underline" style={{ color: "#B45309" }}>
                  <FaLink /> Đây là ảnh chân dung, không phải CCCD
                </button>
              )}
              <div className="mt-3 flex gap-2 rounded-xl border px-3 py-2 text-[12.5px]" style={{ borderColor: "#FFD3A8", background: "#FFF6EC", color: "#9A4A00" }}>
                <FaCircleInfo className="mt-0.5 shrink-0" />
                <span>Vui lòng kiểm tra lại thông tin trước khi xác nhận lưu.{kem ? " Ảnh chân dung đã ghép được lưu vào hồ sơ (tên file = mã hồ sơ)." : " Ảnh chân dung chụp bổ sung ở màn Tiếp nhận hồ sơ."}</span>
              </div>
            </div>
          ) : (
            <Empty className="my-auto" image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chọn một dòng để xem & sửa" />
          )}
    </div>
  );

  const loc = (dsDong) => dsDong.filter((x) => !q || [x.d.ho_ten, x.d.cccd, x.file.name].some((v) => boDau(v).includes(q)));
  const dsLuu = loc(choLuu);
  const dsKetQua = loc(ds.filter((x) => ["da_luu", "luu_loi"].includes(x.trang_thai)));
  const boQua = ds.filter((x) => !x.la_cd && !choLuu.includes(x) && !["da_luu", "luu_loi"].includes(x.trang_thai));
  const soCapNhat = ds.filter((x) => x.da_ton_tai).length;
  const soLuuLoi = ds.filter((x) => x.trang_thai === "luu_loi").length;

  return (
    <div className="relative -m-4 flex h-[calc(100vh-64px)] min-h-[680px] flex-col gap-3 overflow-hidden px-4 pb-4 pt-3 sm:px-5"
      style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      {/* Tiêu đề + bước */}
      <div className="relative flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-[56px] w-[56px] items-center justify-center rounded-2xl text-[28px] text-white" style={{ background: `linear-gradient(160deg, ${C.light}, ${C.sidebar})`, boxShadow: `0 8px 18px ${C.primary}44` }}>
            <FaIdCard />
          </span>
          <div>
            <div className="text-[24px] font-extrabold leading-tight" style={{ color: C.title }}>{vaoKhoa ? "Nhập DS hàng loạt — Vào khóa" : "Nhập ảnh CCCD hàng loạt"}</div>
            <div className="text-[14px]" style={{ color: C.text }}>Tự động nhận diện thông tin và kiểm tra dữ liệu{vaoKhoa ? " · lưu xong đưa thẳng vào danh sách Vào khóa" : ""}</div>
          </div>
        </div>
        <div className="mx-auto flex flex-wrap items-center gap-3">
          {BUOC.map((t, i) => (
            <div key={t} className="flex items-center gap-2">
              {i > 0 && <span className="h-[2px] w-8 rounded" style={{ background: buoc > i ? C.primary : "#D5DFEE" }} />}
              <Buoc so={i + 1} label={t} active={buoc === i + 1} done={buoc > i + 1 || (i === 3 && dem.da_luu > 0 && !choLuu.length)}
                disabled={i + 1 > maxBuoc || dangLuu} onClick={() => setBuoc(i + 1)} />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white text-[19px]" style={{ boxShadow: SHADOW, color: C.primary }}><FaRegCalendarDays /></span>
          <div className="leading-tight" style={{ color: C.title }}>
            <div className="text-[13.5px]">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
            <div className="text-[20px] font-extrabold tabular-nums">{now.format("HH:mm:ss")}</div>
          </div>
        </div>
      </div>

      {/* Thẻ số liệu */}
      <div className="relative grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={<FaImages />} label="Tổng ảnh tải lên" value={dem.tong} sub={dem.dang_doc ? `đang đọc ${dem.dang_doc} ảnh…` : kem && dem.tong ? `${dem.hv} CCCD · ${dem.cd} chân dung${dem.cd_le ? ` (${dem.cd_le} chưa ghép)` : ""}` : "ảnh"} color={C.primary} bg="linear-gradient(100deg,#DDEBFF,#F2F8FF)" />
        <StatCard icon={<FaCircleCheck />} label="Nhận diện thành công" value={dem.hop_le} sub={`(${pct(dem.hop_le)})`} color={C.success} bg="linear-gradient(100deg,#DDF6E7,#F2FBF5)" />
        <StatCard icon={<FaTriangleExclamation />} label="Cần kiểm tra" value={dem.can_kt} sub={`(${pct(dem.can_kt)})`} color="#F08C00" bg="linear-gradient(100deg,#FFEBD6,#FFF6EC)" />
        <StatCard icon={<FaFloppyDisk />} label="Đã lưu" value={dem.da_luu} sub="hồ sơ" color={C.purple} bg="linear-gradient(100deg,#EDE3FF,#F7F2FF)" />
      </div>

      {/* Nội dung theo bước */}
      {buoc === 1 && (
        <div className="relative grid min-h-0 flex-1 gap-3 xl:grid-cols-[380px_minmax(0,1fr)]">
          {khungTrai}
          {bang("Ảnh đã tải lên", rows)}
        </div>
      )}
      {buoc === 2 && (
        // giữ khung tải ảnh + thông tin chung để vừa quét vừa đổi hạng / khám SK
        <div className="relative grid min-h-0 flex-1 gap-3 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
          {khungTrai}
          {bang("Danh sách dữ liệu nhận diện", rows)}
          {chiTiet}
        </div>
      )}
      {buoc === 3 && (
        <div className="relative grid min-h-0 flex-1 gap-3 xl:grid-cols-[340px_minmax(0,1fr)]">
          <div className={`${CARD} gap-3 overflow-y-auto p-4`} style={cardStyle}>
            <div className="text-[17px] font-bold" style={{ color: C.title }}>Tóm tắt trước khi lưu</div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl py-2" style={{ background: "#DCF5E5" }}>
                <div className="text-[24px] font-extrabold" style={{ color: C.success }}>{choLuu.length}</div>
                <div className="text-[12.5px]" style={{ color: C.success }}>Sẽ lưu</div>
              </div>
              <div className="rounded-xl py-2" style={{ background: "#FFEBD6" }}>
                <div className="text-[24px] font-extrabold" style={{ color: "#E8730C" }}>{choLuu.filter((x) => x.trang_thai === "can_kiem_tra").length}</div>
                <div className="text-[12.5px]" style={{ color: "#E8730C" }}>Trong đó cần kiểm tra</div>
              </div>
              <div className="rounded-xl py-2" style={{ background: "#EEF2F7" }}>
                <div className="text-[24px] font-extrabold" style={{ color: "#64748B" }}>{boQua.length}</div>
                <div className="text-[12.5px]" style={{ color: "#64748B" }}>Bỏ qua (lỗi / trùng)</div>
              </div>
              <div className="rounded-xl py-2" style={{ background: "#EDE3FF" }}>
                <div className="text-[24px] font-extrabold" style={{ color: C.purple }}>{dem.da_luu}</div>
                <div className="text-[12.5px]" style={{ color: C.purple }}>Đã lưu trước đó</div>
              </div>
            </div>
            <div className="rounded-xl border p-3 text-[13.5px]" style={{ borderColor: C.border, background: C.bg2 }}>
              <div className="mb-1.5 flex items-center justify-between font-bold" style={{ color: C.title }}>
                <span className="flex items-center gap-2"><FaGear style={{ color: C.primary }} /> Thông tin áp dụng chung</span>
                <button type="button" onClick={() => setBuoc(1)} className="text-[12.5px] font-semibold hover:underline" style={{ color: C.primary }}>Sửa</button>
              </div>
              <Dong label="Loại hình:"><b style={{ color: C.title }}>{chung.loai_hinh}</b></Dong>
              <Dong label="Khám SK:"><b style={{ color: C.title }}>{chung.kham_suc_khoe}</b></Dong>
              <Dong label={vaoKhoa ? "CTV:" : "Đầu mối:"}>{thieuCtv ? <b className="text-red-500">Chưa chọn CTV</b> : <b style={{ color: C.title }}>{chung.dau_moi || DAU_MOI_MAC_DINH}</b>}</Dong>
              <Dong label="Ảnh trùng:"><b style={{ color: C.title }}>{chung.bo_trung ? "Bỏ qua" : "Vẫn lưu"}</b></Dong>
            </div>
            <div className="flex gap-2 rounded-xl border px-3 py-2 text-[12.5px]" style={{ borderColor: "#FFD3A8", background: "#FFF6EC", color: "#9A4A00" }}>
              <FaCircleInfo className="mt-0.5 shrink-0" />
              <span>CCCD đã có hồ sơ đang mở sẽ được cập nhật vào hồ sơ cũ. Ảnh chân dung, SĐT bổ sung sau ở màn Tiếp nhận hồ sơ.</span>
            </div>
          </div>
          {bang("Danh sách sẽ lưu", dsLuu, { chon: false, rong: "Không có hồ sơ nào để lưu" })}
        </div>
      )}
      {buoc === 4 && (
        <div className="relative grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
          {bang("Kết quả lưu", dsKetQua, { chon: false, rong: "Chưa lưu hồ sơ nào" })}
          <div className={`${CARD} items-center justify-center gap-3 p-6 text-center`} style={cardStyle}>
            <span className="flex h-16 w-16 items-center justify-center rounded-full text-[32px] text-white" style={{ background: C.success, boxShadow: `0 8px 20px ${C.success}55` }}><FaCheck /></span>
            <div className="text-[20px] font-extrabold" style={{ color: C.title }}>Đã lưu {dem.da_luu} hồ sơ</div>
            <div className="text-[14px]" style={{ color: C.text }}>
              {soCapNhat ? `${soCapNhat} hồ sơ cập nhật vào hồ sơ đã có · ` : ""}
              {soLuuLoi ? <span className="text-red-500">{soLuuLoi} hồ sơ lưu lỗi</span> : "không có lỗi"}
            </div>
            <div className="text-[13px]" style={{ color: C.sub }}>{vaoKhoa ? "Học viên đã có trong danh sách Vào khóa — chọn lớp và xác nhận đưa vào lớp." : "Bổ sung ảnh chân dung, SĐT và duyệt hồ sơ ở màn Tiếp nhận hồ sơ."}</div>
          </div>
        </div>
      )}

      {/* Thanh dưới — theo bước */}
      <div className="relative flex shrink-0 items-center gap-2.5 overflow-x-auto">
        <button type="button" disabled={dangLuu} onClick={() => (buoc === 1 ? navigate(trangVe) : setBuoc(buoc - 1))} className={nutDuoi} style={nutTrang}>
          <FaArrowLeft /> {buoc === 1 ? "Quay lại" : `Bước ${buoc - 1}`}
        </button>
        <button type="button" onClick={lamMoi} disabled={!ds.length || dangLuu} className={nutDuoi} style={nutTrang}>
          <FaArrowsRotate /> {buoc === 4 ? "Nhập lô mới" : "Làm mới dữ liệu"}
        </button>
        {buoc === 2 && (
          <button type="button" disabled={!checked.length} onClick={() => docLai(checked.filter((id) => !["dang", "dang_luu", "da_luu"].includes(ds.find((x) => x.id === id)?.trang_thai)))}
            className={nutDuoi} style={nutTrang}>
            <FaRotate /> Nhận diện lại{checked.length ? ` (${checked.length})` : ""}
          </button>
        )}
        <div className="flex-1" />
        {buoc === 1 && (
          <button type="button" disabled={!ds.length} onClick={() => setBuoc(2)} className={`${nutDuoi} min-w-[240px]`} style={nutXanh}>
            Tiếp tục: Kiểm tra & chỉnh sửa <FaArrowRight />
          </button>
        )}
        {buoc === 2 && (
          <>
            <button type="button" onClick={danhDau} className={nutDuoi}
              style={{ background: "linear-gradient(180deg, #FFA54A, #FF8B18)", borderColor: "#FF8B18", color: "#fff", boxShadow: "0 6px 14px rgba(255,139,24,0.3)" }}>
              <FaTriangleExclamation /> Đánh dấu cần kiểm tra{checked.length ? ` (${checked.length})` : ` (${dem.can_kt})`}
            </button>
            <Tooltip title={dem.dang_doc ? `Còn ${dem.dang_doc} ảnh đang đọc` : null}>
              <button type="button" disabled={maxBuoc < 3} onClick={() => { if (!canChonCtv()) setBuoc(3); }} className={`${nutDuoi} min-w-[220px]`} style={nutXanh}>
                Tiếp tục: Xác nhận & lưu <FaArrowRight />
              </button>
            </Tooltip>
          </>
        )}
        {buoc === 3 && (
          <button type="button" onClick={luu} disabled={dangLuu || !!dem.dang_doc || !choLuu.length} className={`${nutDuoi} min-w-[260px]`} style={nutLuu}>
            {dangLuu ? <Spin size="small" /> : <FaCheck />} Xác nhận lưu {choLuu.length} hồ sơ
          </button>
        )}
        {buoc === 4 && (
          <button type="button" onClick={() => navigate(trangVe)} className={`${nutDuoi} min-w-[240px]`} style={nutXanh}>
            {vaoKhoa ? "Về Vào khóa" : "Đến Tiếp nhận hồ sơ"} <FaArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}
