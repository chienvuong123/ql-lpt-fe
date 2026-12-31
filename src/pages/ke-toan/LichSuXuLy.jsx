import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input, Modal, Segmented, Spin, Table, Tag, Tooltip } from "antd";
import { FaClockRotateLeft, FaPrint, FaXmark, FaUser, FaCoins } from "react-icons/fa6";
import dayjs from "dayjs";
import { getKtLichSuXuLy } from "../../apis/apiTiepSinh";
import { fmtTien } from "../tiep-sinh/tiepSinhShared";
import { inHtml } from "./phieuThu";

const NAVY = "#0a3a8c";
const BLUE = "#0b5ed7";
const NHOM_XL = [
  { key: "tat_ca", label: "Tất cả" },
  { key: "chuyen_hang", label: "Chuyển hạng", mau: "purple" },
  { key: "chuyen_hoc_phi", label: "Chuyển học phí", mau: "blue" },
  { key: "bo_hoc", label: "Bỏ học", mau: "red" },
  { key: "vao_khoa", label: "Vào khóa", mau: "green" },
  { key: "khac", label: "Khác", mau: "default" },
];
const mauNhom = (k) => NHOM_XL.find((n) => n.key === k)?.mau || "default";
const tg = (v) => (v ? dayjs(v).format("HH:mm DD/MM/YYYY") : "—");
const tienCo = (v) => v !== null && v !== undefined;
const chenhTxt = (v) => (tienCo(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtTien(Math.abs(v))}` : "—");

function cot({ coHocVien, onHocVien }) {
  return [
    { title: "Thời gian", dataIndex: "thoi_gian", width: 130, render: (v) => <span className="whitespace-nowrap">{tg(v)}</span> },
    coHocVien && {
      title: "Học viên", width: 190,
      render: (_, r) => (
        <button type="button" className="text-left" onClick={() => onHocVien?.(r.ho_so_id)} title="Xem lịch sử học viên">
          <b className="text-[#0b5ed7] hover:underline">{r.ho_ten}</b>
          <div className="text-[12px] text-slate-500">{r.ma_ho_so} · {r.hang || "—"}</div>
        </button>
      ),
    },
    { title: "Loại xử lý", dataIndex: "loai_xu_ly", width: 150, render: (v, r) => <Tag color={mauNhom(r.nhom)} className="!whitespace-normal">{v}</Tag> },
    { title: "Nội dung", dataIndex: "noi_dung", ellipsis: { showTitle: false }, render: (v, r) => <Tooltip title={v}>{v}{r.doi_tac ? ` — ${r.doi_tac}` : ""}</Tooltip> },
    { title: "Hạng/Khóa trước → sau", width: 200, render: (_, r) => (r.truoc || r.sau ? <span>{r.truoc || "—"} → <b>{r.sau || "—"}</b></span> : "—") },
    { title: "Số tiền trước", dataIndex: "tien_truoc", width: 110, align: "right", render: (v) => (tienCo(v) ? fmtTien(v) : "—") },
    { title: "Số tiền sau", dataIndex: "tien_sau", width: 110, align: "right", render: (v) => (tienCo(v) ? fmtTien(v) : "—") },
    { title: "Chênh lệch", dataIndex: "chenh", width: 115, align: "right",
      render: (v) => <b className={v > 0 ? "text-green-700" : v < 0 ? "text-red-600" : ""}>{chenhTxt(v)}</b> },
    { title: "Người thực hiện", dataIndex: "nguoi", width: 140, ellipsis: true, render: (v) => v || "—" },
    { title: "Ghi chú", dataIndex: "ghi_chu", width: 150, ellipsis: true, render: (v) => v || "—" },
  ].filter(Boolean);
}

const headCell = (p) => <th {...p} style={{ ...p.style, background: "#eaf2ff", color: NAVY, fontWeight: 700 }} />;

/** Bảng lịch sử xử lý mọi học viên (ô tô + mô tô) — dùng trong màn Chuyển/Bỏ học */
export function BangLichSuXuLy({ loai }) {
  const [nhom, setNhom] = useState("tat_ca");
  const [loaiXe, setLoaiXe] = useState(loai || "tat_ca");
  const [tim, setTim] = useState("");
  const [hvId, setHvId] = useState(null);
  const { data, isFetching } = useQuery({
    queryKey: ["kt-lich-su-xu-ly", loaiXe, tim],
    queryFn: () => getKtLichSuXuLy({ loai: loaiXe === "tat_ca" ? undefined : loaiXe, search: tim || undefined }),
    staleTime: 0,
  });
  const all = data?.data?.data || [];
  const dem = data?.data?.dem || {};
  const rows = nhom === "tat_ca" ? all : all.filter((r) => r.nhom === nhom);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={nhom} onChange={setNhom} options={NHOM_XL.map((n) => ({ value: n.key, label: `${n.label} (${dem[n.key] || 0})` }))} />
        <span className="flex-1" />
        <Segmented value={loaiXe} onChange={setLoaiXe} options={[{ value: "tat_ca", label: "Ô tô + Mô tô" }, { value: "oto", label: "Ô tô" }, { value: "moto", label: "Mô tô" }]} />
        <Input.Search allowClear placeholder="Tên, mã hồ sơ, CCCD..." style={{ width: 240 }} onSearch={(v) => setTim(v.trim())} />
      </div>
      <Table size="small" rowKey="key" bordered dataSource={rows} loading={isFetching} scroll={{ x: 1500, y: "55vh" }}
        components={{ header: { cell: headCell } }} pagination={{ pageSize: 50, size: "small", showSizeChanger: false }}
        columns={cot({ coHocVien: true, onHocVien: setHvId })} />
      <LichSuHocVienModal hoSoId={hvId} open={!!hvId} onClose={() => setHvId(null)} />
    </div>
  );
}

function inLichSu(tq, rows) {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const body = rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(tg(r.thoi_gian))}</td><td>${esc(r.loai_xu_ly)}</td><td>${esc(r.noi_dung)}${r.doi_tac ? ` — ${esc(r.doi_tac)}` : ""}</td>
    <td>${r.truoc || r.sau ? `${esc(r.truoc || "—")} → ${esc(r.sau || "—")}` : ""}</td><td class="r">${tienCo(r.tien_truoc) ? esc(fmtTien(r.tien_truoc)) : ""}</td>
    <td class="r">${tienCo(r.tien_sau) ? esc(fmtTien(r.tien_sau)) : ""}</td><td class="r">${esc(tienCo(r.chenh) ? chenhTxt(r.chenh) : "")}</td><td>${esc(r.nguoi || "")}</td><td>${esc(r.ghi_chu || "")}</td></tr>`).join("");
  inHtml(`<!doctype html><html><head><meta charset="utf-8"><title>Lịch sử xử lý</title><style>
    @page{size:A4 landscape;margin:12mm} body{font-family:"Times New Roman",serif;font-size:12.5px}
    h2{text-align:center;margin:0 0 4px} .sub{text-align:center;margin-bottom:10px}
    table{width:100%;border-collapse:collapse} th,td{border:1px solid #333;padding:3px 5px;vertical-align:top} th{background:#eee}
    .c{text-align:center}.r{text-align:right;white-space:nowrap} .tq{margin-top:10px}
  </style></head><body>
    <h2>LỊCH SỬ XỬ LÝ HỌC VIÊN</h2>
    <div class="sub"><b>${esc(tq?.ho_ten)}</b> — ${esc(tq?.ma_ho_so)} — ${esc(tq?.loai_hinh || tq?.hang || "")}</div>
    <table><thead><tr><th>#</th><th>Thời gian</th><th>Loại xử lý</th><th>Nội dung</th><th>Hạng/Khóa trước → sau</th><th>Tiền trước</th><th>Tiền sau</th><th>Chênh lệch</th><th>Người thực hiện</th><th>Ghi chú</th></tr></thead>
    <tbody>${body || `<tr><td colspan="10" class="c">Chưa có lịch sử</td></tr>`}</tbody></table>
    ${tq ? `<div class="tq"><b>Tổng quan tài chính:</b> Phải thu ${esc(fmtTien(tq.phai_thu ?? 0))} · Đã thu ${esc(fmtTien(tq.da_thu || 0))} · Còn phải thu ${esc(fmtTien(Math.max(0, tq.con_lai || 0)))} · Miễn/giảm ${esc(fmtTien(tq.chiet_khau || 0))} · Chuyển đi ${esc(fmtTien(tq.chuyen_di || 0))} · Nhận đến ${esc(fmtTien(tq.nhan_den || 0))}</div>` : ""}
    <div style="text-align:right;margin-top:6px">In lúc ${dayjs().format("HH:mm DD/MM/YYYY")}</div>
  </body></html>`);
}

