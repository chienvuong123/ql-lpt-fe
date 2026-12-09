import { useMemo, useState } from "react";
import { Dropdown, Empty, Input, Select, Spin, Tooltip } from "antd";
import {
  FaUsers, FaUserGroup, FaCarSide, FaCircleCheck, FaTriangleExclamation, FaMagnifyingGlass, FaArrowsRotate, FaWandMagicSparkles,
  FaPlus, FaPen, FaTrashCan, FaEllipsis, FaArrowLeft, FaArrowRight, FaFileLines, FaGraduationCap, FaRegCalendarDays, FaUserShield,
  FaPlay, FaLock, FaUserTie, FaCheck, FaListUl,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { fmtDate } from "../tiep-sinh/tiepSinhShared";
import { C, SHADOW, HEAD, tenLop } from "./xepLopShared";

const CARD = "overflow-hidden rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };
const bs = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const thuong = (v) => String(v || "").trim().toLowerCase();
const so2 = (n) => String(n).padStart(2, "0");

function Head({ icon, children, extra }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
      <span className="text-[18px]">{icon}</span> <span className="min-w-0 flex-1 truncate">{children}</span>
      {extra}
    </div>
  );
}

function Tile({ icon, value, label, color, bg }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl px-1 py-2.5 text-center" style={{ background: bg }}>
      <span className="text-[22px]" style={{ color }}>{icon}</span>
      <span className="text-[26px] font-extrabold leading-tight tabular-nums" style={{ color: C.title }}>{value}</span>
      <span className="text-[13px] font-semibold" style={{ color: C.text }}>{label}</span>
    </div>
  );
}

