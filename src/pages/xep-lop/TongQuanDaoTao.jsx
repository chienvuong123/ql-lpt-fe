import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Select, Tooltip } from "antd";
import dayjs from "dayjs";
import {
  FaLayerGroup, FaBookOpen, FaUsers, FaChalkboardUser, FaCar, FaRegCalendarCheck, FaRegCalendar,
  FaArrowRight, FaBell, FaFlag, FaRegClock, FaCircleCheck, FaBuilding, FaGraduationCap, FaChartColumn,
  FaUserGroup, FaChevronRight, FaBullseye,
} from "react-icons/fa6";
import { useNow } from "../tiep-sinh/tiepSinhShared";

/*
 * Tổng quan đào tạo & khai giảng — bản giao diện cơ bản.
 * Toàn bộ số liệu đang lấy từ hàm duLieuMau() bên dưới; khi có API chỉ cần thay hàm này
 * (giữ nguyên cấu trúc object) là giao diện tự hiển thị số liệu thật.
 */
const ngay = (n) => dayjs().startOf("day").add(n, "day");

function duLieuMau() {
  return {
    the: { khoa: 12, lop: 48, hoc_vien: 1256, gv_day: 38, gv_tong: 45, xe_dung: 28, xe_tong: 32, lop_chuan_bi: 6, so_ngay: 15 },
    lop_sap_kg: [
      { ten: "B1 - K27/2025", hang: "B1", si_so: 28, toi_da: 30, kg: ngay(6), trang_thai: "san_sang" },
      { ten: "C1 - K10/2025", hang: "C1", si_so: 20, toi_da: 30, kg: ngay(8), trang_thai: "cho_si_so" },
      { ten: "B2 - K28/2025", hang: "B2", si_so: 18, toi_da: 35, kg: ngay(15), trang_thai: "du_dk" },
      { ten: "A1 - K25/2025", hang: "A1", si_so: 30, toi_da: 30, kg: ngay(11), trang_thai: "san_sang" },
    ],
    nguon_luc: { gv_trong: 7, xe_trong: 4, phong_trong: 2, phong_ten: "Phòng 02, 03" },
    canh_bao: [
      { muc: "do", text: `B2 - K27/2025 kết thúc sau 15 ngày (${ngay(15).format("DD/MM/YYYY")}) – Chuẩn bị khai giảng lớp kế tiếp.` },
      { muc: "cam", text: `C1 - K09/2025 còn 7 ngày (${ngay(7).format("DD/MM/YYYY")}) kết thúc đào tạo.` },
      { muc: "xanh", text: "2 lớp đang thiếu sĩ số (C1-K10, B2-K28)." },
      { muc: "luc", text: "3 giáo viên sắp kết thúc lớp, có thể nhận lớp mới." },
    ],
    gantt: [
      { ten: "B2 - K25/2025", hang: "B2", tu: ngay(-40), den: ngay(5), loai: "da_kg", nhan: "Đã khai giảng" },
      { ten: "B1 - K26/2025", hang: "B1", tu: ngay(-33), den: ngay(10), loai: "dao_tao", nhan: "Đang đào tạo" },
      { ten: "C1 - K09/2025", hang: "C1", tu: ngay(-26), den: ngay(7), loai: "dao_tao", nhan: "Đang đào tạo" },
      { ten: "B2 - K27/2025", hang: "B2", tu: ngay(5), den: ngay(15), loai: "chuan_bi", nhan: "Chuẩn bị KG", kg: ngay(15) },
      { ten: "A1 - K25/2025", hang: "A1", tu: ngay(4), den: ngay(11), loai: "chuan_bi", nhan: "Chuẩn bị KG", kg: ngay(11) },
      { ten: "B1 - K27/2025", hang: "B1", tu: ngay(3), den: ngay(6), loai: "chuan_bi", nhan: "Chuẩn bị KG", kg: ngay(6) },
      { ten: "C1 - K10/2025", hang: "C1", tu: ngay(2), den: ngay(8), loai: "chuan_bi", nhan: "Chuẩn bị KG", kg: ngay(8) },
    ],
    du_bao: [
      { ten: "B2 - K29/2025", kg: ngay(21), du_gv: true, du_xe: true },
      { ten: "B1 - K28/2025", kg: ngay(23), du_gv: true, du_xe: true },
    ],
  };
}