function O({ nhan, gia, mau = "#0f172a" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <div className="text-[12.5px] text-slate-500">{nhan}</div>
      <div className="text-[17px] font-extrabold" style={{ color: mau }}>{gia}</div>
    </div>
  );
}

/** Lịch sử xử lý của 1 học viên: tabs theo loại · bảng · tổng quan tài chính · in */
export default function LichSuHocVienModal({ hoSoId, open, onClose }) {
  const [nhom, setNhom] = useState("tat_ca");
  const { data, isFetching } = useQuery({
    queryKey: ["kt-lich-su-xu-ly-hv", hoSoId],
    queryFn: () => getKtLichSuXuLy({ ho_so_id: hoSoId }),
    enabled: open && !!hoSoId,
    staleTime: 0,
  });
  const all = data?.data?.data || [];
  const dem = data?.data?.dem || {};
  const tq = data?.data?.tong_quan;
  const rows = nhom === "tat_ca" ? all : all.filter((r) => r.nhom === nhom);
  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1320px, 96vw)" style={{ top: 24 }} destroyOnHidden
      afterOpenChange={(o) => !o && setNhom("tat_ca")}
      styles={{ container: { padding: 0, overflow: "hidden", borderRadius: 16 }, content: { padding: 0 }, body: { padding: 0 } }}>
      <div className="flex items-center gap-2.5 px-5 py-2.5 text-white" style={{ background: `linear-gradient(100deg, ${NAVY}, ${BLUE})` }}>
        <FaClockRotateLeft className="text-[20px]" />
        <span className="flex-1 text-[19px] font-bold">Lịch sử xử lý học viên</span>
        <button type="button" onClick={onClose} aria-label="Đóng" className="text-[20px] text-white"><FaXmark /></button>
      </div>
      <div className="flex flex-col gap-3 bg-[#F5F9FF] p-4">
        {!tq ? <div className="py-20 text-center"><Spin /></div> : (
          <>
            <div className="flex items-center gap-3 rounded-xl border bg-white px-3 py-2" style={{ borderColor: "#cfe0fb" }}>
              {tq.anh_chan_dung
                ? <img src={tq.anh_chan_dung} alt={tq.ho_ten} className="h-14 w-11 rounded-md object-cover object-top" />
                : <span className="flex h-14 w-11 items-center justify-center rounded-md bg-blue-50 text-blue-200"><FaUser /></span>}
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-bold" style={{ color: NAVY }}>{tq.ho_ten}</div>
                <div className="text-[13px] text-slate-600">{tq.ma_ho_so} · {tq.loai_hinh || tq.hang}{tq.trang_thai === "bo_hoc" && <Tag color="red" className="!ml-2">Bỏ học</Tag>}</div>
              </div>
              <button type="button" onClick={() => inLichSu(tq, rows)}
                className="flex h-9 items-center gap-2 rounded-lg border-2 bg-white px-4 font-semibold" style={{ borderColor: BLUE, color: BLUE }}>
                <FaPrint /> In lịch sử
              </button>
            </div>
            <Segmented value={nhom} onChange={setNhom} options={NHOM_XL.map((n) => ({ value: n.key, label: `${n.label} (${dem[n.key] || 0})` }))} />
            <Table size="small" rowKey="key" bordered dataSource={rows} loading={isFetching} pagination={false} scroll={{ x: 1300, y: "42vh" }}
              components={{ header: { cell: headCell } }} locale={{ emptyText: "Chưa có lịch sử" }} columns={cot({ coHocVien: false })} />
            <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
              <div className="mb-2 flex items-center gap-2 text-[15px] font-bold" style={{ color: NAVY }}><FaCoins className="text-green-600" /> Tổng quan tài chính</div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
                <O nhan="Tổng phải thu" gia={tienCo(tq.phai_thu) ? fmtTien(tq.phai_thu) : "Chưa có giá"} />
                <O nhan="Đã thu" gia={fmtTien(tq.da_thu || 0)} mau="#15803d" />
                <O nhan="Còn phải thu" gia={fmtTien(Math.max(0, tq.con_lai || 0))} mau="#dc2626" />
                <O nhan="Miễn/giảm" gia={fmtTien(tq.chiet_khau || 0)} mau="#a16207" />
                <O nhan="Chênh lệch chuyển hạng" gia={chenhTxt(tq.chenh_chuyen_hang || 0)} mau="#7c3aed" />
                <O nhan="Chuyển đi / nhận đến" gia={`${fmtTien(tq.chuyen_di || 0)} / ${fmtTien(tq.nhan_den || 0)}`} />
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
