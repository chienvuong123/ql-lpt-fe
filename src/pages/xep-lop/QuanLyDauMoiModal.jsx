import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AutoComplete, Checkbox, DatePicker, Dropdown, Empty, Input, Modal, Popover, Progress, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaUsers, FaUserGroup, FaPlus, FaArrowUpFromBracket, FaFileLines, FaXmark, FaMagnifyingGlass, FaSliders, FaGlobe, FaBuilding,
  FaTableCellsLarge, FaPhone, FaUserTie, FaChevronDown, FaPenToSquare, FaPen, FaGraduationCap, FaCircleCheck, FaClock, FaCoins,
  FaCalendarDays, FaChartLine, FaBell, FaArrowRight, FaTrashCan, FaPeopleArrows, FaReceipt, FaCopy, FaClockRotateLeft, FaCircleXmark,
} from "react-icons/fa6";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { chonCotSheets } from "../../components/chonCotExcel";
import { getXlDauMoi, getXlChiTietDauMoi, xlLuuDauMoi, xlDoiDauMoi, xlThemVaoLop, xlBoCtv, xlXoaHocVienCtv, errMsg } from "../../apis/apiTiepSinh";
import SuaHocVienCtvModal from "./SuaHocVienCtvModal";
import AnhHocVien from "./AnhHocVien";
import ChiTietHocVienModal from "../ke-toan/ChiTietHocVienModal";
import { fmtDate, fmtDateTime } from "../tiep-sinh/tiepSinhShared";
import { C, SHADOW, TABLE_HEAD, tenLop } from "./xepLopShared";

const MAC_DINH = "TT";
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const tien = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;
const CARD = "rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };

const THU = {
  da_thu: { label: "Đã thu", bg: "#DCF5E5", color: C.success, icon: <FaCircleCheck /> },
  thu_thieu: { label: "Thu thiếu", bg: "#FFF1C2", color: "#B7791F", icon: <FaClock /> },
  chua_thu: { label: "Chưa thu", bg: "#FFEBD6", color: "#E8730C", icon: <FaClock /> },
  bo_hoc: { label: "Bỏ học", bg: "#FDE2E2", color: C.danger, icon: <FaCircleXmark /> },
};
const DAO_TAO = {
  dau_moi: { label: "Đầu mối", bg: "#EDE3FF", color: C.purple, icon: <FaUserGroup /> },
  cho_xep_lop: { label: "Chờ xếp lớp", bg: C.soft, color: C.sidebar },
  da_xep_lop: { label: "Đã xếp lớp", bg: "#DCF5E5", color: C.success },
  da_vao_khoa: { label: "Đã vào khóa", bg: "#DCF5E5", color: C.success },
  dang_hoc: { label: "Đang học", bg: "#D5F3F7", color: "#0E8FA3" },
  bo_hoc: { label: "Bỏ học", bg: "#FDE2E2", color: C.danger },
};

function Tag({ m }) {
  if (!m) return null;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold" style={{ background: m.bg, color: m.color }}>
      {m.icon} {m.label}
    </span>
  );
}

function IconDm({ ten, size = 46 }) {
  const t = boDau(ten);
  const icon = ten === MAC_DINH || t === "khac" ? <FaTableCellsLarge />
    : /online|web|facebook|zalo|tiktok|mang/.test(t) ? <FaGlobe />
      : /cong ty|cty|doanh nghiep|truong|nha may|khu cn/.test(t) ? <FaBuilding /> : <FaUsers />;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(160deg, ${C.light}, ${C.sidebar})` }}>
      {icon}
    </span>
  );
}

// full: hiện đủ giá trị (số tiền), không cắt "…" — chữ tự nhỏ lại khi thẻ hẹp
function The({ icon, label, value, color, bg, extra, full = false, className = "" }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 rounded-2xl border px-4 py-3 ${className}`} style={{ borderColor: C.border, background: bg, boxShadow: SHADOW }}>
      <span className="text-[34px]" style={{ color }}>{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold leading-snug" style={{ color: color === C.title ? C.text : color }}>{label}</div>
        <div className={`font-extrabold leading-tight tabular-nums ${full ? "whitespace-nowrap text-[clamp(18px,1.45vw,26px)]" : "truncate text-[26px]"}`}
          style={{ color: color === C.success ? C.success : C.title }} title={full ? String(value) : undefined}>{value}</div>
      </div>
      {extra}
    </div>
  );
}

/** Thêm / sửa thông tin đầu mối */
function SuaDauMoiModal({ open, dm, goiYNv, onClose, onSaved }) {
  const [f, setF] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setF(dm ? { ten: dm.ten, dien_thoai: dm.dien_thoai || "", nv_phu_trach: dm.nv_phu_trach || "", ghi_chu: dm.ghi_chu || "", han_thu: dm.han_thu || null } : { ten: "", dien_thoai: "", nv_phu_trach: "", ghi_chu: "", han_thu: null });
  }, [open, dm]);
  const luu = async () => {
    if (!f.ten?.trim()) return message.warning("Nhập tên CTV");
    setSaving(true);
    try {
      await xlLuuDauMoi({ ...f, ten: f.ten.trim(), ten_cu: dm?.ten || null });
      message.success(dm && dm.ten !== f.ten.trim() ? "Đã đổi tên CTV (cập nhật cả hồ sơ học viên)" : "Đã lưu CTV");
      onSaved(f.ten.trim());
    } catch (e) {
      message.error(errMsg(e, "Không lưu được"));
    } finally {
      setSaving(false);
    }
  };
  const nhan = "mb-1 mt-3 block text-[13.5px] font-semibold";
  return (
    <Modal open={open} onCancel={onClose} onOk={luu} confirmLoading={saving} okText="Lưu" cancelText="Huỷ" destroyOnHidden width={520}
      title={dm ? `Sửa CTV ${dm.ma || ""}` : "Thêm CTV"}>
      <label className={nhan} style={{ color: C.text }}>Tên cộng tác viên (CTV) *</label>
      <Input value={f.ten} disabled={dm?.ten === MAC_DINH} onChange={(e) => setF({ ...f, ten: e.target.value })} placeholder="VD: Nguyễn Văn Hải, Kênh Online, Công ty ABC" />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={nhan} style={{ color: C.text }}>Số điện thoại</label>
          <Input value={f.dien_thoai} onChange={(e) => setF({ ...f, dien_thoai: e.target.value })} prefix={<FaPhone style={{ color: C.sub }} />} />
        </div>
        <div>
          <label className={nhan} style={{ color: C.text }}>Hạn thu dự kiến</label>
          <DatePicker className="w-full" format="DD/MM/YYYY" value={f.han_thu ? dayjs(f.han_thu) : null}
            onChange={(d) => setF({ ...f, han_thu: d ? d.format("YYYY-MM-DD") : null })} />
        </div>
      </div>
      <label className={nhan} style={{ color: C.text }}>NV phụ trách</label>
      <AutoComplete className="w-full" value={f.nv_phu_trach} onChange={(v) => setF({ ...f, nv_phu_trach: v })} allowClear
        options={goiYNv.filter((v) => !f.nv_phu_trach || boDau(v).includes(boDau(f.nv_phu_trach))).map((v) => ({ value: v }))} />
      <label className={nhan} style={{ color: C.text }}>Ghi chú</label>
      <Input.TextArea rows={3} value={f.ghi_chu} onChange={(e) => setF({ ...f, ghi_chu: e.target.value })} placeholder="VD: Nhóm khách hàng liên kết – thanh toán sau khi vào học" />
    </Modal>
  );
}

