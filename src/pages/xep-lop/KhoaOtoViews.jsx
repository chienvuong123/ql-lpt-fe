import { useEffect, useMemo, useRef, useState } from "react";
import { AutoComplete, Checkbox, Dropdown, Empty, Input, Modal, Select, Tooltip, message } from "antd";
import {
  FaUsers, FaUserTie, FaCarSide, FaMagnifyingGlass, FaArrowsRotate, FaChevronDown, FaChevronRight, FaEllipsis, FaPen, FaUserMinus,
  FaCircleCheck, FaUserPlus, FaTrash, FaPlus, FaScaleBalanced, FaPrint, FaFileExcel, FaArrowLeft, FaArrowRight, FaRightLeft,
  FaLayerGroup, FaCircleInfo, FaGraduationCap, FaDoorOpen, FaShuffle, FaRotateLeft, FaWandMagicSparkles, FaListCheck,
} from "react-icons/fa6";
import { tdGanNhom, tdLopLyThuyet, tdGvcn, tdLyThuyet, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate } from "../tiep-sinh/tiepSinhShared";
import { AnhGv } from "../tiep-sinh/DauMoiGiaoVien";
import { inHtml } from "../../util/inAn";
import { C, SHADOW, HEAD, tenLop } from "./xepLopShared";
import { tenLt, mauLt, useGvTheoTen, chiaTheoLt, lopLtHtml, xuatLopLtExcel } from "./khoaOto";

const CARD = "overflow-hidden rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };
const thuong = (v) => String(v || "").trim().toLowerCase();
const CAM = "linear-gradient(180deg,#ff8a2a,#ec6a00)";

function Head({ so, icon, children, extra }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
      {so ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[13px] font-extrabold" style={{ color: C.sidebar }}>{so}</span> : null}
      <span className="text-[17px]">{icon}</span> <span className="min-w-0 flex-1 truncate">{children}</span>
      {extra}
    </div>
  );
}

function NutVien({ onClick, icon, children, disabled, mau = C.sidebar, title }) {
  const b = (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border bg-white px-3 text-[13.5px] font-semibold transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
      style={{ borderColor: "#9cc3f5", color: mau }}>
      {icon}{children}
    </button>
  );
  return title ? <Tooltip title={title}>{b}</Tooltip> : b;
}

/** GV: ảnh + tên + ngày sinh (tra từ DS giáo viên) */
function GvNho({ ten, gvTheoTen, size = 40, doc = false }) {
  const gv = gvTheoTen(ten);
  if (!ten) return <span className="text-[13px] font-semibold" style={{ color: C.danger }}>Chưa có giáo viên</span>;
  return (
    <span className={`flex items-center gap-2 ${doc ? "flex-col text-center" : ""}`}>
      {gv ? <AnhGv gv={gv} size={size} /> : <span className="flex shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-300" style={{ width: size, height: size }}><FaUserTie /></span>}
      <span className="min-w-0 leading-tight">
        <b className="block text-[13.5px]" style={{ color: C.title }}>{doc ? ten : `GV: ${ten}`}</b>
        {gv?.ngay_sinh && <span className="text-[12px]" style={{ color: C.text }}>({fmtDate(gv.ngay_sinh)})</span>}
      </span>
    </span>
  );
}

/* ============================ BƯỚC 1 ============================ */

/**
 * Bước 1 (ô tô): danh sách học viên theo nhóm — mỗi nhóm 1 giáo viên + 1 xe, tối đa 5 học viên.
 * Đổi GV / đổi xe ngay trên nhóm; học viên chưa ghép nằm ở nhóm "Chưa ghép" để đưa vào nhóm.
 */