const MAU_HANG = {
  A1: "bg-amber-100 text-amber-700", A: "bg-amber-100 text-amber-700",
  B: "bg-blue-100 text-blue-700", B1: "bg-rose-100 text-rose-600", B2: "bg-blue-100 text-blue-700",
  C: "bg-violet-100 text-violet-700", C1: "bg-violet-100 text-violet-700",
};
const TRANG_THAI = {
  san_sang: { text: "Sẵn sàng", cls: "bg-green-100 text-green-700" },
  cho_si_so: { text: "Chờ đủ sĩ số", cls: "bg-orange-100 text-orange-600" },
  du_dk: { text: "Đủ điều kiện", cls: "bg-emerald-100 text-emerald-700" },
};
const GANTT_LOAI = {
  dao_tao: { text: "Đào tạo", bar: "bg-blue-500 text-white", dot: "bg-blue-500" },
  chuan_bi: { text: "Chuẩn bị KG (≤ 15 ngày)", bar: "bg-yellow-300 text-slate-800", dot: "bg-yellow-400" },
  da_kg: { text: "Đã khai giảng", bar: "bg-green-500 text-white", dot: "bg-green-500" },
  du_kien: { text: "Dự kiến KG", bar: "bg-violet-500 text-white", dot: "bg-violet-500" },
};
const CANH_BAO = {
  do: { icon: FaFlag, cls: "bg-red-50 border-red-100", ic: "text-red-500" },
  cam: { icon: FaRegClock, cls: "bg-white border-slate-100", ic: "text-orange-500" },
  xanh: { icon: FaUserGroup, cls: "bg-white border-slate-100", ic: "text-blue-500" },
  luc: { icon: FaCircleCheck, cls: "bg-white border-slate-100", ic: "text-green-500" },
};
const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const HangTag = ({ hang }) => (
  <span className={`inline-block min-w-[34px] rounded-md px-1.5 py-0.5 text-center text-xs font-bold ${MAU_HANG[hang] || "bg-slate-100 text-slate-600"}`}>{hang}</span>
);

const Panel = ({ icon, title, extra, children, className = "" }) => (
  <section className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
    <header className="flex items-center gap-2 bg-gradient-to-r from-[#1d4ed8] to-[#3b82f6] px-4 py-2.5 text-white">
      <span className="flex shrink-0">{icon}</span>
      <h2 className="m-0 flex-1 truncate text-[15px] font-semibold text-white">{title}</h2>
      {extra}
    </header>
    <div className="flex-1 p-3">{children}</div>
  </section>
);

