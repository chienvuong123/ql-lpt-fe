import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox, Empty, Input, Modal, Pagination, Popover, Select, Spin, Table, Tooltip, message } from "antd";
import {
  FaUsers, FaXmark, FaGraduationCap, FaRegCalendarDays, FaUserTie, FaCar, FaMagnifyingGlass, FaPrint, FaFileExcel,
  FaPenToSquare, FaCircleCheck, FaTriangleExclamation, FaShieldHalved, FaPen, FaDownload, FaFolderOpen, FaArrowRight,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { getOtoKiemTra, getOtoGiaoVien, otoPhanCong, otoSuaXeNhom, lhvXuatExcel, xlVaoKhoa, errMsg } from "../../apis/apiTiepSinh";
import { CENTER_NAME, fmtDate } from "../tiep-sinh/tiepSinhShared";
import { inHtml } from "../ke-toan/phieuThu";
import ChiTietHocVienModal from "../ke-toan/ChiTietHocVienModal";
import { DoiXeModal } from "./OtoModals";
import { C, SHADOW, HEAD, TABLE_HEAD, tenLop, canXeB1, HV_MOI_GV } from "./xepLopShared";
import { ChonCotExcel, COT_EXCEL_LOP, coChonCot, docCotChon, luuCotChon } from "../../components/chonCotExcel";


const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const khoaGv = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
const CSS_IN = `@page { size: A4 landscape; margin: 12mm; }
  body { font-family: "Times New Roman", serif; font-size: 13px; color: #000; }
  .top { display: flex; justify-content: space-between; } h1 { text-align: center; font-size: 20px; margin: 14px 0 4px; }
  .sub { text-align: center; margin-bottom: 10px; } table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #000; padding: 4px 6px; } th { background: #eee; } .c { text-align: center; }
  .ky { display: flex; justify-content: space-around; margin-top: 24px; text-align: center; }`;
const khungIn = (lop, tieuDe, bang) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(tieuDe)}</title><style>${CSS_IN}</style></head><body>
  <div class="top"><b>${esc(CENTER_NAME)}</b><span>Ngày in: ${dayjs().format("DD/MM/YYYY HH:mm")}</span></div>
  <h1>${esc(tieuDe)}</h1>
  <div class="sub">Lái xe hạng ${esc(tenLop(lop))} · Ngày khai giảng: <b>${esc(fmtDate(lop.ngay_khai_giang) || "—")}</b> · Cơ sở: <b>${esc(lop.co_so || "—")}</b></div>
  ${bang}
  <div class="ky"><div><b>Người lập</b><br/><i>(Ký, ghi rõ họ tên)</i></div><div><b>Phụ trách đào tạo</b><br/><i>(Ký, ghi rõ họ tên)</i></div></div>
  </body></html>`;

function The({ icon, label, value, sub, bg, color }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border px-4 py-3" style={{ borderColor: C.border, background: bg || "#fff", boxShadow: SHADOW }}>
      <span className="text-[34px]" style={{ color: color || C.primary }}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[14px] font-semibold" style={{ color: C.text }}>{label}</div>
        <div className="flex flex-wrap items-baseline gap-2 leading-tight">
          <span className="text-[24px] font-extrabold tabular-nums" style={{ color: C.title }}>{value}</span>
          {sub && <span className="rounded-full px-2 text-[12.5px] font-semibold" style={{ background: C.soft, color: C.sidebar }}>{sub}</span>}
        </div>
      </div>
    </div>
  );
}

const Xe = ({ v }) => (v ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><FaCar style={{ color: C.primary }} />{v}</span> : <span className="text-orange-500">—</span>);

/** Màn Vào khóa ô tô — "Danh sách học viên trong lớp": kiểm tra & xác nhận trước khi chuyển khai giảng */
export default function LopOtoModal({ open, lop, onClose, onChanged }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tim, setTim] = useState("");
  const [loc, setLoc] = useState({ gv: undefined, xe: undefined, tt: undefined });
  const [tab, setTab] = useState("ds");
  const [trang, setTrang] = useState({ page: 1, limit: 10 });
  const [checked, setChecked] = useState([]);
  const [suaPc, setSuaPc] = useState(null); // { ids, giao_vien }
  const [doiXe, setDoiXe] = useState(null); // nhóm đang đổi xe
  const [xuat, setXuat] = useState(null); // { kem_anh, thu_muc }
  const [dangLam, setDangLam] = useState(false);
  const [xemId, setXemId] = useState(null);

  const { data, isFetching } = useQuery({ queryKey: ["oto-kt", lop?.id], queryFn: () => getOtoKiemTra(lop.id), enabled: open && !!lop?.id, staleTime: 0 });
  const kt = data?.data && data.data.lop?.id === lop?.id ? data.data : null;
  const hv = useMemo(() => kt?.hoc_vien || [], [kt]);
  const nhom = useMemo(() => kt?.nhom || [], [kt]);
  const tong = kt?.tong || {};
  const { data: gvRes } = useQuery({ queryKey: ["oto-gv", "lop", lop?.id], queryFn: () => getOtoGiaoVien({ lop_id: lop.id }), enabled: !!suaPc && !!lop?.id, staleTime: 0 });

  const thieuTtIds = useMemo(() => new Set(hv.filter((h) => !h.ngay_sinh || !h.cccd || !String(h.dia_chi || "").trim()).map((h) => h.id)), [hv]);
  const dsLoc = useMemo(() => {
    const q = tim.trim().toLowerCase();
    return hv.filter((h) => (!q || [h.ho_ten, h.cccd, h.ma_ho_so, h.dien_thoai].some((v) => String(v || "").toLowerCase().includes(q)))
      && (!loc.gv || (loc.gv === "_chua" ? !h.giao_vien : khoaGv(h.giao_vien) === loc.gv))
      && (!loc.xe || h.xe === loc.xe || h.xe_b1 === loc.xe)
      && (!loc.tt || (loc.tt === "da_pc" ? h.giao_vien && h.xe : loc.tt === "chua_pc" ? !h.giao_vien || !h.xe : thieuTtIds.has(h.id))));
  }, [hv, tim, loc, thieuTtIds]);
  const trangHv = dsLoc.slice((trang.page - 1) * trang.limit, trang.page * trang.limit);
  const doiLoc = (k, v) => { setLoc((l) => ({ ...l, [k]: v })); setTrang((t) => ({ ...t, page: 1 })); };

  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["oto-kt"] });
    qc.invalidateQueries({ queryKey: ["oto-gv"] });
    onChanged?.();
  };
  const daKhoa = lop?.trang_thai && lop.trang_thai !== "du_kien";

  // ─── In / xuất ───
  const inDanhSach = () => {
    const rows = hv.map((h, i) => `<tr><td class="c">${i + 1}</td><td>${esc(h.ma_ho_so)}</td><td>${esc(h.ho_ten)}</td><td class="c">${esc(fmtDate(h.ngay_sinh))}</td>
      <td>${esc(h.cccd)}</td><td>${esc(h.dien_thoai)}</td><td class="c">${esc(h.hang)}</td><td>${esc(h.giao_vien)}</td><td class="c">${esc(h.xe)}</td><td class="c">${esc(h.xe_b1)}</td></tr>`).join("");
    inHtml(khungIn(lop, `DANH SÁCH HỌC VIÊN LỚP ${tenLop(lop).toUpperCase()}`, `<table><thead><tr><th>STT</th><th>Mã hồ sơ</th><th>Họ và tên</th><th>Ngày sinh</th><th>CCCD</th><th>SĐT</th><th>Hạng</th><th>Giáo viên phụ trách</th><th>Xe tập lái</th><th>Xe BSTĐ</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="10" class="c">Chưa có học viên</td></tr>`}</tbody></table>`));
  };
  const inPhanCong = () => {
    const rows = nhom.map((n, i) => {
      const ten = hv.filter((h) => h.nhom_id === n.id).map((h) => esc(h.ho_ten)).join(", ");
      return `<tr><td class="c">${i + 1}</td><td><b>${esc(n.giao_vien)}</b></td><td class="c">${esc(n.xe)}</td><td class="c">${esc(n.xe_b1)}</td><td class="c">${n.so_hv}</td><td>${ten}</td></tr>`;
    }).join("");
    inHtml(khungIn(lop, `PHÂN CÔNG GIÁO VIÊN – XE TẬP LÁI LỚP ${tenLop(lop).toUpperCase()}`, `<table><thead><tr><th>STT</th><th>Giáo viên</th><th>Xe tập lái</th><th>Xe BSTĐ</th><th>Số HV</th><th>Học viên</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6" class="c">Chưa phân công</td></tr>`}</tbody></table>`));
  };
  const xuatExcel = async () => {
    setDangLam(true);
    try {
      const { blob, filename } = await lhvXuatExcel(lop.id, { kem_anh: xuat.kem_anh, thu_muc: xuat.thu_muc, ...(coChonCot() ? { cot: xuat.cot } : {}) });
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
      setDangLam(false);
    }
  };

  // ─── Chỉnh sửa phân công ───
  const moSuaPc = () => {
    if (daKhoa) return message.warning("Lớp đã chuyển khai giảng, không sửa phân công được nữa");
    if (!checked.length) return message.info("Tick chọn học viên cần đổi giáo viên trong danh sách");
    setSuaPc({ ids: checked, giao_vien: undefined });
  };
  const luuPc = async () => {
    if (!suaPc.giao_vien) return message.warning("Chọn giáo viên");
    setDangLam(true);
    try {
      await otoPhanCong(lop.id, { ids: suaPc.ids, giao_vien: suaPc.giao_vien });
      message.success(`Đã chuyển ${suaPc.ids.length} học viên sang GV ${suaPc.giao_vien}`);
      setSuaPc(null);
      setChecked([]);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không cập nhật được phân công"));
    } finally {
      setDangLam(false);
    }
  };
  const luuXe = async ({ xe, xe_b1 }) => {
    try {
      await otoSuaXeNhom(lop.id, doiXe.id, { xe, xe_b1 });
      message.success(`Đã đổi xe cho GV ${doiXe.giao_vien}`);
      setDoiXe(null);
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không đổi được xe"));
    }
  };

  // ─── Chuyển khai giảng (chốt lớp) ───
  const chuyenKhaiGiang = () => {
    if (!kt) return;
    const loi = kt.kiem_tra.filter((k) => !k.ok);
    if (kt.chan_chuyen) {
      return Modal.warning({
        title: "Chưa chuyển khai giảng được",
        content: <ul className="list-disc pl-5">{loi.filter((k) => k.chan).flatMap((k) => [k.text, ...k.chi_tiet]).map((t) => <li key={t}>{t}</li>)}</ul>,
      });
    }
    Modal.confirm({
      title: `Chuyển lớp ${tenLop(lop)} sang khai giảng?`,
      width: 560,
      content: (
        <div className="text-[14px]">
          <div>Lớp có <b>{tong.hoc_vien}</b> học viên · <b>{tong.giao_vien}</b> giáo viên · <b>{tong.xe}</b> xe. Sau khi chuyển, lớp được chốt và
            không thêm / bớt học viên ở màn Vào khóa nữa.</div>
          {loi.length > 0 && (
            <div className="mt-2 rounded-lg border px-3 py-2" style={{ borderColor: "#FFD3A8", background: "#FFF6EC", color: "#9A4A00" }}>
              <b>Còn cảnh báo:</b>
              <ul className="list-disc pl-5">{loi.map((k) => <li key={k.key}>{k.text}{k.chi_tiet.length ? ` (${k.chi_tiet.length})` : ""}</li>)}</ul>
            </div>
          )}
        </div>
      ),
      okText: "Chuyển khai giảng",
      onOk: async () => {
        try {
          await xlVaoKhoa(lop.id);
          message.success(`Lớp ${tenLop(lop)} đã chuyển sang khai giảng`);
          lamMoi();
          onClose?.();
          Modal.confirm({ title: "Mở màn Khai giảng?", content: `Lớp ${tenLop(lop)} đã sẵn sàng ở màn Khai giảng khoá học.`, okText: "Mở Khai giảng", cancelText: "Ở lại", onOk: () => navigate("/khai-giang") });
        } catch (e) {
          message.error(errMsg(e, "Chuyển khai giảng thất bại"));
        }
      },
    });
  };

  const dsXe = useMemo(() => [...new Set(hv.flatMap((h) => [h.xe, h.xe_b1]).filter(Boolean))].sort(), [hv]);
  const nutDuoi = "flex h-12 items-center gap-2 rounded-xl border px-4 text-[15px] font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50";
  const headCell = (props) => <th {...props} style={{ ...props.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", padding: "8px 6px" }} />;

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1600px, 98vw)" centered destroyOnHidden
      styles={{ content: { padding: 0, overflow: "hidden", borderRadius: 22 }, body: { padding: 0 } }}>
      <div className="flex h-[min(920px,94vh)] flex-col" style={{ background: C.bg2 }}>
        <div className="flex shrink-0 items-center gap-3 px-5 py-3 text-white" style={{ background: HEAD }}>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-[22px]"><FaUsers /></span>
          <span className="min-w-0 flex-1 truncate text-[23px] font-bold">Kiểm tra & xác nhận danh sách học viên vào lớp</span>
          {isFetching && <Spin size="small" />}
          <button type="button" aria-label="Đóng" onClick={onClose} className="text-[24px] hover:opacity-80"><FaXmark /></button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
          {/* Tổng quát */}
          <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_1fr_1.3fr]">
            <The icon={<FaGraduationCap />} label="Khóa học" value={`Lái xe hạng ${tenLop(lop)}`} bg="linear-gradient(100deg,#DDF6E7,#F2FBF5)" color={C.success} />
            <The icon={<FaRegCalendarDays />} label="Ngày khai giảng" value={fmtDate(lop?.ngay_khai_giang) || "—"} />
            <The icon={<FaUsers />} label="Tổng học viên" value={tong.hoc_vien ?? "…"} />
            <The icon={<FaUserTie />} label="Tổng giáo viên" value={tong.giao_vien ?? "…"} />
            <The icon={<FaCar />} label="Tổng xe" value={tong.xe ?? "…"} sub={kt ? `${tong.xe_tap_lai} TL + ${tong.xe_bstd} BSTĐ` : null} />
          </div>

          {/* Bộ lọc + chuyển chế độ xem */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Input allowClear prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} placeholder="Tìm học viên (họ tên, CCCD, mã hồ sơ...)" value={tim}
              onChange={(e) => { setTim(e.target.value); setTrang((t) => ({ ...t, page: 1 })); }} className="!h-10 !w-[300px]" />
            <Select allowClear showSearch placeholder="Tất cả giáo viên" value={loc.gv} onChange={(v) => doiLoc("gv", v)} className="!h-10 w-[200px]"
              options={[...nhom.map((n) => ({ value: khoaGv(n.giao_vien), label: n.giao_vien })), { value: "_chua", label: "— Chưa có giáo viên" }]} />
            <Select allowClear showSearch placeholder="Tất cả xe" value={loc.xe} onChange={(v) => doiLoc("xe", v)} className="!h-10 w-[160px]"
              options={dsXe.map((x) => ({ value: x, label: x }))} />
            <Select allowClear placeholder="Tất cả trạng thái" value={loc.tt} onChange={(v) => doiLoc("tt", v)} className="!h-10 w-[190px]"
              options={[{ value: "da_pc", label: "Đã phân công GV – xe" }, { value: "chua_pc", label: "Chưa phân công đủ" }, { value: "thieu_tt", label: "Thiếu thông tin" }]} />
            <div className="ml-auto flex overflow-hidden rounded-xl border" style={{ borderColor: C.border }}>
              {[["ds", `Danh sách học viên (${hv.length})`], ["pc", "Phân công theo giáo viên"]].map(([k, t]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className="flex h-10 items-center gap-2 px-4 text-[14px] font-bold"
                  style={tab === k ? { background: C.primary, color: "#fff" } : { background: "#fff", color: C.sidebar }}>
                  {k === "ds" ? <FaUsers /> : <FaUserTie />} {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_400px]">
            {/* Trái: danh sách HV / phân công chi tiết */}
            <div className="flex min-h-0 min-w-0 flex-col rounded-2xl border bg-white p-3" style={{ borderColor: C.border, boxShadow: SHADOW }}>
              {tab === "ds" ? (
                <>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <Table rowKey="id" size="small" pagination={false} dataSource={trangHv} loading={!kt && isFetching} scroll={{ x: 1020 }}
                      components={{ header: { cell: headCell } }}
                      rowSelection={daKhoa ? undefined : {
                        selectedRowKeys: checked, columnWidth: 40,
                        onChange: (keys) => { const ids = trangHv.map((h) => h.id); setChecked((cu) => [...cu.filter((id) => !ids.includes(id)), ...keys]); },
                      }}
                      onRow={(r) => ({ onDoubleClick: () => setXemId(r.id), className: "cursor-pointer" })}
                      rowClassName={(r) => (!r.giao_vien ? "[&>td]:!bg-[#FFF6EC]" : thieuTtIds.has(r.id) ? "[&>td]:!bg-[#FFFBEA]" : "")}
                      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có học viên" /> }}
                      className="[&_.ant-table-tbody>tr.ant-table-row>td]:!text-[14px] [&_.ant-table-tbody>tr.ant-table-row>td]:!text-[#263B5E]"
                      columns={[
                        { title: "STT", width: 46, align: "center", render: (_, __, i) => (trang.page - 1) * trang.limit + i + 1 },
                        { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 132 },
                        {
                          title: "Họ và tên", dataIndex: "ho_ten", width: 165, ellipsis: true,
                          render: (v, r) => (
                            <span className="flex items-center gap-1.5">
                              <Tooltip title="Xem chi tiết hồ sơ"><button type="button" className="truncate text-left font-semibold hover:underline" onClick={() => setXemId(r.id)}>{v}</button></Tooltip>
                              {thieuTtIds.has(r.id) && <Tooltip title="Thiếu thông tin bắt buộc (ngày sinh / CCCD / địa chỉ)"><FaTriangleExclamation className="shrink-0 text-orange-500" /></Tooltip>}
                            </span>
                          ),
                        },
                        { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 92, align: "center", render: (v) => fmtDate(v) },
                        { title: "CCCD/CMND", dataIndex: "cccd", width: 118 },
                        { title: "Hạng", dataIndex: "hang", width: 52, align: "center" },
                        {
                          title: "Giáo viên phụ trách", dataIndex: "giao_vien", width: 150, ellipsis: true,
                          render: (v) => (v ? <span className="flex items-center gap-1.5"><FaUserTie style={{ color: C.primary }} />{v}</span> : <span className="font-semibold text-orange-500">Chưa phân công</span>),
                        },
                        { title: "Xe tập lái", dataIndex: "xe", width: 108, render: (v) => <Xe v={v} /> },
                        ...(canXeB1(lop?.hang) ? [{ title: "Xe BSTĐ", dataIndex: "xe_b1", width: 108, render: (v) => <Xe v={v} /> }] : []),
                      ]} />
                  </div>
                  <div className="mt-2 flex shrink-0 flex-wrap items-center gap-3 text-[14px]" style={{ color: C.text }}>
                    <span>Hiển thị {dsLoc.length ? (trang.page - 1) * trang.limit + 1 : 0} - {Math.min(trang.page * trang.limit, dsLoc.length)} trong tổng số {dsLoc.length} học viên</span>
                    {checked.length > 0 && <span className="font-semibold" style={{ color: C.primary }}>· Đang chọn {checked.length}</span>}
                    <Pagination size="small" className="ml-auto" current={trang.page} pageSize={trang.limit} total={dsLoc.length} showSizeChanger
                      pageSizeOptions={[10, 20, 50, 100]} onChange={(p, l) => setTrang({ page: l !== trang.limit ? 1 : p, limit: l })} />
                  </div>
                </>
              ) : (
                <div className="grid min-h-0 flex-1 auto-rows-min gap-3 overflow-auto md:grid-cols-2">
                  {!nhom.length && <Empty className="col-span-2" image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa phân công giáo viên" />}
                  {nhom.map((n) => (
                    <div key={n.id} className="rounded-xl border p-3" style={{ borderColor: n.so_hv < HV_MOI_GV ? "#FFD3A8" : C.border }}>
                      <div className="flex items-center gap-2">
                        <FaUserTie style={{ color: C.primary }} />
                        <b className="flex-1 truncate text-[15px]" style={{ color: C.title }}>{n.stt}. {n.giao_vien}</b>
                        <span className="rounded-full px-2 text-[12.5px] font-bold" style={n.so_hv < HV_MOI_GV ? { background: "#FFEBD6", color: "#E8730C" } : { background: "#DCF5E5", color: C.success }}>{n.so_hv}/{HV_MOI_GV} HV</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-[13px]" style={{ color: C.text }}>
                        <span>TL: <Xe v={n.xe} /></span>
                        {canXeB1(lop?.hang) && <span>BSTĐ: <Xe v={n.xe_b1} /></span>}
                      </div>
                      <ol className="mt-1.5 list-decimal pl-5 text-[13.5px]" style={{ color: C.text }}>
                        {hv.filter((h) => h.nhom_id === n.id).map((h) => <li key={h.id}>{h.ho_ten} <span style={{ color: C.sub }}>· {h.cccd || "—"}</span></li>)}
                      </ol>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Phải: phân công theo GV + kiểm tra & cảnh báo */}
            <div className="flex min-h-0 flex-col gap-3 overflow-auto">
              <div className="rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
                <div className="flex items-center gap-2 px-4 py-2.5 text-[16px] font-bold" style={{ color: C.title }}>
                  <FaUserTie style={{ color: C.primary }} /> Phân công theo giáo viên ({nhom.length})
                </div>
                <Table rowKey="id" size="small" pagination={false} dataSource={nhom} scroll={{ y: 260 }}
                  components={{ header: { cell: headCell } }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa phân công" /> }}
                  onRow={(n) => ({ onClick: () => { setTab("ds"); doiLoc("gv", khoaGv(n.giao_vien)); }, className: "cursor-pointer" })}
                  className="[&_.ant-table-tbody>tr.ant-table-row>td]:!text-[13px]"
                  columns={[
                    { title: "STT", dataIndex: "stt", width: 44, align: "center" },
                    { title: "Giáo viên", dataIndex: "giao_vien", ellipsis: true },
                    {
                      title: canXeB1(lop?.hang) ? "Xe TL / BSTĐ" : "Xe tập lái", width: 104,
                      render: (_, n) => (
                        <div className="flex flex-col leading-tight">
                          <span>{n.xe || <span className="text-orange-500">—</span>}</span>
                          {canXeB1(lop?.hang) && <span style={{ color: C.sub }}>{n.xe_b1 || <span className="text-orange-500">—</span>}</span>}
                        </div>
                      ),
                    },
                    {
                      title: "Số HV", dataIndex: "so_hv", width: 58, align: "center",
                      render: (v) => <span className="inline-block min-w-[26px] rounded-md px-1.5 font-bold" style={v < HV_MOI_GV ? { background: "#FFEBD6", color: "#E8730C" } : { background: "#DCF5E5", color: C.success }}>{v}</span>,
                    },
                    ...(daKhoa ? [] : [{
                      title: "", width: 34, align: "center",
                      render: (_, n) => <Tooltip title="Đổi xe"><button type="button" aria-label="Đổi xe" onClick={(e) => { e.stopPropagation(); setDoiXe(n); }} style={{ color: C.primary }}><FaPen /></button></Tooltip>,
                    }]),
                  ]} />
              </div>

              <div className="rounded-2xl border bg-white px-4 py-3" style={{ borderColor: C.border, boxShadow: SHADOW }}>
                <div className="mb-2 flex items-center gap-2 text-[16px] font-bold" style={{ color: C.title }}>
                  <FaShieldHalved style={{ color: C.primary }} /> Kiểm tra & cảnh báo
                </div>
                {!kt ? <Spin /> : (
                  <ul className="flex flex-col gap-2">
                    {kt.kiem_tra.map((k) => (
                      <li key={k.key} className="flex items-start gap-2.5 text-[14.5px]">
                        {k.ok ? <FaCircleCheck className="mt-0.5 shrink-0 text-[18px]" style={{ color: C.success }} />
                          : <FaTriangleExclamation className={`mt-0.5 shrink-0 text-[18px] ${k.chan ? "text-red-500" : "text-orange-500"}`} />}
                        <div className="min-w-0 flex-1">
                          <span className={k.ok ? "" : "font-semibold"} style={{ color: k.ok ? C.text : k.chan ? C.danger : "#B45309" }}>{k.text}</span>
                          {!k.ok && k.chi_tiet.length > 0 && " "}
                          {!k.ok && k.chi_tiet.length > 0 && (
                            <Popover title={k.text} trigger="click" content={<ul className="max-h-[300px] max-w-[460px] list-disc overflow-auto pl-5 text-[13px]">{k.chi_tiet.map((t) => <li key={t}>{t}</li>)}</ul>}>
                              <button type="button" className="ml-1.5 text-[13px] font-semibold hover:underline" style={{ color: C.primary }}>({k.chi_tiet.length}) xem</button>
                            </Popover>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Thao tác */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t bg-white px-4 py-3" style={{ borderColor: C.border }}>
          <button type="button" className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar, background: "#fff" }} disabled={!hv.length} onClick={inDanhSach}><FaPrint /> In danh sách học viên</button>
          <button type="button" className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar, background: "#fff" }} disabled={!hv.length} onClick={() => setXuat({ kem_anh: true, thu_muc: false, cot: docCotChon("lop-hoc-vien", COT_EXCEL_LOP(lop.hang)) })}><FaFileExcel style={{ color: C.success }} /> Xuất Excel</button>
          <button type="button" className={nutDuoi} style={{ borderColor: C.border, color: C.sidebar, background: "#fff" }} disabled={!nhom.length} onClick={inPhanCong}><FaCar /> In phân công GV - Xe</button>
          <div className="flex-1" />
          <button type="button" className={nutDuoi} style={{ borderColor: C.primary, color: C.primary, background: "#fff" }} disabled={daKhoa || !hv.length} onClick={moSuaPc}>
            <FaPenToSquare /> Chỉnh sửa phân công{checked.length ? ` (${checked.length})` : ""}
          </button>
          <button type="button" className={`${nutDuoi} min-w-[240px] justify-center text-white`} disabled={daKhoa || !kt || !hv.length} onClick={chuyenKhaiGiang}
            style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)", borderColor: "#148a3f", boxShadow: "0 6px 14px rgba(22,163,74,0.3)" }}>
            <FaArrowRight /> {daKhoa ? "Đã chuyển khai giảng" : "Chuyển khai giảng"}
          </button>
        </div>
      </div>

      <Modal open={!!xuat} onCancel={() => setXuat(null)} title="Xuất Excel danh sách lớp" okText={<span className="inline-flex items-center gap-1.5"><FaDownload /> Xuất file</span>}
        cancelText="Huỷ" onOk={xuatExcel} confirmLoading={dangLam} width={560} destroyOnHidden okButtonProps={{ disabled: !!xuat && coChonCot() && !xuat.cot?.length }}>
        {xuat && (
          <div className="flex flex-col gap-3 py-1 text-[14.5px]">
            <Checkbox checked={xuat.kem_anh} onChange={(e) => setXuat({ ...xuat, kem_anh: e.target.checked })}>Gắn ảnh học viên vào file Excel</Checkbox>
            <Checkbox checked={xuat.thu_muc} onChange={(e) => setXuat({ ...xuat, thu_muc: e.target.checked })}>
              <span className="inline-flex items-center gap-1.5"><FaFolderOpen style={{ color: "#E8A90C" }} /> Tải kèm thư mục ảnh học viên (file .zip)</span>
            </Checkbox>
            {coChonCot() && (
              <ChonCotExcel cot={COT_EXCEL_LOP(lop.hang)} value={xuat.cot} onChange={(v) => setXuat((x) => ({ ...x, cot: v }))} />
            )}
            <div className="text-[13px]" style={{ color: C.sub }}>File có thêm cột Giáo viên phụ trách, Xe tập lái, Xe BSTĐ và sheet “Phân công GV - Xe”.</div>
          </div>
        )}
      </Modal>

      <Modal open={!!suaPc} onCancel={() => setSuaPc(null)} title={`Chỉnh sửa phân công — ${suaPc?.ids.length || 0} học viên`} okText="Lưu phân công"
        confirmLoading={dangLam} onOk={luuPc} width={520} destroyOnHidden>
        {suaPc && (
          <div className="flex flex-col gap-2 text-[14px]">
            <div style={{ color: C.text }}>
              {hv.filter((h) => suaPc.ids.includes(h.id)).map((h) => h.ho_ten).join(", ")}
            </div>
            <span className="mt-1 font-semibold" style={{ color: C.text }}>Chuyển sang giáo viên (xe tự gắn theo setup GV)</span>
            <Select showSearch size="large" value={suaPc.giao_vien} onChange={(v) => setSuaPc({ ...suaPc, giao_vien: v })} placeholder="Chọn giáo viên"
              filterOption={(q, o) => String(o.value).toLowerCase().includes(q.toLowerCase())}
              options={(gvRes?.data || []).map((g) => {
                const daCo = nhom.find((n) => khoaGv(n.giao_vien) === khoaGv(g.giao_vien));
                const so = (daCo?.so_hv || 0) - (daCo ? hv.filter((h) => h.nhom_id === daCo.id && suaPc.ids.includes(h.id)).length : 0);
                return {
                  value: g.giao_vien, disabled: so + suaPc.ids.length > HV_MOI_GV,
                  label: <span className="flex items-center gap-2"><span className="truncate">{g.giao_vien}</span><span className="ml-auto text-[12px]" style={{ color: C.sub }}>{so}/{HV_MOI_GV}</span></span>,
                };
              })} />
            <div className="text-[12.5px]" style={{ color: C.sub }}>Mỗi giáo viên tối đa {HV_MOI_GV} học viên — giáo viên đã đủ chỗ sẽ bị mờ.</div>
          </div>
        )}
      </Modal>

      <DoiXeModal open={!!doiXe} gv={doiXe?.giao_vien} hangLop={lop?.hang} xe={doiXe?.xe} xeB1={doiXe?.xe_b1} anLuu onClose={() => setDoiXe(null)} onOk={luuXe} />
      <ChiTietHocVienModal id={xemId} open={!!xemId} onClose={() => setXemId(null)} />
    </Modal>
  );
}