/**
 * Quản lý CTV: theo dõi học viên, công nợ và thu học phí theo từng đầu mối / nguồn giới thiệu.
 * lop: lớp dự kiến đang chọn ở màn Vào khóa (để "Chuyển vào lớp").
 */
// Chỉ tài khoản admin (Quản trị hệ thống, role_id = 1) được thêm / bỏ CTV — máy chủ cũng kiểm tra lại
const laTaiKhoanAdmin = () => sessionStorage.getItem("role_id") === "1";

export default function QuanLyDauMoiModal({ open, onClose, lop, onChanged }) {
  const laAdmin = laTaiKhoanAdmin();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tim, setTim] = useState("");
  const [sapXep, setSapXep] = useState("tong");
  const [chon, setChon] = useState(null); // tên đầu mối đang xem
  const [tab, setTab] = useState("hoc_vien");
  const [loc, setLoc] = useState({ thu: undefined, dao_tao: undefined, hang: undefined, q: "" });
  const [checked, setChecked] = useState([]);
  const [sua, setSua] = useState({ open: false, dm: null });
  const [nhacThu, setNhacThu] = useState(null); // nội dung tin nhắc thu
  const [doi, setDoi] = useState(null); // { ten } — đổi đầu mối cho HV đang chọn
  const [dangLam, setDangLam] = useState(false);
  const [suaHv, setSuaHv] = useState(null); // id học viên đang sửa
  const [xemHv, setXemHv] = useState(null); // id học viên xem chi tiết (double-click)

  const { data: dsRes, isFetching: dsLoading } = useQuery({ queryKey: ["xl-dau-moi"], queryFn: getXlDauMoi, enabled: open, staleTime: 0 });
  const dsDm = useMemo(() => dsRes?.data?.data || [], [dsRes]);
  const goiYNv = dsRes?.data?.goi_y_nv || [];
  useEffect(() => {
    if (open && dsRes && !dsDm.some((d) => d.ten === chon)) setChon(dsDm[0]?.ten ?? null);
  }, [open, dsRes, dsDm, chon]);

  const { data: ctRes, isFetching: ctLoading } = useQuery({
    queryKey: ["xl-dau-moi", "chi-tiet", chon], queryFn: () => getXlChiTietDauMoi(chon), enabled: open && !!chon, staleTime: 0,
  });
  const ct = ctRes?.data?.dau_moi?.ten === chon ? ctRes.data : null;
  const dm = ct?.dau_moi || dsDm.find((d) => d.ten === chon) || null;
  const tk = ct?.thong_ke || {};
  const hv = useMemo(() => ct?.hoc_vien || [], [ct]);

  useEffect(() => {
    setChecked([]);
    setLoc({ thu: undefined, dao_tao: undefined, hang: undefined, q: "" });
    setTab("hoc_vien");
  }, [chon]);

  const dsTrai = useMemo(() => {
    const t = boDau(tim);
    const l = dsDm.filter((d) => !t || boDau(d.ten).includes(t) || boDau(d.ma).includes(t) || String(d.dien_thoai || "").includes(tim.trim()));
    const sx = { tong: (a, b) => b.tong - a.tong, chua_thu: (a, b) => b.chua_thu - a.chua_thu, ten: (a, b) => a.ten.localeCompare(b.ten, "vi") }[sapXep];
    return [...l].sort((a, b) => (a.ten === MAC_DINH) - (b.ten === MAC_DINH) || sx(a, b));
  }, [dsDm, tim, sapXep]);

  const hvLoc = useMemo(() => {
    const q = boDau(loc.q);
    return hv.filter((h) => (!loc.thu || h.trang_thai_thu === loc.thu) && (!loc.dao_tao || h.trang_thai_dao_tao === loc.dao_tao)
      && (!loc.hang || h.hang === loc.hang)
      && (!q || boDau(h.ho_ten).includes(q) || String(h.cccd || "").includes(loc.q.trim()) || boDau(h.ma_ho_so).includes(q)));
  }, [hv, loc]);
  const hangCo = [...new Set(hv.map((h) => h.hang).filter(Boolean))].sort();
  const dsChon = hv.filter((h) => checked.includes(h.id));
  const congNo = hv.filter((h) => h.con_lai > 0);

  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["xl-dau-moi"] });
    qc.invalidateQueries({ queryKey: ["xl-du-dk"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-dau-moi"] });
    onChanged?.();
  };

  const luuNhanh = async (thay) => {
    try {
      await xlLuuDauMoi({ ten: dm.ten, ten_cu: dm.ten, dien_thoai: dm.dien_thoai, nv_phu_trach: dm.nv_phu_trach, ghi_chu: dm.ghi_chu, han_thu: dm.han_thu, ...thay });
      message.success("Đã cập nhật");
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không lưu được"));
    }
  };

  // ─── Thao tác trên học viên đã chọn ───
  const canChon = (fn) => {
    if (!dsChon.length) return message.warning("Tick chọn học viên trong danh sách");
    return fn();
  };

  const capNhatThuPhi = () => {
    const p = new URLSearchParams({ dau_moi: dm.ten });
    if (dsChon.length === 1) p.set("search", dsChon[0].ma_ho_so);
    onClose();
    // học viên ô tô -> màn Kế toán Ô-tô
    const oto = dsChon.length > 0 && dsChon.every((x) => /^(B|B1|B2|C|C1)$/i.test(String(x.hang || "")));
    navigate(`/ke-toan${oto ? "-o-to" : ""}?${p.toString()}`);
  };

  const guiNhacThu = () => {
    const ds = (dsChon.length ? dsChon : congNo).filter((h) => h.con_lai > 0);
    if (!ds.length) return message.info("Không có học viên nào còn nợ học phí");
    const tong = ds.reduce((s, h) => s + h.con_lai, 0);
    setNhacThu([
      `Kính gửi ${dm.ten},`,
      `Trung tâm xin thông báo danh sách học viên còn nợ học phí${dm.han_thu ? ` (hạn thu ${fmtDate(dm.han_thu)})` : ""}:`,
      ...ds.map((h, i) => `${i + 1}. ${h.ho_ten} (${h.ma_ho_so}) - hạng ${h.hang || "—"}: ${tien(h.con_lai)}`),
      `Tổng cộng: ${ds.length} học viên - ${tien(tong)}.`,
      "Trân trọng cảm ơn!",
    ].join("\n"));
  };

  const chuyenVaoLop = () => canChon(() => {
    if (!lop) return message.warning("Chưa có lớp dự kiến — tạo/chọn lớp ở màn Vào khóa trước");
    const ok = dsChon.filter((h) => h.trang_thai_dao_tao === "cho_xep_lop");
    const bo = dsChon.length - ok.length;
    if (!ok.length) return message.warning("Các học viên đã chọn chưa đủ điều kiện xếp lớp (chưa đóng học phí, đã xếp lớp hoặc bỏ học)");
    Modal.confirm({
      title: `Chuyển ${ok.length} học viên vào lớp ${tenLop(lop)}?`,
      content: bo ? `${bo} học viên không ở trạng thái "Chờ xếp lớp" sẽ được bỏ qua.` : null,
      okText: "Chuyển vào lớp",
      onOk: async () => {
        try {
          await xlThemVaoLop(lop.id, ok.map((h) => h.id));
          message.success(`Đã chuyển ${ok.length} học viên vào lớp ${tenLop(lop)}`);
          setChecked([]);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Không chuyển được vào lớp"));
        }
      },
    });
  });

  const doiDauMoi = async (ten) => {
    setDangLam(true);
    try {
      const r = await xlDoiDauMoi(checked, ten);
      message.success(`Đã chuyển ${checked.length} học viên sang CTV ${r?.data?.dau_moi || ten || MAC_DINH}`);
      setChecked([]);
      setDoi(null);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không đổi được CTV"));
    } finally {
      setDangLam(false);
    }
  };

  const xoaKhoiDauMoi = () => canChon(() => Modal.confirm({
    title: `Xoá ${dsChon.length} học viên khỏi CTV ${dm.ten}?`,
    content: `Học viên sẽ chuyển về đầu mối mặc định ${MAC_DINH} (trung tâm).`,
    okText: "Xoá khỏi CTV", okButtonProps: { danger: true },
    onOk: () => doiDauMoi(""),
  }));

  // Xoá hẳn học viên (dữ liệu nhập sai / trùng): chỉ khi kế toán chưa thu, chưa vào lớp
  const xoaHocVien = () => canChon(() => {
    const ds = dsChon;
    Modal.confirm({
      title: `Xoá ${ds.length} học viên?`,
      width: 520,
      content: (
        <div>
          <div className="mb-1 max-h-40 overflow-y-auto">{ds.map((h) => `${h.ho_ten} (${h.ma_ho_so})`).join(", ")}</div>
          <div className="text-slate-600">Hồ sơ bị xoá khỏi hệ thống (rút khỏi đợt gửi kế toán nếu đã gửi). Không xoá được học viên đã có phiếu thu / kế toán đã duyệt / đang trong lớp.</div>
        </div>
      ),
      okText: "Xoá học viên", okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const r = await xlXoaHocVienCtv(ds.map((h) => h.id));
          const { da_xoa: daXoa = [], loi = [] } = r?.data || {};
          message.success(`Đã xoá ${daXoa.length} học viên`);
          if (loi.length) Modal.warning({ title: `${loi.length} học viên không xoá được`, content: <ul className="list-disc pl-5">{loi.map((x) => <li key={x}>{x}</li>)}</ul> });
          setChecked([]);
          lamMoi();
        } catch (e) {
          message.error(errMsg(e, "Không xoá được học viên"));
        }
      },
    });
  });

  const xoaDm = () => Modal.confirm({
    title: `Bỏ "${dm.ten}" khỏi danh sách CTV?`,
    content: "Học viên của CTV này vẫn giữ nguyên đầu mối, chỉ không hiện trong màn Quản lý CTV nữa. Thêm lại CTV cùng tên sẽ giữ mã cũ.",
    okText: "Bỏ khỏi CTV", okButtonProps: { danger: true },
    onOk: async () => {
      try {
        await xlBoCtv(dm.ten);
        message.success("Đã bỏ khỏi danh sách CTV");
        setChon(null);
        lamMoi();
      } catch (e) {
        message.error(errMsg(e, "Không xoá được"));
      }
    },
  });

  const xuatBaoCao = async () => {
    const sheets = [];
    sheets.push({ ten: "Tổng hợp CTV", data: dsDm.map((d, i) => ({
      STT: i + 1, "Mã": d.ma, "Đầu mối": d.ten, "SĐT": d.dien_thoai || "", "NV phụ trách": d.nv_phu_trach || "",
      "Tổng HV": d.tong, "Chưa thu": d.chua_thu, "Chờ xếp lớp": d.cho_xep, "Đã vào lớp": d.da_xep, "Hạn thu": fmtDate(d.han_thu) || "", "Ghi chú": d.ghi_chu || "",
    })) });
    if (dm && hv.length) {
      sheets.push({ ten: "Học viên", data: hv.map((h, i) => ({
        STT: i + 1, "Mã hồ sơ": h.ma_ho_so, "Họ và tên": h.ho_ten, "Ngày sinh": fmtDate(h.ngay_sinh), CCCD: h.cccd || "", SĐT: h.dien_thoai || "",
        Hạng: h.hang || "", "Phải thu": h.phai_thu ?? "", "Đã thu": h.da_thu, "Còn lại": h.con_lai,
        "Trạng thái thu phí": THU[h.trang_thai_thu]?.label, "Trạng thái đào tạo": DAO_TAO[h.trang_thai_dao_tao]?.label,
        Lớp: h.lop || "", "Ngày vào lớp": fmtDate(h.xep_lop_at) || "",
      })) });
      if (ct.giao_dich.length) {
        sheets.push({ ten: "Giao dịch", data: ct.giao_dich.map((g, i) => ({
          STT: i + 1, "Thời gian": fmtDateTime(g.created_at), "Số phiếu": g.so_phieu, "Mã hồ sơ": g.ma_ho_so, "Họ và tên": g.ho_ten,
          "Số tiền": g.so_tien, "Hình thức": g.hinh_thuc === "chuyen_khoan" ? "Chuyển khoản" : "Tiền mặt", "Người thu": g.nguoi_thu || "", "Ghi chú": g.ghi_chu || "",
        })) });
      }
    }
    const chon = await chonCotSheets(sheets, "bao-cao-dau-moi");
    if (!chon?.length) return;
    const wb = XLSX.utils.book_new();
    chon.forEach((x) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(x.data), x.ten));
    XLSX.writeFile(wb, `bao-cao-dau-moi${dm ? `-${boDau(dm.ten).replace(/\s+/g, "-")}` : ""}-${dayjs().format("YYYYMMDD")}.xlsx`);
  };

  // ─── Bảng ───
  const bangProps = {
    size: "small", pagination: false, rowKey: "id",
    components: { header: { cell: (p) => <th {...p} style={{ ...p.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 13.5, whiteSpace: "nowrap" }} /> } },
    className: "[&_.ant-table-tbody>tr.ant-table-row>td]:!py-[9px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]",
  };
  const COT_HV = [
    { title: "STT", width: 56, align: "center", render: (_, __, i) => i + 1 },
    { title: "Ảnh", width: 64, align: "center", render: (_, r) => <AnhHocVien hv={r} size={36} /> },
    { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 160 },
    { title: "Họ và tên", dataIndex: "ho_ten", width: 180, ellipsis: true },
    { title: "CCCD", dataIndex: "cccd", width: 135 },
    { title: "Hạng", dataIndex: "hang", width: 70, align: "center" },
    { title: "Trạng thái thu phí", dataIndex: "trang_thai_thu", width: 150, align: "center", render: (v) => <Tag m={THU[v]} /> },
    { title: "Trạng thái đào tạo", dataIndex: "trang_thai_dao_tao", width: 150, align: "center", render: (v) => <Tag m={DAO_TAO[v]} /> },
    { title: "Ngày vào lớp", dataIndex: "xep_lop_at", width: 120, align: "center", render: (v, r) => (v ? <Tooltip title={r.lop}>{fmtDate(v)}</Tooltip> : "–") },
    {
      title: "Sửa", width: 64, align: "center", fixed: "right",
      render: (_, r) => (
        <Tooltip title="Sửa thông tin học viên">
          <button type="button" aria-label="Sửa thông tin học viên" onClick={(e) => { e.stopPropagation(); setSuaHv(r.id); }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-white transition hover:bg-blue-50"
            style={{ borderColor: C.border, color: C.primary }}><FaPenToSquare /></button>
        </Tooltip>
      ),
    },
  ];

  const nutDuoi = "flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border bg-white px-4 text-[14.5px] font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0";
  const nutTren = "flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-[15px] font-semibold transition hover:-translate-y-0.5";
  const tabs = [
    { key: "hoc_vien", icon: <FaUsers />, label: `Danh sách học viên (${hv.length})` },
    { key: "cong_no", icon: <FaCoins />, label: "Công nợ & thu tiền" },
    { key: "giao_dich", icon: <FaClockRotateLeft />, label: "Lịch sử giao dịch" },
    { key: "thong_ke", icon: <FaChartLine />, label: "Thống kê" },
  ];
  const tyLe = tk.tong ? Math.round(((tk.da_thu || 0) / Math.max(1, tk.tong - (tk.bo_hoc || 0))) * 100) : 0;

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1560px, 97vw)" centered destroyOnHidden
      styles={{ content: { padding: 0, overflow: "hidden", borderRadius: 22 }, body: { padding: 0 } }}>
      <div className="flex h-[min(900px,92vh)] flex-col gap-3 p-5" style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 50%, ${C.bg} 100%)` }}>
        {/* Tiêu đề */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full text-[26px] text-white" style={{ background: `linear-gradient(160deg, ${C.light}, ${C.sidebar})`, boxShadow: `0 8px 18px ${C.primary}44` }}>
            <FaUsers />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[26px] font-extrabold leading-tight" style={{ color: C.title }}>Quản lý CTV</div>
            <div className="text-[15px]" style={{ color: C.text }}>Theo dõi học viên, công nợ và thu học phí theo từng cộng tác viên (CTV) — đầu mối thuộc diện ưu tiên</div>
          </div>
          {laAdmin && (
            <button type="button" onClick={() => setSua({ open: true, dm: null })} className={nutTren}
              style={{ background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, borderColor: C.primary, color: "#fff", boxShadow: `0 6px 14px ${C.primary}44` }}>
              <FaPlus /> Thêm CTV
            </button>
          )}
          <button type="button" disabled={!dm} className={nutTren} style={{ background: "#fff", borderColor: C.border, color: C.sidebar }}
            onClick={() => { onClose(); navigate(`/xep-lop-nhap-hang-loat?dau_moi=${encodeURIComponent(dm.ten)}`); }}>
            <FaArrowUpFromBracket /> Nhập DS theo CTV
          </button>
          <button type="button" onClick={xuatBaoCao} className={nutTren} style={{ background: "#fff", borderColor: C.border, color: C.sidebar }}>
            <FaFileLines /> Xuất báo cáo
          </button>
          <button type="button" aria-label="Đóng" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[20px] transition hover:bg-red-50"
            style={{ color: C.title, boxShadow: SHADOW }}>
            <FaXmark />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Cột trái: danh sách đầu mối */}
          <div className={`${CARD} flex min-h-0 flex-col gap-3 p-3`} style={{ ...cardStyle, background: "rgba(255,255,255,0.7)" }}>
            <Input allowClear size="large" placeholder="Tìm CTV (tên, SĐT, mã...)" value={tim} onChange={(e) => setTim(e.target.value)}
              prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!rounded-xl" />
            <div className="flex items-center rounded-xl px-4 py-2.5" style={{ background: C.soft }}>
              <span className="flex-1 text-[17px] font-bold" style={{ color: C.title }}>Danh sách CTV ({dsDm.length})</span>
              <Dropdown trigger={["click"]} menu={{
                selectable: true, selectedKeys: [sapXep], onClick: ({ key }) => setSapXep(key),
                items: [{ key: "tong", label: "Nhiều học viên nhất" }, { key: "chua_thu", label: "Nhiều HV chưa thu nhất" }, { key: "ten", label: "Theo tên A → Z" }],
              }}>
                <button type="button" aria-label="Sắp xếp" className="text-[18px]" style={{ color: C.sidebar }}><FaSliders /></button>
              </Dropdown>
            </div>
            <div className="-mx-1 min-h-0 flex-1 space-y-2.5 overflow-y-auto px-1 pb-1">
              {dsLoading && !dsDm.length && <div className="py-10 text-center"><Spin /></div>}
              {!dsLoading && !dsTrai.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={laAdmin ? "Chưa có CTV — bấm “Thêm CTV” để thêm" : "Chưa có CTV (chỉ admin được thêm CTV)"} />}
              {dsTrai.map((d) => {
                const active = d.ten === chon;
                return (
                  <button key={d.ten} type="button" onClick={() => setChon(d.ten)}
                    className="flex w-full items-center gap-3 rounded-2xl border-2 bg-white px-3 py-3 text-left transition hover:border-blue-300"
                    style={{ borderColor: active ? C.primary : "transparent", boxShadow: active ? `0 6px 16px ${C.primary}30` : SHADOW }}>
                    <IconDm ten={d.ten} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-bold" style={{ color: C.title }}>{d.ten === MAC_DINH ? "TT (Trung tâm)" : d.ten}</span>
                      <span className="block truncate text-[13.5px]" style={{ color: C.text }}>{d.ma}{d.dien_thoai ? ` | ${d.dien_thoai}` : ""}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[15px] font-bold tabular-nums" style={{ color: C.title }}>{d.tong} HV</span>
                      {d.chua_thu > 0 && <span className="rounded-md px-2 py-0.5 text-[12.5px] font-semibold" style={{ background: "#FFEBD6", color: "#E8730C" }}>{d.chua_thu} chưa thu</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cột phải: chi tiết đầu mối */}
          {!dm ? (
            <div className={`${CARD} flex items-center justify-center`} style={cardStyle}>
              {dsLoading ? <Spin /> : <Empty description="Chọn một CTV bên trái" />}
            </div>
          ) : (
            <div className="flex min-h-0 min-w-0 flex-col gap-3">
              {/* Thông tin đầu mối + ghi chú */}
              <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px]">
                <div className="flex items-center gap-4 rounded-2xl border px-4 py-3" style={{ borderColor: C.border, background: `linear-gradient(100deg, ${C.soft}, #fff)`, boxShadow: SHADOW }}>
                  <IconDm ten={dm.ten} size={72} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[26px] font-extrabold" style={{ color: C.title }}>{dm.ten === MAC_DINH ? "TT (Trung tâm)" : dm.ten}</span>
                      <Tooltip title="Sửa thông tin CTV">
                        <button type="button" aria-label="Sửa" onClick={() => setSua({ open: true, dm })} className="text-[15px]" style={{ color: C.primary }}><FaPen /></button>
                      </Tooltip>
                      {laAdmin && !ctLoading && (
                        <Tooltip title="Bỏ khỏi danh sách CTV">
                          <button type="button" aria-label="Bỏ khỏi CTV" onClick={xoaDm} className="text-[15px]" style={{ color: C.danger }}><FaTrashCan /></button>
                        </Tooltip>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[14.5px]">
                      <span className="rounded-full bg-white px-3 py-1 font-semibold" style={{ color: C.title }}>Mã: {dm.ma}</span>
                      <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-semibold" style={{ color: C.title }}>
                        <FaPhone style={{ color: C.primary }} /> {dm.dien_thoai || <span className="font-normal" style={{ color: C.sub }}>Chưa có SĐT</span>}
                      </span>
                      <Popover trigger="click" placement="bottom" title="NV phụ trách" destroyOnHidden
                        content={<ChonNv giaTri={dm.nv_phu_trach} goiY={goiYNv} onLuu={(v) => luuNhanh({ nv_phu_trach: v })} />}>
                        <button type="button" className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-semibold" style={{ color: C.title }}>
                          <FaUserTie style={{ color: C.primary }} /> NV phụ trách: {dm.nv_phu_trach || <span className="font-normal" style={{ color: C.sub }}>Chưa phân công</span>} <FaChevronDown className="text-[11px]" />
                        </button>
                      </Popover>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 rounded-2xl border px-4 py-3" style={{ borderColor: C.border, background: "#fff", boxShadow: SHADOW }}>
                  <FaPenToSquare className="mt-1 shrink-0 text-[20px]" style={{ color: C.sidebar }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold" style={{ color: C.title }}>Ghi chú:</div>
                    <div className="line-clamp-3 whitespace-pre-line text-[14px]" style={{ color: C.text }}>{dm.ghi_chu || <span style={{ color: C.sub }}>Chưa có ghi chú</span>}</div>
                  </div>
                  <Popover trigger="click" placement="bottomRight" title="Ghi chú" destroyOnHidden
                    content={<SuaGhiChu giaTri={dm.ghi_chu} onLuu={(v) => luuNhanh({ ghi_chu: v })} />}>
                    <button type="button" aria-label="Sửa ghi chú" className="self-start text-[15px]" style={{ color: C.primary }}><FaPen /></button>
                  </Popover>
                </div>
              </div>

              {/* Số liệu */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_minmax(0,0.85fr)_minmax(0,1.4fr)_minmax(0,1.1fr)]">
                <The icon={<FaGraduationCap />} label="Tổng học viên" value={tk.tong ?? "…"} color={C.sidebar} bg="#fff" />
                <The icon={<FaCircleCheck />} label="Đã thu đủ" value={tk.da_thu ?? "…"} color={C.success} bg="linear-gradient(100deg,#DDF6E7,#F2FBF5)" />
                <The icon={<FaClock />} label="Chưa thu" value={tk.chua_thu ?? "…"} color="#E8730C" bg="linear-gradient(100deg,#FFEBD6,#FFF6EC)" />
                <The icon={<FaCoins />} label="Số tiền còn thu" value={ct ? tien(tk.tien_con_thu) : "…"} color={C.danger} bg="linear-gradient(100deg,#FDE2E2,#FFF3F3)"
                  full className="col-span-2 md:col-span-1" />
                <The icon={<FaCalendarDays />} label="Hạn thu dự kiến" value={dm.han_thu ? fmtDate(dm.han_thu) : "—"} color={C.primary} bg="#fff"
                  extra={(
                    <DatePicker format="DD/MM/YYYY" value={dm.han_thu ? dayjs(dm.han_thu) : null} allowClear
                      onChange={(d) => luuNhanh({ han_thu: d ? d.format("YYYY-MM-DD") : null })}
                      variant="borderless" suffixIcon={<FaPen style={{ color: C.primary }} />} className="!w-8 !p-0 [&_input]:!hidden" />
                  )} />
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap gap-2">
                {tabs.map((t) => (
                  <button key={t.key} type="button" onClick={() => setTab(t.key)}
                    className="flex h-12 items-center gap-2.5 rounded-t-xl border px-5 text-[16px] font-semibold transition"
                    style={tab === t.key
                      ? { background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, borderColor: C.primary, color: "#fff" }
                      : { background: "#fff", borderColor: C.border, color: C.title }}>
                    <span style={{ color: tab === t.key ? "#fff" : C.primary }}>{t.icon}</span> {t.label}
                  </button>
                ))}
              </div>

              <div className={`${CARD} -mt-3 flex min-h-0 flex-1 flex-col gap-3 rounded-tl-none p-3`} style={cardStyle}>
                {tab === "hoc_vien" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select allowClear placeholder="Trạng thái thu phí: Tất cả" value={loc.thu} onChange={(v) => setLoc({ ...loc, thu: v })} className="w-[230px]" size="large"
                        options={Object.entries(THU).map(([k, v]) => ({ value: k, label: `Thu phí: ${v.label}` }))} />
                      <Select allowClear placeholder="Trạng thái đào tạo: Tất cả" value={loc.dao_tao} onChange={(v) => setLoc({ ...loc, dao_tao: v })} className="w-[230px]" size="large"
                        options={Object.entries(DAO_TAO).map(([k, v]) => ({ value: k, label: `Đào tạo: ${v.label}` }))} />
                      <Select allowClear placeholder="Hạng: Tất cả" value={loc.hang} onChange={(v) => setLoc({ ...loc, hang: v })} className="w-[150px]" size="large"
                        options={hangCo.map((h) => ({ value: h, label: `Hạng ${h}` }))} />
                      <Input allowClear size="large" placeholder="Tìm học viên (họ tên, CCCD, mã hồ sơ...)" value={loc.q} onChange={(e) => setLoc({ ...loc, q: e.target.value })}
                        prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="min-w-[240px] flex-1" />
                    </div>
                    <div className="min-h-0 flex-1 overflow-hidden">
                      <Table {...bangProps} columns={COT_HV} dataSource={hvLoc} loading={ctLoading} scroll={{ x: 1134, y: "calc(min(900px, 92vh) - 520px)" }}
                        rowSelection={{ selectedRowKeys: checked, onChange: setChecked, columnWidth: 48 }}
                        onRow={(r) => ({ onClick: () => setChecked((c) => (c.includes(r.id) ? c.filter((x) => x !== r.id) : [...c, r.id])), onDoubleClick: () => setXemHv(r.id), className: "cursor-pointer" })}
                        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có học viên" /> }} />
                    </div>
                  </>
                )}

                {tab === "cong_no" && (
                  <>
                    <div className="flex flex-wrap gap-6 rounded-xl px-4 py-2.5 text-[15px]" style={{ background: C.bg2, color: C.text }}>
                      <span>Đã thu: <b style={{ color: C.success }}>{tien(tk.tien_da_thu)}</b></span>
                      <span>Còn phải thu: <b style={{ color: C.danger }}>{tien(tk.tien_con_thu)}</b></span>
                      <span>Học viên còn nợ: <b style={{ color: C.title }}>{congNo.length}</b></span>
                      {dm.han_thu && <span>Hạn thu: <b style={{ color: dayjs(dm.han_thu).isBefore(dayjs(), "day") ? C.danger : C.title }}>{fmtDate(dm.han_thu)}</b></span>}
                    </div>
                    <div className="min-h-0 flex-1 overflow-hidden">
                      <Table {...bangProps} dataSource={congNo} loading={ctLoading} scroll={{ x: 900, y: "calc(min(900px, 92vh) - 520px)" }}
                        rowSelection={{ selectedRowKeys: checked, onChange: setChecked, columnWidth: 48 }}
                        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không còn công nợ" /> }}
                        columns={[
                          { title: "STT", width: 56, align: "center", render: (_, __, i) => i + 1 },
                          { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 160 },
                          { title: "Họ và tên", dataIndex: "ho_ten", width: 180, ellipsis: true },
                          { title: "Hạng", dataIndex: "hang", width: 70, align: "center" },
                          {
                            title: "Phải thu", dataIndex: "phai_thu", width: 140, align: "right",
                            render: (v, r) => (r.phai_thu_tam ? <Tooltip title="Tạm tính theo bảng giá (chưa trình kế toán)">{tien(v)}*</Tooltip> : tien(v)),
                          },
                          { title: "Đã thu", dataIndex: "da_thu", width: 130, align: "right", render: (v) => <span style={{ color: C.success }}>{tien(v)}</span> },
                          { title: "Còn lại", dataIndex: "con_lai", width: 140, align: "right", render: (v) => <b style={{ color: C.danger }}>{tien(v)}</b> },
                          { title: "Trạng thái", dataIndex: "trang_thai_thu", width: 130, align: "center", render: (v) => <Tag m={THU[v]} /> },
                        ]} />
                    </div>
                  </>
                )}

                {tab === "giao_dich" && (
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <Table {...bangProps} dataSource={ct?.giao_dich || []} loading={ctLoading} scroll={{ x: 1000, y: "calc(min(900px, 92vh) - 470px)" }}
                      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có phiếu thu" /> }}
                      columns={[
                        { title: "STT", width: 56, align: "center", render: (_, __, i) => i + 1 },
                        { title: "Thời gian", dataIndex: "created_at", width: 150, render: (v) => fmtDateTime(v) },
                        { title: "Số phiếu", dataIndex: "so_phieu", width: 120, render: (v) => <span className="inline-flex items-center gap-1.5"><FaReceipt style={{ color: C.primary }} />{v}</span> },
                        { title: "Học viên", width: 200, ellipsis: true, render: (_, g) => <>{g.ho_ten} <span style={{ color: C.sub }}>({g.ma_ho_so})</span></> },
                        { title: "Số tiền", dataIndex: "so_tien", width: 130, align: "right", render: (v) => <b style={{ color: C.success }}>{tien(v)}</b> },
                        { title: "Hình thức", dataIndex: "hinh_thuc", width: 120, render: (v) => (v === "chuyen_khoan" ? "Chuyển khoản" : "Tiền mặt") },
                        { title: "Người thu", dataIndex: "nguoi_thu", width: 140, ellipsis: true },
                        { title: "Ghi chú", dataIndex: "ghi_chu", ellipsis: true },
                      ]} />
                  </div>
                )}

                {tab === "thong_ke" && <ThongKeDm hv={hv} tk={tk} tyLe={tyLe} />}

                {/* Thao tác */}
                {["hoc_vien", "cong_no"].includes(tab) && (
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 pt-1">
                    <label className="flex shrink-0 cursor-pointer items-center gap-2 pr-2 text-[15px]" style={{ color: C.text }}>
                      <Checkbox checked={checked.length > 0 && checked.length === (tab === "cong_no" ? congNo : hvLoc).length}
                        indeterminate={checked.length > 0 && checked.length < (tab === "cong_no" ? congNo : hvLoc).length}
                        onChange={(e) => setChecked(e.target.checked ? (tab === "cong_no" ? congNo : hvLoc).map((h) => h.id) : [])} />
                      Đã chọn: <b style={{ color: C.title }}>{checked.length}</b>
                    </label>
                    <div className="flex-1" />
                    <button type="button" onClick={capNhatThuPhi} className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar }}>
                      <FaCoins style={{ color: C.primary }} /> Cập nhật thu phí
                    </button>
                    <button type="button" onClick={guiNhacThu} className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar }}>
                      <FaBell style={{ color: C.primary }} /> Gửi nhắc thu
                    </button>
                    <button type="button" onClick={chuyenVaoLop} disabled={!checked.length} className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar }}>
                      <FaArrowRight style={{ color: C.primary }} /> Chuyển vào lớp
                    </button>
                    <button type="button" onClick={() => canChon(() => setDoi({ ten: "" }))} disabled={!checked.length} className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar }}>
                      <FaPeopleArrows style={{ color: C.sub }} /> Đổi CTV
                    </button>
                    <button type="button" onClick={() => setSuaHv(checked[0])} disabled={checked.length !== 1} className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar }}
                      title={checked.length > 1 ? "Chọn 1 học viên để sửa" : undefined}>
                      <FaPenToSquare style={{ color: C.primary }} /> Sửa thông tin
                    </button>
                    <button type="button" onClick={xoaKhoiDauMoi} disabled={!checked.length || dm.ten === MAC_DINH} className={nutDuoi}
                      style={{ borderColor: "#F7B4B4", background: "#FFF5F5", color: C.danger }}>
                      <FaPeopleArrows /> Xóa khỏi CTV
                    </button>
                    <button type="button" onClick={xoaHocVien} disabled={!checked.length} className={nutDuoi}
                      style={{ borderColor: C.danger, background: C.danger, color: "#fff" }}>
                      <FaTrashCan /> Xóa học viên
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ChiTietHocVienModal id={xemHv} open={!!xemHv} onClose={() => setXemHv(null)} />
      <SuaHocVienCtvModal id={suaHv} onClose={() => setSuaHv(null)} onSaved={() => { setSuaHv(null); lamMoi(); }} />

      <SuaDauMoiModal open={sua.open} dm={sua.dm} goiYNv={goiYNv} onClose={() => setSua({ open: false, dm: null })}
        onSaved={(ten) => { setSua({ open: false, dm: null }); setChon(ten); lamMoi(); }} />

      <Modal open={!!nhacThu} onCancel={() => setNhacThu(null)} title={`Nhắc thu học phí — ${dm?.ten || ""}`} width={620} destroyOnHidden
        okText={<span className="inline-flex items-center gap-1.5"><FaCopy /> Sao chép nội dung</span>} cancelText="Đóng"
        onOk={async () => {
          try {
            await navigator.clipboard.writeText(nhacThu);
            message.success("Đã sao chép — dán vào Zalo/SMS để gửi");
          } catch {
            message.error("Không sao chép được, hãy bôi đen và copy thủ công");
          }
        }}>
        {dm?.dien_thoai && (
          <div className="mb-2 text-[14px]" style={{ color: C.text }}>
            Gửi tới: <a href={`tel:${dm.dien_thoai}`} className="font-bold">{dm.dien_thoai}</a>
            {" · "}<a href={`https://zalo.me/${dm.dien_thoai}`} target="_blank" rel="noreferrer" className="font-bold">Mở Zalo</a>
          </div>
        )}
        <Input.TextArea rows={12} value={nhacThu || ""} onChange={(e) => setNhacThu(e.target.value)} />
      </Modal>

      <Modal open={!!doi} onCancel={() => setDoi(null)} title={`Đổi CTV cho ${checked.length} học viên`} width={460} destroyOnHidden
        okText="Đổi CTV" confirmLoading={dangLam} okButtonProps={{ disabled: !doi?.ten?.trim() }} onOk={() => doiDauMoi(doi.ten.trim())}>
        <div className="mb-1 text-[14px]" style={{ color: C.text }}>Chuyển sang CTV (chọn hoặc gõ tên):</div>
        <AutoComplete autoFocus className="w-full" value={doi?.ten} onChange={(v) => setDoi({ ten: v })} placeholder="Tên CTV"
          options={dsDm.filter((d) => d.ten !== dm?.ten && (!doi?.ten || boDau(d.ten).includes(boDau(doi.ten)))).slice(0, 15).map((d) => ({ value: d.ten, label: `${d.ten} (${d.ma})` }))} />
      </Modal>
    </Modal>
  );
}