const KPI = ({ icon, label, value, note, tone }) => (
  <div className={`flex items-center gap-3 rounded-xl border p-3 shadow-sm ${tone.box}`}>
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${tone.icon}`}>{icon}</span>
    <div className="min-w-0 flex-1">
      <div className={`truncate text-sm font-medium ${tone.label}`}>{label}</div>
      <div className="flex items-center gap-2">
        <span className={`text-2xl font-bold tabular-nums ${tone.value}`}>{value}</span>
        {note && <span className="rounded-md bg-green-200/70 px-1.5 py-0.5 text-xs font-semibold text-green-800">{note}</span>}
      </div>
    </div>
  </div>
);

const TONES = {
  blue: { box: "bg-gradient-to-br from-blue-600 to-blue-500 border-blue-600", icon: "bg-white/20 text-white", label: "text-blue-50", value: "text-white" },
  green: { box: "bg-green-50 border-green-100", icon: "text-green-600", label: "text-slate-600", value: "text-slate-800" },
  sky: { box: "bg-sky-50 border-sky-100", icon: "text-blue-600", label: "text-slate-600", value: "text-slate-800" },
  violet: { box: "bg-violet-50 border-violet-100", icon: "text-violet-600", label: "text-slate-600", value: "text-slate-800" },
  indigo: { box: "bg-indigo-50 border-indigo-100", icon: "text-blue-700", label: "text-slate-600", value: "text-slate-800" },
  emerald: { box: "bg-emerald-50 border-emerald-100", icon: "text-emerald-600", label: "text-slate-600", value: "text-slate-800" },
};

const fmtSo = (n) => Number(n || 0).toLocaleString("vi-VN");

function Gantt({ rows }) {
  const [hang, setHang] = useState("all");
  const ds = hang === "all" ? rows : rows.filter((r) => r.hang === hang);
  const today = dayjs().startOf("day");
  const tu = today.subtract(1, "day");
  const days = Array.from({ length: 31 }, (_, i) => tu.add(i, "day"));
  const W = 100 / days.length;
  const pos = (d) => Math.max(0, Math.min(days.length, d.diff(tu, "day")));
  const thang = useMemo(() => {
    const m = [];
    days.forEach((d) => {
      const k = d.format("MM/YYYY");
      if (m.length && m[m.length - 1].k === k) m[m.length - 1].n += 1;
      else m.push({ k, n: 1, label: `Tháng ${d.month() + 1}/${d.year()}` });
    });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tu.valueOf()]);
  const hangOpts = [...new Set(rows.map((r) => r.hang))];

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        <div className="flex">
          <div className="w-[210px] shrink-0 pr-2">
            <Select size="small" className="w-full" value={hang} onChange={setHang}
              options={[{ value: "all", label: "Tất cả hạng" }, ...hangOpts.map((h) => ({ value: h, label: `Hạng ${h}` }))]} />
          </div>
          <div className="flex flex-1 text-center text-xs font-semibold text-slate-600">
            {thang.map((m) => (
              <div key={m.k} style={{ width: `${m.n * W}%` }} className="border-l border-slate-200 bg-slate-50 py-1">{m.label}</div>
            ))}
          </div>
        </div>
        <div className="flex border-b border-slate-200">
          <div className="flex w-[210px] shrink-0 text-xs font-semibold text-slate-600">
            <span className="flex-1 py-1">Lớp (Khóa)</span><span className="w-12 py-1 text-center">Hạng</span>
          </div>
          <div className="flex flex-1">
            {days.map((d) => (
              <div key={d.valueOf()} style={{ width: `${W}%` }}
                className={`border-l border-slate-100 py-1 text-center text-[10px] tabular-nums ${d.isSame(today) ? "font-bold text-red-600" : "text-slate-500"}`}>
                {d.format("DD")}
              </div>
            ))}
          </div>
        </div>
        {ds.map((r) => {
          const a = pos(r.tu), b = Math.max(a + 1, pos(r.den.add(1, "day")));
          const meta = GANTT_LOAI[r.loai];
          return (
            <div key={r.ten} className="flex items-center border-b border-slate-50">
              <div className="flex w-[210px] shrink-0 items-center text-sm">
                <span className="flex-1 truncate py-2 font-medium text-slate-700">{r.ten}</span>
                <span className="w-12 text-center"><HangTag hang={r.hang} /></span>
              </div>
              <div className="relative h-9 flex-1"
                style={{ backgroundImage: `repeating-linear-gradient(to right, #f1f5f9 0, #f1f5f9 1px, transparent 1px, transparent ${100 / days.length}%)` }}>
                <Tooltip title={`${r.nhan}: ${r.tu.format("DD/MM")} – ${r.den.format("DD/MM/YYYY")}`}>
                  <div className={`absolute top-1.5 flex h-6 items-center truncate rounded-full px-3 text-xs font-medium shadow-sm ${meta.bar}`}
                    style={{ left: `${a * W}%`, width: `${(b - a) * W}%` }}>
                    {r.nhan}{r.loai !== "chuan_bi" && ` (${r.tu.format("DD/MM")} – ${r.den.format("DD/MM")})`}
                  </div>
                </Tooltip>
                {r.kg && (
                  <span className="absolute top-1.5 ml-1 flex h-6 items-center gap-1 whitespace-nowrap rounded-full bg-violet-500 px-2 text-xs font-semibold text-white"
                    style={{ left: `${b * W}%` }}>
                    <FaFlag className="text-[10px]" /> KG: {r.kg.format("DD/MM")}
                  </span>
                )}
                <div className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-red-500"
                  style={{ left: `${(pos(today) + 0.5) * W}%` }} />
              </div>
            </div>
          );
        })}
        {!ds.length && <div className="py-6 text-center text-sm text-slate-400">Không có lớp</div>}
      </div>
    </div>
  );
}