export function DsNhomView({ ct, busy, isFetching, goi, suaHv, onLamMoi, onSuaNhom, onThemNhom, onXoaNhom, onXemNhom, onTuDong, onThayHv, onBoHv }) {
  const { lop, nhom, hoc_vien: hv } = ct;
  const khoa = !!lop.xac_thuc_at;
  const gvTheoTen = useGvTheoTen();
  const [loc, setLoc] = useState({ q: "", gv: undefined, xe: undefined, nhom: undefined, tt: undefined });
  const [dong, setDong] = useState([]); // id nhóm đang thu gọn
  const [checked, setChecked] = useState([]);

  const khop = (h) => {
    const q = thuong(loc.q);
    return !q || [h.ho_ten, h.cccd, h.dien_thoai, h.ma_ho_so].some((v) => thuong(v).includes(q));
  };
  const nhomHien = nhom.filter((n) => (!loc.gv || n.giao_vien === loc.gv) && (!loc.xe || n.xe === loc.xe) && (!loc.nhom || n.id === loc.nhom) && loc.tt !== "chua");
  const chuaGhep = hv.filter((h) => !h.nhom_id && khop(h));
  const hienChua = !loc.gv && !loc.xe && !loc.nhom && loc.tt !== "da" && chuaGhep.length > 0;
  let stt = 0;
  const sttCua = new Map();
  for (const n of nhom) for (const h of hv.filter((x) => x.nhom_id === n.id)) sttCua.set(h.id, ++stt);
  for (const h of hv.filter((x) => !x.nhom_id)) sttCua.set(h.id, ++stt);

  const ganNhom = async (nhomId) => {
    if (await goi(() => tdGanNhom(lop.id, checked, nhomId), nhomId ? `Đã đưa ${checked.length} học viên vào nhóm` : "Đã bỏ khỏi nhóm")) setChecked([]);
  };
  const tick = (id, on) => setChecked((c) => (on ? [...c, id] : c.filter((x) => x !== id)));

  const dongHv = (h) => (
    <tr key={h.id} className="border-t border-slate-100 hover:bg-blue-50/40">
      <td className="w-10 px-2 py-1 text-center">{!khoa && <Checkbox checked={checked.includes(h.id)} onChange={(e) => tick(h.id, e.target.checked)} />}</td>
      <td className="w-12 py-1 text-center">{sttCua.get(h.id)}</td>
      <td className="px-2 py-1 font-semibold" style={{ color: C.title }}>{h.ho_ten}</td>
      <td className="px-2 py-1 text-center">{fmtDate(h.ngay_sinh)}</td>
      <td className="px-2 py-1 text-center">{h.cccd}</td>
      <td className="px-2 py-1 text-center">{h.dien_thoai}</td>
      <td className="px-2 py-1 text-center">
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-bold" style={{ background: "#DCF5E5", color: C.success }}><FaCircleCheck /> Đủ điều kiện</span>
      </td>
      <td className="w-20 px-2 py-1">
        {suaHv && (
          <span className="flex items-center justify-center gap-2.5">
            <Tooltip title="Thay bằng học viên khác"><button type="button" aria-label="Thay học viên" onClick={() => onThayHv(h)} style={{ color: C.primary }}><FaPen /></button></Tooltip>
            <Tooltip title="Bỏ khỏi lớp"><button type="button" aria-label="Bỏ khỏi lớp" onClick={() => onBoHv(h)} style={{ color: C.danger }}><FaUserMinus /></button></Tooltip>
          </span>
        )}
      </td>
    </tr>
  );
  const bang = (ds) => (
    <table className="w-full text-[13.5px]" style={{ color: "#263B5E" }}><tbody>{ds.map(dongHv)}</tbody></table>
  );

  return (
    <div className="p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Input allowClear placeholder="Tìm kiếm theo tên, CCCD, SĐT..." prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!h-9 min-w-[200px] flex-1"
          value={loc.q} onChange={(e) => setLoc((l) => ({ ...l, q: e.target.value }))} />
        <Select allowClear placeholder="Tất cả giáo viên" value={loc.gv} onChange={(v) => setLoc((l) => ({ ...l, gv: v }))} className="!h-9 w-[160px]"
          options={[...new Set(nhom.map((n) => n.giao_vien).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
        <Select allowClear placeholder="Tất cả xe" value={loc.xe} onChange={(v) => setLoc((l) => ({ ...l, xe: v }))} className="!h-9 w-[130px]"
          options={[...new Set(nhom.map((n) => n.xe).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
        <Select allowClear placeholder="Tất cả nhóm" value={loc.nhom} onChange={(v) => setLoc((l) => ({ ...l, nhom: v }))} className="!h-9 w-[120px]"
          options={nhom.map((n) => ({ value: n.id, label: `Nhóm ${n.stt}` }))} />
        <Select allowClear placeholder="Tất cả trạng thái" value={loc.tt} onChange={(v) => setLoc((l) => ({ ...l, tt: v }))} className="!h-9 w-[140px]"
          options={[{ value: "da", label: "Đã ghép nhóm" }, { value: "chua", label: "Chưa ghép nhóm" }]} />
        <Tooltip title="Làm mới">
          <button type="button" onClick={onLamMoi} aria-label="Làm mới" className="flex h-9 w-10 items-center justify-center rounded-lg border bg-white" style={{ borderColor: C.border, color: C.primary }}>
            <FaArrowsRotate className={isFetching ? "animate-spin" : ""} />
          </button>
        </Tooltip>
      </div>

      {!khoa && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <NutVien icon={<FaPlus />} onClick={() => onThemNhom(null)}>Thêm nhóm GV – xe</NutVien>
          <NutVien icon={<FaWandMagicSparkles />} onClick={onTuDong} disabled={busy || !hv.some((h) => !h.nhom_id)} title="Chia học viên chưa ghép vào nhóm 5 người, đề xuất GV + xe">Tự động ghép</NutVien>
          {checked.length > 0 && (
            <span className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-1 text-[13.5px]" style={{ background: C.soft, color: C.title }}>
              Đã chọn <b>{checked.length}</b>:
              <Select size="small" placeholder="Đưa vào nhóm..." className="w-[230px]" disabled={busy} value={null} onChange={ganNhom}
                options={nhom.map((n) => ({ value: n.id, label: `Nhóm ${n.stt} — ${n.giao_vien || "chưa có GV"} (${n.so_hv}/${ct.hv_moi_nhom})`, disabled: n.so_hv >= ct.hv_moi_nhom }))} />
              <button type="button" onClick={() => ganNhom(null)} disabled={busy} className="font-semibold" style={{ color: C.danger }}>Bỏ khỏi nhóm</button>
              <button type="button" onClick={() => setChecked([])} style={{ color: C.sub }}>Bỏ chọn</button>
            </span>
          )}
        </div>
      )}

      <div className="flex max-h-[62vh] flex-col gap-2.5 overflow-y-auto pr-1">
        {nhomHien.map((n) => {
          const ds = hv.filter((h) => h.nhom_id === n.id && khop(h));
          const mo = !dong.includes(n.id);
          const du = n.so_hv === ct.hv_moi_nhom;
          return (
            <div key={n.id} className="rounded-xl border" style={{ borderColor: "#cfe0fb", background: "#f7fbff" }}>
              <div className="flex flex-wrap items-center gap-3 px-3 py-2">
                <button type="button" aria-label={mo ? "Thu gọn" : "Mở"} onClick={() => setDong((d) => (mo ? [...d, n.id] : d.filter((x) => x !== n.id)))} style={{ color: C.title }}>
                  {mo ? <FaChevronDown /> : <FaChevronRight />}
                </button>
                <span className="rounded-lg px-2.5 py-1 text-center text-[12.5px] font-bold leading-tight text-white" style={{ background: C.primary }}>Nhóm {n.stt}<br />({n.so_hv} HV)</span>
                <span className="min-w-[200px] flex-1"><GvNho ten={n.giao_vien} gvTheoTen={gvTheoTen} /></span>
                <span className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: C.title }}>
                  <FaCarSide style={{ color: C.primary }} /> Xe: {n.xe || <span style={{ color: C.danger }}>chưa có</span>}{n.xe_b1 ? ` · ${n.xe_b1}` : ""}
                </span>
                <span className="rounded-full px-2.5 py-0.5 text-[12.5px] font-bold" style={du ? { background: "#dbe9ff", color: C.sidebar } : n.so_hv > ct.hv_moi_nhom ? { background: "#FDE4E4", color: C.danger } : { background: "#FFF1DC", color: "#c2560a" }}>
                  {n.so_hv} / {ct.hv_moi_nhom} học viên
                </span>
                {!khoa && (
                  <span className="flex items-center gap-1.5">
                    <NutVien icon={<FaUserTie />} onClick={() => onSuaNhom(n)}>Đổi GV</NutVien>
                    <NutVien icon={<FaCarSide />} onClick={() => onSuaNhom(n)}>Đổi xe</NutVien>
                    <Dropdown trigger={["click"]} menu={{
                      items: [
                        { key: "them", icon: <FaUserPlus />, label: "Thêm / bỏ học viên trong nhóm", onClick: () => onXemNhom(n) },
                        { key: "xoa", icon: <FaTrash />, danger: true, label: "Xoá nhóm", onClick: () => onXoaNhom(n) },
                      ],
                    }}>
                      <button type="button" aria-label="Thêm thao tác" className="flex h-9 w-10 items-center justify-center rounded-lg border bg-white" style={{ borderColor: "#9cc3f5", color: C.sidebar }}><FaEllipsis /></button>
                    </Dropdown>
                  </span>
                )}
              </div>
              {mo && (ds.length ? <div className="border-t bg-white px-1" style={{ borderColor: "#e3edfb" }}>{bang(ds)}</div>
                : <div className="border-t bg-white py-2 text-center text-[13px]" style={{ borderColor: "#e3edfb", color: C.sub }}>Nhóm chưa có học viên</div>)}
            </div>
          );
        })}
        {hienChua && (
          <div className="rounded-xl border-2 border-dashed" style={{ borderColor: "#f5c58f", background: "#fffaf3" }}>
            <div className="flex items-center gap-2 px-3 py-2 text-[14px] font-bold" style={{ color: "#c2560a" }}>
              <FaCircleInfo /> Chưa ghép nhóm ({chuaGhep.length} học viên) — tick rồi chọn “Đưa vào nhóm”
            </div>
            <div className="border-t bg-white px-1" style={{ borderColor: "#f8dcb8" }}>{bang(chuaGhep)}</div>
          </div>
        )}
        {!nhomHien.length && !hienChua && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={hv.length ? "Không có nhóm phù hợp bộ lọc" : "Lớp chưa có học viên — xếp học viên ở màn Vào khóa"} />}
      </div>
    </div>
  );
}

/** Thẻ "Cơ cấu phân nhóm" (cột phải bước 1) */
export function CoCauNhom({ ct }) {
  const tq = ct.tong_quan;
  const o = [
    [<FaUserTie key="i" />, tq.giao_vien, "Giáo viên"],
    [<FaCarSide key="i" />, tq.xe + (tq.xe_b1 || 0), "Xe tập lái"],
    [<FaLayerGroup key="i" />, ct.nhom.length, "Nhóm"],
    [<FaUsers key="i" />, tq.tong_hv, "Học viên"],
  ];
  return (
    <div className={CARD} style={cardStyle}>
      <Head icon={<FaUsers />}>Cơ cấu phân nhóm</Head>
      <div className="grid grid-cols-4 divide-x p-2" style={{ borderColor: C.border }}>
        {o.map(([ic, v, t]) => (
          <div key={t} className="flex flex-col items-center py-2">
            <span className="text-[20px]" style={{ color: C.primary }}>{ic}</span>
            <b className="text-[22px] leading-tight" style={{ color: C.title }}>{v}</b>
            <span className="text-[12.5px]" style={{ color: C.text }}>{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ====================== BƯỚC 2 / 3: LỚP LÝ THUYẾT ====================== */

/** GV lý thuyết + phòng học (sửa trong popup) */
function GvLyThuyetModal({ open, ct, goiY, onClose, onSaved }) {
  const { lop } = ct;
  const [gv, setGv] = useState(lop.gv_ly_thuyet || "");
  const [phong, setPhong] = useState(lop.phong_hoc || "");
  const [luu, setLuu] = useState(false);
  const opt = (ds, v) => ds.filter((x) => !v || thuong(x).includes(thuong(v))).slice(0, 50).map((x) => ({ value: x }));
  const ok = async () => {
    if (!gv.trim()) return message.warning("Chọn hoặc nhập giáo viên lý thuyết");
    setLuu(true);
    try {
      await tdLyThuyet(lop.id, { gv_ly_thuyet: gv.trim(), phong_hoc: phong.trim() });
      message.success("Đã lưu giáo viên lý thuyết / phòng học");
      onSaved();
    } catch (e) {
      message.error(errMsg(e, "Lưu thất bại"));
    } finally {
      setLuu(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} onOk={ok} confirmLoading={luu} okText="Lưu" cancelText="Huỷ" destroyOnHidden width={480} title="Giáo viên lý thuyết & phòng dạy">
      <div className="flex flex-col gap-3 py-2">
        <div>
          <div className="mb-1 font-semibold">Giáo viên lý thuyết (phụ trách các lớp LT)</div>
          <AutoComplete className="w-full" value={gv} onChange={setGv} options={opt((goiY?.gv_ly_thuyet || []).map((g) => g.ten), gv)} placeholder="Chọn hoặc nhập tên" />
        </div>
        <div>
          <div className="mb-1 font-semibold">Phòng dạy</div>
          <AutoComplete className="w-full" value={phong} onChange={setPhong} options={opt(goiY?.phong_hoc || [], phong)} placeholder="VD: LT-A1" />
        </div>
      </div>
    </Modal>
  );
}

/** Thẻ 1 lớp lý thuyết: bảng học viên theo nhóm, cột GV phụ trách + xe gộp theo nhóm */
function TheLopLt({ l, gvTheoTen, khop, chon, setChon, khoa, onXoaLop, onIn, thucHanh }) {
  const mau = mauLt(l.so);
  const nhomHien = l.nhom.map((n) => ({ ...n, ds: n.hoc_vien.filter(khop) })).filter((n) => n.ds.length || !n.hoc_vien.length);
  const idsLop = l.nhom.flatMap((n) => n.hoc_vien.map((h) => h.id));
  const tatCa = idsLop.length > 0 && idsLop.every((id) => chon.includes(id));
  const qua = l.hv > 35;
  let stt = 0;
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
      <div className="flex items-center gap-2 px-3 py-2 text-white" style={{ background: mau.head }}>
        {!khoa && <Checkbox checked={tatCa} disabled={!idsLop.length} onChange={(e) => setChon((c) => (e.target.checked ? [...new Set([...c, ...idsLop])] : c.filter((x) => !idsLop.includes(x))))} />}
        <FaGraduationCap className="text-[17px]" />
        <span className="min-w-0 flex-1 truncate text-[16px] font-bold">Lớp {tenLt(l.so)} <span className="font-normal opacity-90">({l.hv} học viên)</span></span>
        <span className="rounded-full px-2.5 py-0.5 text-[13px] font-bold" style={{ background: qua ? "#fee2e2" : "#fff", color: qua ? C.danger : mau.nhan }}>{l.hv} / 35</span>
        <Dropdown trigger={["click"]} menu={{
          items: [
            { key: "in", icon: <FaPrint />, label: `In danh sách lớp ${tenLt(l.so)}`, onClick: onIn },
            !khoa && { key: "xoa", icon: <FaTrash />, danger: true, disabled: l.nhom.length > 0, label: l.nhom.length ? "Xoá lớp (chuyển hết nhóm trước)" : "Xoá lớp trống", onClick: onXoaLop },
          ].filter(Boolean),
        }}>
          <button type="button" aria-label="Thao tác lớp" className="px-1 text-[18px] text-white"><FaEllipsis /></button>
        </Dropdown>
      </div>
      {thucHanh && (
        <div className="px-3 py-1 text-[12.5px]" style={{ background: mau.nhat, color: mau.nhan }}>GV chủ nhiệm TH: <b>{l.gvcn || "chưa chọn"}</b></div>
      )}
      <div className="max-h-[46vh] overflow-y-auto">
        <table className="w-full text-[13px]" style={{ color: "#263B5E" }}>
          <thead className="sticky top-0 z-10 bg-white">
            <tr style={{ color: C.title }}>
              {!khoa && <th className="w-8" />}
              <th className="w-10 py-1.5">STT</th><th className="w-12">Nhóm</th><th className="text-left">Họ và tên</th><th className="w-[120px]">GV phụ trách</th><th className="w-[92px]">Xe</th>
            </tr>
          </thead>
          <tbody>
            {nhomHien.map((n) => (n.ds.length ? n.ds : [null]).map((h, i) => (
              <tr key={h ? h.id : `n${n.id}`} className={i === 0 ? "border-t" : ""} style={{ borderColor: "#e3edfb", background: n.stt % 2 ? "#fff" : mau.nhat }}>
                {!khoa && <td className="px-1 text-center">{h && <Checkbox checked={chon.includes(h.id)} onChange={(e) => setChon((c) => (e.target.checked ? [...c, h.id] : c.filter((x) => x !== h.id)))} />}</td>}
                <td className="py-1 text-center">{h ? ++stt : ""}</td>
                <td className="text-center"><span className="rounded px-1.5 py-0.5 text-[11.5px] font-bold" style={{ background: mau.badge, color: mau.nhan }}>N{n.stt}</span></td>
                <td className="truncate px-1 font-medium">{h ? h.ho_ten : <i style={{ color: C.sub }}>Nhóm chưa có học viên</i>}</td>
                {i === 0 && (
                  <>
                    <td rowSpan={Math.max(1, n.ds.length)} className="border-l px-1 py-1 align-middle" style={{ borderColor: "#e3edfb" }}>
                      <GvNho ten={n.giao_vien} gvTheoTen={gvTheoTen} size={38} doc />
                    </td>
                    <td rowSpan={Math.max(1, n.ds.length)} className="border-l px-1 text-center align-middle text-[12.5px] font-bold" style={{ borderColor: "#e3edfb", color: C.title }}>
                      <FaCarSide className="mx-auto mb-0.5 text-[18px]" style={{ color: mau.nhan }} />{n.xe || "—"}{n.xe_b1 && <div className="font-normal">{n.xe_b1}</div>}
                    </td>
                  </>
                )}
              </tr>
            )))}
            {!nhomHien.length && <tr><td colSpan={6} className="py-6 text-center" style={{ color: C.sub }}>{l.nhom.length ? "Không có học viên phù hợp" : "Lớp trống — chuyển nhóm vào đây"}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Bước 2 (Lý thuyết) / Bước 3 (Thực hành) — ô tô.
 * Lớp lý thuyết tối đa 35 HV, tự chia theo số học viên; chuyển nhóm giữa các lớp.
 * thucHanh: thêm chọn GV chủ nhiệm TH cho từng lớp (số GVCN = số lớp, mặc định ngẫu nhiên trong GV của khoá).
 */
export function LopLtView({ ct, goiY, busy, goi, onLamMoi, onQuayLai, onTiep, thucHanh = false, onGhepChiTiet }) {
  const { lop, hoc_vien: hv, nhom } = ct;
  const khoa = !!lop.xac_thuc_at;
  const gvTheoTen = useGvTheoTen();
  const [tab, setTab] = useState("lop");
  const [loc, setLoc] = useState({ q: "", lop: undefined, gv: undefined, nhom: undefined });
  const [chon, setChon] = useState([]);
  const [suaLt, setSuaLt] = useState(false);
  const dsLop = useMemo(() => chiaTheoLt(ct), [ct]);
  const gvKhoa = useMemo(() => [...new Set(nhom.map((n) => n.giao_vien).filter(Boolean))], [nhom]);
  const gvcn = dsLop.map((l) => l.gvcn);

  const lt = (body, ok) => goi(() => tdLopLyThuyet(lop.id, body), ok);
  const luuGvcn = (ds, ok) => goi(() => tdGvcn(lop.id, ds), ok);
  // GVCN ngẫu nhiên: mỗi lớp 1 GV khác nhau trong GV của khoá (thiếu GV thì cho lặp lại)
  const ngauNhien = () => {
    const tron = [...gvKhoa].sort(() => Math.random() - 0.5);
    return dsLop.map((_, i) => tron[i % Math.max(1, tron.length)] || null);
  };
  // Lần đầu vào Thực hành: chưa có GVCN nào -> tự chọn ngẫu nhiên (vẫn đổi được)
  const daTuChon = useRef(false);
  useEffect(() => {
    if (!thucHanh || khoa || daTuChon.current || !gvKhoa.length || gvcn.some(Boolean)) return;
    daTuChon.current = true;
    goi(() => tdGvcn(lop.id, ngauNhien()), "Đã chọn ngẫu nhiên GV chủ nhiệm thực hành — có thể đổi lại");
  });

  const khop = (h) => {
    const q = thuong(loc.q);
    return !q || [h.ho_ten, h.cccd, h.dien_thoai, h.ma_ho_so].some((v) => thuong(v).includes(q));
  };
  const lopHien = dsLop
    .filter((l) => !loc.lop || l.so === loc.lop)
    .map((l) => ({ ...l, nhom: l.nhom.filter((n) => (!loc.gv || n.giao_vien === loc.gv) && (!loc.nhom || n.id === loc.nhom)) }));
  const nhomChon = [...new Set(hv.filter((h) => chon.includes(h.id)).map((h) => h.nhom_id).filter(Boolean))];
  const chuyen = async (den) => {
    if (await lt({ kieu: "chuyen", nhom_ids: nhomChon, lop: den }, `Đã chuyển ${nhomChon.length} nhóm sang lớp ${tenLt(den)}`)) setChon([]);
  };
  const tongHv = hv.length;
  const chuaGhep = hv.filter((h) => !h.nhom_id).length;
  const gvLt = gvTheoTen(lop.gv_ly_thuyet);
  const mau = (i) => mauLt(i + 1);

  const thanhTren = thucHanh ? (
    <div className="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <div className={CARD} style={cardStyle}>
          <Head icon={<FaGraduationCap />}>Thông tin khóa học</Head>
          <div className="p-3">
            <div className="truncate text-[20px] font-extrabold" style={{ color: C.title }}>{tenLop(lop)}</div>
            <div className="text-[13px]" style={{ color: C.text }}>Ngày khai giảng: <b>{fmtDate(lop.ngay_khai_giang) || "—"}</b> · Dự kiến kết thúc: <b>{fmtDate(lop.ngay_ket_thuc) || "—"}</b></div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              {[[tongHv, "Học viên", "#e6f0ff", C.primary], [dsLop.length, "Lớp", "#f1eaff", C.purple], [nhom.length, "Nhóm", "#e6f7ec", C.success], [ct.tong_quan.xe + (ct.tong_quan.xe_b1 || 0), "Xe", "#f1eaff", C.purple]].map(([v, t, bg, c]) => (
                <div key={t} className="rounded-xl py-1.5" style={{ background: bg }}><b className="block text-[19px]" style={{ color: c }}>{v}</b><span className="text-[12px]" style={{ color: C.text }}>{t}</span></div>
              ))}
            </div>
          </div>
        </div>
        <div className={CARD} style={cardStyle}>
          <div className="flex flex-col gap-1.5 p-3 text-[13px]" style={{ color: C.title }}>
            <b className="flex items-center gap-2 text-[15px]"><FaListCheck style={{ color: C.primary }} /> Quy tắc thực hành</b>
            {[`Mỗi nhóm: ${ct.hv_moi_nhom} học viên + 1 GV + 1 xe`, `Số GV chủ nhiệm TH = số lớp (${dsLop.length} GV cho ${dsLop.length} lớp)`, "GV chủ nhiệm chọn từ GV thực hành của khoá", "Xe và giáo viên phải đủ điều kiện"].map((t) => (
              <span key={t} className="flex gap-2"><FaCircleCheck className="mt-0.5 shrink-0" style={{ color: C.success }} />{t}</span>
            ))}
          </div>
        </div>
      </div>
      <div className={CARD} style={cardStyle}>
        <Head icon={<FaUsers />}>Chọn giáo viên chủ nhiệm lớp thực hành</Head>
        <div className="p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[14px]" style={{ color: C.title }}>
            <FaLayerGroup style={{ color: C.primary }} /> Số lớp lý thuyết: <b>{dsLop.length} lớp</b> <FaArrowRight style={{ color: C.sub }} /> Cần chọn: <b>{dsLop.length} GV chủ nhiệm TH</b>
            <span className="flex-1" />
            {!khoa && (
              <>
                <button type="button" disabled={busy || !gvKhoa.length} onClick={() => luuGvcn(ngauNhien(), "Đã chọn ngẫu nhiên GV chủ nhiệm")}
                  className="flex h-9 items-center gap-1.5 rounded-lg px-3 font-semibold text-white disabled:opacity-50" style={{ background: C.primary }}><FaShuffle /> Chọn ngẫu nhiên</button>
                <NutVien icon={<FaRotateLeft />} disabled={busy} onClick={() => luuGvcn(dsLop.map(() => null), "Đã bỏ chọn GV chủ nhiệm")}>Chọn lại</NutVien>
              </>
            )}
          </div>
          {!gvKhoa.length && <div className="mb-2 text-[13px]" style={{ color: "#c2560a" }}>Khoá chưa có giáo viên thực hành — ghép GV cho các nhóm ở Bước 1 trước.</div>}
          <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {dsLop.map((l, i) => (
              <div key={l.so} className="flex items-center gap-2 rounded-xl border px-2.5 py-2" style={{ borderColor: "#cfe0fb", background: mau(i).nhat }}>
                <span className="shrink-0 leading-tight">
                  <b className="block text-[15px]" style={{ color: mau(i).nhan }}><FaGraduationCap className="mr-1 inline" />Lớp {tenLt(l.so)}</b>
                  <span className="text-[12px]" style={{ color: C.text }}>({l.hv} học viên)</span>
                </span>
                <span className="shrink-0">{l.gvcn && gvTheoTen(l.gvcn) ? <AnhGv gv={gvTheoTen(l.gvcn)} size={36} /> : null}</span>
                <Select className="min-w-0 flex-1" size="small" allowClear placeholder="GV chủ nhiệm TH" disabled={khoa || busy} value={l.gvcn || undefined}
                  onChange={(v) => luuGvcn(gvcn.map((x, j) => (j === i ? v || null : x)), "Đã đổi GV chủ nhiệm")}
                  options={gvKhoa.map((g) => ({ value: g, label: `${g}${gvTheoTen(g)?.ngay_sinh ? ` (${fmtDate(gvTheoTen(g).ngay_sinh)})` : ""}` }))} />
              </div>
            ))}
          </div>
          {onGhepChiTiet && !khoa && (
            <button type="button" onClick={onGhepChiTiet} className="mt-2 text-[13px] font-semibold underline" style={{ color: C.sidebar }}>Mở màn ghép GV – xe chi tiết (cách cũ)</button>
          )}
        </div>
      </div>
    </div>
  ) : (
    <div className="grid gap-3 lg:grid-cols-[250px_minmax(0,1fr)_minmax(0,300px)]">
      <div className={CARD} style={cardStyle}>
        <Head icon={<FaGraduationCap />}>Thông tin khóa học</Head>
        <div className="p-3">
          <div className="truncate text-[20px] font-extrabold" style={{ color: C.title }}>{tenLop(lop)}</div>
          <div className="text-[14px]" style={{ color: C.text }}><FaUsers className="mr-1 inline" style={{ color: C.primary }} />Tổng: <b className="text-[18px]" style={{ color: C.title }}>{tongHv}</b> học viên</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white px-4 py-2" style={cardStyle}>
        <span className="flex items-center gap-3 rounded-xl px-3 py-1.5" style={{ background: "#eef5ff" }}>
          <FaLayerGroup className="text-[26px]" style={{ color: C.purple }} />
          <span className="leading-tight"><span className="block text-[13px] font-semibold" style={{ color: C.title }}>Phân lớp lý thuyết</span><b className="text-[24px]" style={{ color: C.sidebar }}>{dsLop.length} lớp</b></span>
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {gvLt ? <AnhGv gv={gvLt} size={46} /> : <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-300"><FaUserTie /></span>}
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-[14px]" style={{ color: lop.gv_ly_thuyet ? C.title : C.danger }}>GV lý thuyết: {lop.gv_ly_thuyet || "chưa chọn"}</b>
            {gvLt?.ngay_sinh && <span className="text-[12.5px]" style={{ color: C.text }}>({fmtDate(gvLt.ngay_sinh)})</span>}
          </span>
        </span>
        <span className="flex items-center gap-2 text-[14px]" style={{ color: C.title }}>
          <FaDoorOpen style={{ color: C.primary }} /> Phòng dạy: <b>{lop.phong_hoc || "—"}</b>
          {!khoa && <button type="button" aria-label="Sửa GV lý thuyết / phòng" onClick={() => setSuaLt(true)} style={{ color: C.primary }}><FaPen /></button>}
        </span>
      </div>
      <div className="rounded-2xl border px-4 py-2 text-[13px]" style={{ borderColor: "#cfe0fb", background: "#eef5ff", color: C.title }}>
        <b className="flex items-center gap-1.5"><FaCircleInfo style={{ color: C.primary }} /> Quy định lớp lý thuyết:</b>
        <div>• Tối đa {ct.ly_thuyet.toi_da} học viên / 1 lớp (tự chia theo số học viên)</div>
        <div>• Có thể chuyển nhóm học viên giữa các lớp.</div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {thanhTren}
      {chuaGhep > 0 && (
        <div className="rounded-xl px-3 py-2 text-[13.5px]" style={{ background: "#fff6ec", color: "#c2560a" }}>
          <FaCircleInfo className="mr-1.5 inline" />Còn {chuaGhep} học viên chưa vào nhóm — chưa được xếp lớp. Quay lại Bước 1 để ghép nhóm.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[["lop", <FaUsers key="i" />, `Quản lý lớp ${thucHanh ? "thực hành" : "lý thuyết"} (${dsLop.length})`], ["ds", <FaUsers key="i" />, `Danh sách học viên (${tongHv})`]].map(([k, ic, t]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className="flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-bold"
            style={tab === k ? { background: C.primary, color: "#fff" } : { background: "#fff", color: C.title, border: `1px solid ${C.border}` }}>{ic} {t}</button>
        ))}
        <Input allowClear placeholder="Tìm học viên (họ tên, CCCD, SĐT...)" prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!h-9 min-w-[200px] flex-1"
          value={loc.q} onChange={(e) => setLoc((l) => ({ ...l, q: e.target.value }))} />
        <Select allowClear placeholder="Tất cả lớp" value={loc.lop} onChange={(v) => setLoc((l) => ({ ...l, lop: v }))} className="!h-9 w-[120px]"
          options={dsLop.map((l) => ({ value: l.so, label: `Lớp ${tenLt(l.so)}` }))} />
        <Select allowClear placeholder="Tất cả GV phụ trách" value={loc.gv} onChange={(v) => setLoc((l) => ({ ...l, gv: v }))} className="!h-9 w-[170px]"
          options={gvKhoa.map((g) => ({ value: g, label: g }))} />
        <Select allowClear placeholder="Tất cả nhóm" value={loc.nhom} onChange={(v) => setLoc((l) => ({ ...l, nhom: v }))} className="!h-9 w-[120px]"
          options={nhom.map((n) => ({ value: n.id, label: `Nhóm ${n.stt}` }))} />
        {!khoa && (
          <>
            <NutVien icon={<FaPlus />} disabled={busy} onClick={() => lt({ kieu: "them_lop" }, "Đã thêm lớp")}>Thêm lớp</NutVien>
            <NutVien icon={<FaScaleBalanced />} disabled={busy || !nhom.length} title="Chia lại đều các nhóm vào số lớp cần thiết (≤ 35 HV/lớp)"
              onClick={() => Modal.confirm({ title: "Cân bằng tự động?", content: "Chia lại toàn bộ nhóm vào các lớp lý thuyết (giữ nguyên nhóm, tối đa 35 học viên/lớp).", okText: "Cân bằng", onOk: () => lt({ kieu: "can_bang" }, "Đã cân bằng lớp") })}>
              Cân bằng tự động
            </NutVien>
          </>
        )}
      </div>

      {tab === "lop" ? (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {lopHien.map((l) => (
            <TheLopLt key={l.so} l={l} gvTheoTen={gvTheoTen} khop={khop} chon={chon} setChon={setChon} khoa={khoa} thucHanh={thucHanh}
              onIn={() => inHtml(lopLtHtml({ ...ct, ly_thuyet: { ...ct.ly_thuyet, lop: [ct.ly_thuyet.lop[l.so - 1]] } }, { thucHanh }))}
              onXoaLop={() => lt({ kieu: "xoa_lop", lop: l.so }, `Đã xoá lớp ${tenLt(l.so)}`)} />
          ))}
        </div>
      ) : (
        <div className={CARD} style={cardStyle}>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-[13.5px]" style={{ color: "#263B5E" }}>
              <thead className="sticky top-0" style={{ background: C.bg2, color: C.title }}>
                <tr>{["STT", "Lớp", "Nhóm", "Mã hồ sơ", "Họ và tên", "Ngày sinh", "CCCD", "SĐT", "GV phụ trách", "Xe", ...(thucHanh ? ["GV chủ nhiệm TH"] : [])].map((t) => <th key={t} className="px-2 py-2 text-left">{t}</th>)}</tr>
              </thead>
              <tbody>
                {dsLop.flatMap((l) => l.nhom.flatMap((n) => n.hoc_vien.filter(khop).map((h) => ({ l, n, h })))).map(({ l, n, h }, i) => (
                  <tr key={h.id} className="border-t" style={{ borderColor: "#e3edfb" }}>
                    <td className="px-2 py-1">{i + 1}</td><td className="px-2"><b style={{ color: mauLt(l.so).nhan }}>{tenLt(l.so)}</b></td><td className="px-2">N{n.stt}</td>
                    <td className="px-2">{h.ma_ho_so}</td><td className="px-2 font-semibold">{h.ho_ten}</td><td className="px-2">{fmtDate(h.ngay_sinh)}</td>
                    <td className="px-2">{h.cccd}</td><td className="px-2">{h.dien_thoai}</td><td className="px-2">{n.giao_vien || "—"}</td><td className="px-2">{n.xe || "—"}</td>
                    {thucHanh && <td className="px-2">{l.gvcn || "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Thanh dưới */}
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-2xl border bg-white/95 px-4 py-2.5 backdrop-blur" style={cardStyle}>
        <button type="button" onClick={onQuayLai} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-5 font-bold" style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaArrowLeft /> Quay lại
        </button>
        <span className="flex items-center gap-2 text-[14px]" style={{ color: C.title }}><FaUsers style={{ color: C.primary }} /> Đã chọn: <b>{chon.length} học viên</b>{nhomChon.length ? ` (${nhomChon.length} nhóm)` : ""}</span>
        <Dropdown disabled={khoa || !nhomChon.length || busy} trigger={["click"]} placement="top"
          menu={{ items: dsLop.map((l) => ({ key: String(l.so), label: `Lớp ${tenLt(l.so)} (${l.hv}/35)`, onClick: () => chuyen(l.so) })) }}>
          <button type="button" disabled={khoa || !nhomChon.length || busy}
            className="flex h-11 items-center gap-2 rounded-xl border px-4 font-semibold disabled:opacity-45" style={{ borderColor: C.border, color: C.title, background: "#f4f7fb" }}>
            <FaRightLeft /> Chuyển sang lớp khác <FaChevronDown className="text-[11px]" />
          </button>
        </Dropdown>
        <span className="flex-1" />
        <button type="button" onClick={() => inHtml(lopLtHtml(ct, { thucHanh }))} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 font-bold" style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaPrint /> {thucHanh ? "In danh sách nhóm" : "In danh sách lớp"}
        </button>
        <button type="button" onClick={() => xuatLopLtExcel(ct, { thucHanh })} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 font-bold" style={{ borderColor: "#9fd9b4", color: "#15803d" }}>
          <FaFileExcel /> Xuất Excel
        </button>
        <button type="button" onClick={onTiep} className="flex h-11 items-center gap-2 rounded-xl px-6 text-[16px] font-bold text-white transition hover:brightness-105" style={{ background: CAM, boxShadow: "0 6px 16px #ec6a0055" }}>
          {thucHanh ? "Sang bước 4: Tổng quan" : "Sang bước 3: Thực hành"} <FaArrowRight />
        </button>
      </div>

      {suaLt && <GvLyThuyetModal open ct={ct} goiY={goiY} onClose={() => setSuaLt(false)} onSaved={() => { setSuaLt(false); onLamMoi(); }} />}
    </div>
  );
}