/** Thẻ 1 nhóm: giáo viên + xe + danh sách học viên (tối đa hvMoiNhom) */
function TheNhom({ n, hv, ct, khoa, onSua, onXem, onXoa }) {
  const max = ct.hv_moi_nhom;
  const du = !!n.giao_vien && (n.xe || !ct.bat_buoc_xe) && (n.xe_b1 || !ct.can_xe_b1) && hv.length > 0;
  const day = du && hv.length >= max;
  const slot = Array.from({ length: Math.max(max, hv.length) }, (_, i) => hv[i] || null);
  const tt = day ? { t: "Đã ghép", bg: "#DCF5E5", c: C.success, i: <FaPlay /> } : du ? { t: `Thiếu ${max - hv.length} HV`, bg: "#FFF3DC", c: "#D98A00", i: <FaTriangleExclamation /> } : { t: "Chưa đủ GV/xe", bg: "#FDE4E4", c: C.danger, i: <FaTriangleExclamation /> };
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border bg-white p-3.5 transition hover:-translate-y-0.5" style={{ borderColor: day ? "#BFE6CC" : C.border, boxShadow: SHADOW }}>
      <div className="flex items-start gap-2">
        <div className="leading-tight">
          <div className="text-[18px] font-extrabold" style={{ color: C.title }}>Nhóm {so2(n.stt)}</div>
          <div className="text-[13px] font-bold" style={{ color: C.text }}>{hv.length} HV</div>
        </div>
        <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold" style={{ background: tt.bg, color: tt.c }}>
          {tt.i} {tt.t}
        </span>
        {!khoa && (
          <Dropdown trigger={["click"]} menu={{ items: [
            { key: "s", icon: <FaPen />, label: "Đổi giáo viên / xe", onClick: onSua },
            { key: "x", icon: <FaListUl />, label: "Học viên trong nhóm", onClick: onXem },
            { type: "divider" },
            { key: "d", icon: <FaTrashCan />, danger: true, label: "Xoá nhóm", onClick: onXoa },
          ] }}>
            <button type="button" aria-label="Thao tác nhóm" className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-blue-50" style={{ color: C.sub }}><FaEllipsis /></button>
          </Dropdown>
        )}
      </div>

      <button type="button" onClick={khoa ? onXem : onSua} className="mt-2 flex items-center gap-3 rounded-xl p-1 text-left hover:bg-[#F5F9FF]">
        <span className="relative flex h-[62px] w-[62px] shrink-0 flex-col items-center justify-center rounded-full" style={{ background: "#E4EFFD" }}>
          <FaUserTie className="text-[20px]" style={{ color: C.primary }} />
          <FaCarSide className="text-[24px]" style={{ color: C.sidebar }} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[12px]" style={{ color: C.text }}>Giáo viên:</span>
          <span className="block truncate text-[16px] font-extrabold" style={{ color: n.giao_vien ? C.title : C.danger }}>{n.giao_vien || "Chưa có giáo viên"}</span>
          <span className="mt-1 block text-[12px]" style={{ color: C.text }}>Xe tập lái{ct.can_xe_b1 ? " / BSTĐ (B1)" : ""}:</span>
          <span className="block truncate text-[15px] font-extrabold" style={{ color: n.xe || !ct.bat_buoc_xe ? C.title : C.danger }}>
            {n.xe || (ct.bat_buoc_xe ? "Chưa có xe" : "Mô tô — không cần xe")}
            {ct.can_xe_b1 && <span style={{ color: n.xe_b1 ? C.purple : C.danger }}> · {n.xe_b1 || "thiếu xe B1"}</span>}
          </span>
        </span>
      </button>

      <ol className="m-0 mt-2 grid list-none grid-flow-col grid-rows-3 gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 text-[13px]" style={{ background: C.bg2 }}>
        {slot.map((h, i) => (
          <li key={h?.id || `t${i}`} className="truncate" style={{ color: h ? C.title : C.sub }} title={h?.ho_ten}>
            {i + 1}. {h ? h.ho_ten : <i>— trống —</i>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Bước 2 — Ghép giáo viên – xe: thẻ nhóm trực quan + giáo viên / xe còn trống */
export default function GhepNhomView({ ct, goiY, goiYB1, busy, isFetching, onTuDong, onSuaNhom, onThemNhom, onXoaNhom, onXemNhom, onLamMoi, onQuayLai, onTiep, onXemChiTiet }) {
  const { lop, nhom, hoc_vien: hv, tong_quan: tq } = ct;
  const khoa = !!lop.xac_thuc_at;
  const [tim, setTim] = useState("");
  const [locGv, setLocGv] = useState();
  const [locXe, setLocXe] = useState();

  const hvTheoNhom = useMemo(() => {
    const m = new Map(nhom.map((n) => [n.id, []]));
    hv.forEach((h) => h.nhom_id && m.get(h.nhom_id)?.push(h));
    return m;
  }, [nhom, hv]);

  // GV / xe còn trống: chưa dùng trong lớp này và không bận lớp khác trùng thời gian
  const { gvTrong, xeTrong } = useMemo(() => {
    const gvDung = new Set([...nhom.map((n) => thuong(n.giao_vien)), ...(ct.ban?.giao_vien || [])]);
    const xeDung = new Set([...nhom.flatMap((n) => [bs(n.xe), bs(n.xe_b1)]), ...(ct.ban?.xe || [])]);
    const moc = lop.ngay_ket_thuc || lop.ngay_khai_giang || dayjs().format("YYYY-MM-DD");
    const xeAll = [...(goiY?.xe || []), ...(ct.can_xe_b1 ? (goiYB1?.xe || []) : [])];
    const seen = new Set();
    return {
      gvTrong: (goiY?.giao_vien || []).filter((g) => g.ten && !gvDung.has(thuong(g.ten))),
      xeTrong: xeAll.filter((x) => {
        const k = bs(x.bien_so_xe);
        if (!k || seen.has(k) || xeDung.has(k) || (x.het_han_gpxtl && x.het_han_gpxtl < moc)) return false;
        seen.add(k);
        return true;
      }),
    };
  }, [nhom, ct, goiY, goiYB1, lop]);

  const q = thuong(tim);
  const nhomLoc = nhom.filter((n) => {
    const ds = hvTheoNhom.get(n.id) || [];
    return (!locGv || n.giao_vien === locGv) && (!locXe || n.xe === locXe || n.xe_b1 === locXe) &&
      (!q || [n.giao_vien, n.xe, n.xe_b1, ...ds.map((h) => h.ho_ten)].some((v) => thuong(v).includes(q)));
  });
  const gvHien = gvTrong.filter((g) => !q || thuong(g.ten).includes(q));
  const xeHien = xeTrong.filter((x) => !q || thuong(x.bien_so_xe).includes(q));

  const conLai = tq.tong_hv - tq.da_ghep;
  const soThang = lop.ngay_khai_giang && lop.ngay_ket_thuc ? (dayjs(lop.ngay_ket_thuc).diff(dayjs(lop.ngay_khai_giang), "day") / 30).toFixed(1).replace(".0", "") : null;
  const xongGhep = nhom.length > 0 && !conLai && nhom.every((n) => n.giao_vien && (n.xe || !ct.bat_buoc_xe) && (n.xe_b1 || !ct.can_xe_b1));
  const btn = "flex h-[54px] items-center justify-center gap-2.5 rounded-2xl px-5 text-[16px] font-bold transition";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Cột trái */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaGraduationCap />}>Thông tin khóa học</Head>
            <div className="flex flex-col gap-2 p-4 text-[14px]" style={{ color: C.text }}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-[24px] font-extrabold" style={{ color: C.title }}>{tenLop(lop)}</span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold"
                  style={khoa ? { background: "#DCF5E5", color: C.success } : { background: "#DCF5E5", color: C.success }}>
                  {khoa ? <FaLock /> : <FaPlay />} {khoa ? "Đã xác thực" : xongGhep ? "Đã ghép xong" : "Đang tiến hành"}
                </span>
              </div>
              <div className="flex items-center gap-2"><FaRegCalendarDays style={{ color: C.primary }} />Ngày khai giảng: <b style={{ color: C.title }}>{fmtDate(lop.ngay_khai_giang) || "—"}</b></div>
              <div className="flex items-center gap-2"><FaRegCalendarDays style={{ color: C.primary }} />Dự kiến kết thúc: <b style={{ color: C.title }}>{fmtDate(lop.ngay_ket_thuc) || "—"}</b>{soThang && <span>({soThang} tháng)</span>}</div>
              <div className="mt-1 grid grid-cols-3 gap-2">
                <Tile icon={<FaUsers />} value={tq.tong_hv} label="Học viên" color={C.primary} bg={C.bg2} />
                <Tile icon={<FaUserGroup />} value={tq.giao_vien} label="Giáo viên" color={C.success} bg="#E6F7EC" />
                <Tile icon={<FaCarSide />} value={tq.xe + (tq.xe_b1 || 0)} label="Xe tập lái" color={C.purple} bg="#F1EAFF" />
              </div>
            </div>
          </div>

          <div className={CARD} style={cardStyle}>
            <div className="flex flex-col gap-2.5 p-4">
              <div className="flex items-center gap-2 text-[15px] font-bold" style={{ color: C.title }}><FaUserShield style={{ color: C.primary }} /> Quy tắc ghép nhóm</div>
              {[
                `Mỗi ${ct.hv_moi_nhom} học viên: 1 giáo viên + 1 xe${ct.can_xe_b1 ? " (+ 1 xe B1 đi kèm)" : ""}`,
                "Không trùng lịch giảng dạy",
                "Xe & giáo viên phải đủ điều kiện",
              ].map((t) => (
                <div key={t} className="flex items-center gap-2 text-[14px]" style={{ color: C.title }}><FaCircleCheck style={{ color: C.success }} /> {t}</div>
              ))}

              <Input allowClear placeholder="Tìm GV, tìm xe, học viên..." prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!mt-1 !h-10"
                value={tim} onChange={(e) => setTim(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Select allowClear placeholder="Tất cả giáo viên" value={locGv} onChange={setLocGv} className="!h-10" showSearch
                  options={[...new Set(nhom.map((n) => n.giao_vien).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
                <Select allowClear placeholder="Tất cả xe" value={locXe} onChange={setLocXe} className="!h-10" showSearch
                  options={[...new Set(nhom.flatMap((n) => [n.xe, n.xe_b1]).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
              </div>

              <div className="mt-1 text-[15px] font-bold" style={{ color: C.title }}>Danh sách giáo viên &amp; xe khả dụng</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { t: "Giáo viên", ds: gvHien, tong: gvTrong.length, key: (g) => g.ten, ten: (g) => g.ten, phu: (g) => [g.xe_b1, g.xe_b2].filter(Boolean).join(" · "), them: (g) => onThemNhom({ giao_vien: g.ten }) },
                  { t: "Xe tập lái", ds: ct.bat_buoc_xe ? xeHien : [], tong: ct.bat_buoc_xe ? xeTrong.length : 0, key: (x) => x.bien_so_xe, ten: (x) => x.bien_so_xe, phu: (x) => [x.hang, x.het_han_gpxtl && `GPXTL ${fmtDate(x.het_han_gpxtl)}`].filter(Boolean).join(" · "), them: (x) => onThemNhom({ xe: x.hang === "B1" && ct.can_xe_b1 ? "" : x.bien_so_xe, xe_b1: x.hang === "B1" && ct.can_xe_b1 ? x.bien_so_xe : "" }) },
                ].map((c) => (
                  <div key={c.t} className="min-w-0">
                    <div className="mb-1 text-[13px] font-bold" style={{ color: C.text }}>{c.t} (còn trống: {c.tong})</div>
                    <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto rounded-xl p-1.5" style={{ background: C.bg2 }}>
                      {c.ds.length ? c.ds.slice(0, 60).map((x) => (
                        <Tooltip key={c.key(x)} title={khoa ? c.phu(x) : `${c.phu(x) ? `${c.phu(x)} — ` : ""}bấm để tạo nhóm mới`}>
                          <button type="button" disabled={khoa} onClick={() => c.them(x)}
                            className="flex w-full items-center gap-1.5 truncate rounded-lg bg-white px-2 py-1 text-left text-[13px] hover:bg-blue-50 disabled:cursor-default"
                            style={{ color: C.title }}>
                            {c.t === "Giáo viên" ? <FaUserTie style={{ color: C.primary }} /> : <FaCarSide style={{ color: C.purple }} />}
                            <span className="truncate">{c.ten(x)}</span>
                          </button>
                        </Tooltip>
                      )) : (
                        <div className="flex items-center gap-1.5 px-2 py-3 text-[12px]" style={{ color: C.sub }}>
                          <FaCheck /> {c.t === "Xe tập lái" && !ct.bat_buoc_xe ? "Mô tô — không cần xe" : c.tong ? "Không khớp tìm kiếm" : "Đã được phân công cho khóa này"}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Danh sách nhóm */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaUsers />} extra={
              <span className="flex shrink-0 items-center gap-2">
                {!khoa && (
                  <>
                    <button type="button" onClick={() => onThemNhom(null)} className="flex items-center gap-1.5 rounded-lg bg-white/20 px-3 py-1 text-[13px] font-bold text-white hover:bg-white/30"><FaPlus /> Thêm nhóm</button>
                    <button type="button" onClick={onTuDong} disabled={busy || !conLai} className="flex items-center gap-1.5 rounded-lg bg-white/20 px-3 py-1 text-[13px] font-bold text-white hover:bg-white/30 disabled:opacity-50">
                      {busy ? <Spin size="small" /> : <FaWandMagicSparkles />} Tự động ghép
                    </button>
                  </>
                )}
                <button type="button" onClick={onLamMoi} className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-[13px] font-bold" style={{ color: C.sidebar }}>
                  <FaArrowsRotate className={isFetching ? "animate-spin" : ""} /> Làm mới
                </button>
              </span>
            }>
              Danh sách nhóm học <span className="font-medium">({nhom.length} nhóm, mỗi nhóm {ct.hv_moi_nhom} học viên{conLai ? ` · còn ${conLai} HV chưa ghép` : ""})</span>
            </Head>
            <div className="max-h-[calc(100vh-330px)] min-h-[300px] overflow-y-auto p-3">
              {nhomLoc.length ? (
                <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                  {nhomLoc.map((n) => (
                    <TheNhom key={n.id} n={n} hv={hvTheoNhom.get(n.id) || []} ct={ct} khoa={khoa}
                      onSua={() => onSuaNhom(n)} onXem={() => onXemNhom(n)} onXoa={() => onXoaNhom(n)} />
                  ))}
                </div>
              ) : (
                <Empty className="py-12" image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={nhom.length ? "Không có nhóm khớp bộ lọc" : <>Chưa có nhóm — bấm <b>Tự động ghép</b> hoặc chọn giáo viên còn trống bên trái</>} />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-[14px]" style={{ background: "#FFF8E6", borderColor: "#F5DDA0", color: C.title }}>
            <FaTriangleExclamation className="shrink-0 text-[20px]" style={{ color: "#E8A10C" }} />
            <span>
              <b style={{ color: "#C77700" }}>Lưu ý:</b> Giáo viên và xe <b>được giữ</b> trong thời gian{" "}
              <b style={{ color: C.danger }}>{fmtDate(lop.ngay_khai_giang) || "?"} – {fmtDate(lop.ngay_ket_thuc) || "?"}</b>
              {soThang ? ` (khoảng ${soThang} tháng)` : ""} để tránh trùng lịch với lớp khác.
              {!lop.ngay_ket_thuc && " Hãy nhập ngày dự kiến kết thúc ở bước 1."}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[auto_1fr_auto]">
        <button type="button" onClick={onQuayLai} className={`${btn} border-2 bg-white`} style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaArrowLeft /> Quay lại
        </button>
        <button type="button" onClick={onXemChiTiet} className={`${btn} justify-self-center border-2 bg-white`} style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaFileLines /> Xem danh sách chi tiết
        </button>
        <button type="button" onClick={onTiep} className={`${btn} text-white hover:brightness-105`}
          style={{ background: `linear-gradient(110deg, ${C.sidebar}, ${C.primary})`, boxShadow: "0 6px 16px rgba(8,120,249,0.3)" }}>
          <FaCheck /> {xongGhep ? "Hoàn tất ghép nhóm và chuyển sang bước 3" : "Chuyển sang bước 3"} <FaArrowRight />
        </button>
      </div>
    </div>
  );
}