export default function TongQuanDaoTao() {
  const navigate = useNavigate();
  const now = useNow();
  const d = useMemo(() => duLieuMau(), []);
  const t = d.the;

  return (
    <div className="min-h-full space-y-4 bg-slate-50 p-4">
      {/* Tiêu đề */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-gradient-to-r from-blue-50 to-white px-5 py-3 shadow-sm">
        <FaGraduationCap className="text-4xl text-blue-700" />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-2xl font-bold text-[#0f2d6b]">Tổng quan đào tạo &amp; khai giảng</h1>
          <p className="m-0 text-sm text-slate-600">Theo dõi toàn bộ khóa, lớp, giáo viên, xe và kế hoạch khai giảng</p>
        </div>
        <div className="flex items-center gap-3 text-[#0f2d6b]">
          <FaRegCalendar className="text-3xl text-blue-600" />
          <div className="leading-tight">
            <div className="text-sm font-medium">{THU[dayjs(now).day()]}, {dayjs(now).format("DD/MM/YYYY")}</div>
            <div className="text-lg font-semibold tabular-nums">{dayjs(now).format("HH:mm:ss")}</div>
          </div>
        </div>
      </div>

      {/* Thẻ số liệu */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPI icon={<FaLayerGroup />} label="Tổng số khóa" value={fmtSo(t.khoa)} tone={TONES.blue} />
        <KPI icon={<FaBookOpen />} label="Tổng số lớp học" value={fmtSo(t.lop)} tone={TONES.green} />
        <KPI icon={<FaUsers />} label="Tổng học viên" value={fmtSo(t.hoc_vien)} tone={TONES.sky} />
        <KPI icon={<FaChalkboardUser />} label="Giáo viên đang dạy" value={`${t.gv_day} / ${t.gv_tong}`} tone={TONES.violet} />
        <KPI icon={<FaCar />} label="Xe đang sử dụng" value={`${t.xe_dung} / ${t.xe_tong}`} tone={TONES.indigo} />
        <KPI icon={<FaRegCalendarCheck />} label="Lớp chuẩn bị KG" value={t.lop_chuan_bi} note={`${t.so_ngay} ngày tới`} tone={TONES.emerald} />
      </div>

      {/* Hàng giữa */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.9fr)_minmax(0,1fr)]">
        <Panel icon={<FaRegCalendarCheck />} title="Lớp cần khai giảng sắp tới (dự kiến)"
          extra={<button type="button" onClick={() => navigate("/khai-giang")} className="flex items-center gap-1 text-sm text-white/90 hover:text-white">Xem chi tiết <FaArrowRight /></button>}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-blue-50 text-slate-600">
                  {["Lớp (Khóa)", "Hạng", "Sĩ số", "Dự kiến KG", "Còn lại", "Trạng thái"].map((h) => (
                    <th key={h} className="px-2 py-2 text-left font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.lop_sap_kg.map((r) => {
                  const tt = TRANG_THAI[r.trang_thai];
                  return (
                    <tr key={r.ten} className="border-b border-slate-100 last:border-0">
                      <td className="px-2 py-2 font-semibold text-slate-700">{r.ten}</td>
                      <td className="px-2 py-2"><HangTag hang={r.hang} /></td>
                      <td className="px-2 py-2 tabular-nums">{r.si_so} / {r.toi_da}</td>
                      <td className="px-2 py-2 tabular-nums"><FaRegCalendar className="mr-1 inline text-blue-500" />{r.kg.format("DD/MM/YYYY")}</td>
                      <td className="px-2 py-2 tabular-nums">{r.kg.diff(dayjs().startOf("day"), "day")} ngày</td>
                      <td className="px-2 py-2"><span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${tt.cls}`}>{tt.text}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel icon={<FaGraduationCap />} title={`Nguồn lực sẵn sàng (${t.so_ngay} ngày tới)`}>
          <div className="space-y-2">
            {[
              { icon: FaUsers, label: "Giáo viên trống", v: d.nguon_luc.gv_trong, note: "Có thể nhận lớp mới" },
              { icon: FaCar, label: "Xe trống", v: d.nguon_luc.xe_trong, note: "Đủ điều kiện bố trí lớp" },
              { icon: FaBuilding, label: "Phòng học trống", v: d.nguon_luc.phong_trong, note: `(${d.nguon_luc.phong_ten})` },
            ].map((x) => (
              <div key={x.label} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                <x.icon className="shrink-0 text-2xl text-blue-600" />
                <div className="w-28 shrink-0">
                  <div className="text-xs text-slate-600">{x.label}</div>
                  <div className="text-xl font-bold text-blue-700">{x.v}</div>
                </div>
                <div className="text-xs text-slate-500">{x.note}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel icon={<FaBell />} title="Cảnh báo & Nhắc việc">
          <ul className="m-0 list-none space-y-2 p-0">
            {d.canh_bao.map((c) => {
              const m = CANH_BAO[c.muc];
              return (
                <li key={c.text} className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm text-slate-700 ${m.cls}`}>
                  <m.icon className={`shrink-0 text-lg ${m.ic}`} />
                  <span className="flex-1">{c.text}</span>
                  <FaChevronRight className="shrink-0 text-xs text-slate-400" />
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      {/* Hàng dưới */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel icon={<FaRegCalendar />} title="Lưu đồ tiến độ đào tạo các khóa (Gantt)"
          extra={
            <div className="hidden flex-wrap gap-3 text-xs lg:flex">
              {Object.entries(GANTT_LOAI).map(([k, v]) => (
                <span key={k} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-full ${v.dot}`} />{v.text}</span>
              ))}
            </div>
          }>
          <Gantt rows={d.gantt} />
        </Panel>

        <div className="flex flex-col gap-4">
          <Panel icon={<FaBullseye />} title="Dự báo lớp tiếp theo">
            <div className="space-y-2">
              {d.du_bao.map((x) => (
                <div key={x.ten} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3 shadow-sm">
                  <FaLayerGroup className="shrink-0 text-3xl text-blue-600" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-800">{x.ten}</div>
                    <div className="text-xs text-slate-500">Dự kiến KG: {x.kg.format("DD/MM/YYYY")}</div>
                    <div className="text-xs text-slate-500">(sau {x.kg.diff(dayjs().startOf("day"), "day")} ngày)</div>
                  </div>
                  <div className="space-y-1 text-xs font-semibold">
                    <div className={`flex items-center gap-1 ${x.du_gv ? "text-green-700" : "text-red-600"}`}>{x.du_gv ? "Đủ" : "Thiếu"} giáo viên <FaCircleCheck /></div>
                    <div className={`flex items-center gap-1 ${x.du_xe ? "text-green-700" : "text-red-600"}`}>{x.du_xe ? "Đủ" : "Thiếu"} xe <FaCircleCheck /></div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: FaRegCalendarCheck, label: "Kế hoạch KG", to: "/khai-giang" },
              { icon: FaUsers, label: "Phân công GV", to: "/dang-ky-xe-giao-vien" },
              { icon: FaCar, label: "Bố trí xe", to: "/danh-sach-xe" },
              { icon: FaChartColumn, label: "Báo cáo", to: "/danh-sach-lop" },
            ].map((b) => (
              <button key={b.label} type="button" onClick={() => navigate(b.to)}
                className="flex h-12 min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><b.icon className="text-base" /></span>
                <span className="truncate whitespace-nowrap">{b.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