function ChonNv({ giaTri, goiY, onLuu }) {
  const [v, setV] = useState(giaTri || "");
  return (
    <div className="flex w-72 flex-col gap-2">
      <AutoComplete autoFocus value={v} onChange={setV} allowClear placeholder="Tên nhân viên"
        options={goiY.filter((x) => !v || boDau(x).includes(boDau(v))).map((x) => ({ value: x }))} />
      <button type="button" onClick={() => onLuu(v.trim())} className="h-8 rounded-md text-[13.5px] font-bold text-white" style={{ background: C.primary }}>Lưu</button>
    </div>
  );
}

function SuaGhiChu({ giaTri, onLuu }) {
  const [v, setV] = useState(giaTri || "");
  return (
    <div className="flex w-80 flex-col gap-2">
      <Input.TextArea autoFocus rows={4} maxLength={500} value={v} onChange={(e) => setV(e.target.value)} />
      <button type="button" onClick={() => onLuu(v.trim())} className="h-8 rounded-md text-[13.5px] font-bold text-white" style={{ background: C.primary }}>Lưu</button>
    </div>
  );
}

function ThongKeDm({ hv, tk, tyLe }) {
  const theoHang = Object.values(hv.reduce((m, h) => {
    const k = h.hang || "—";
    m[k] = m[k] || { hang: k, tong: 0, da_thu: 0, chua_thu: 0, con_lai: 0 };
    m[k].tong += 1;
    if (h.trang_thai_thu === "da_thu") m[k].da_thu += 1;
    if (["chua_thu", "thu_thieu"].includes(h.trang_thai_thu)) m[k].chua_thu += 1;
    m[k].con_lai += h.con_lai;
    return m;
  }, {}));
  const theoDaoTao = Object.entries(DAO_TAO).map(([k, v]) => ({ ...v, k, n: hv.filter((h) => h.trang_thai_dao_tao === k).length })).filter((x) => x.n);
  return (
    <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto lg:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl p-4" style={{ background: C.bg2 }}>
        <Progress type="circle" percent={tyLe} size={150} strokeColor={C.success} railColor="#FFD8B0" strokeWidth={10}
          format={(p) => <span className="text-[26px] font-extrabold" style={{ color: C.title }}>{p}%</span>} />
        <div className="text-[15px] font-semibold" style={{ color: C.title }}>Tỷ lệ đã thu đủ</div>
        <div className="text-[13.5px]" style={{ color: C.text }}>{tk.da_thu || 0}/{(tk.tong || 0) - (tk.bo_hoc || 0)} học viên (trừ bỏ học)</div>
      </div>
      <div className="rounded-xl border p-3" style={{ borderColor: C.border }}>
        <div className="mb-2 text-[16px] font-bold" style={{ color: C.title }}>Theo hạng</div>
        <table className="w-full text-[14px]" style={{ color: C.text }}>
          <thead><tr className="text-left" style={{ color: C.sub }}><th className="py-1">Hạng</th><th className="text-center">Tổng</th><th className="text-center">Đã thu</th><th className="text-center">Chưa thu</th><th className="text-right">Còn thu</th></tr></thead>
          <tbody>
            {theoHang.map((x) => (
              <tr key={x.hang} className="border-t" style={{ borderColor: C.border }}>
                <td className="py-1.5 font-bold" style={{ color: C.title }}>{x.hang}</td>
                <td className="text-center">{x.tong}</td>
                <td className="text-center" style={{ color: C.success }}>{x.da_thu}</td>
                <td className="text-center" style={{ color: "#E8730C" }}>{x.chua_thu}</td>
                <td className="text-right font-semibold" style={{ color: C.danger }}>{tien(x.con_lai)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!theoHang.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
      </div>
      <div className="rounded-xl border p-3" style={{ borderColor: C.border }}>
        <div className="mb-2 text-[16px] font-bold" style={{ color: C.title }}>Theo trạng thái đào tạo</div>
        <div className="flex flex-col gap-2.5">
          {theoDaoTao.map((x) => (
            <div key={x.k}>
              <div className="mb-0.5 flex justify-between text-[14px]"><span style={{ color: x.color }} className="font-semibold">{x.label}</span><b style={{ color: C.title }}>{x.n}</b></div>
              <Progress percent={Math.round((x.n / Math.max(1, hv.length)) * 100)} showInfo={false} strokeColor={x.color} size={["100%", 10]} className="!m-0" />
            </div>
          ))}
          {!theoDaoTao.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </div>
      </div>
    </div>
  );
}
