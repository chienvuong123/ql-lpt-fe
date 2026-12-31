import { useMemo } from "react";
import * as XLSX from "xlsx";
import { boDau, fmtDate } from "../tiep-sinh/tiepSinhShared";
import { useDsGiaoVien } from "../tiep-sinh/useDsGiaoVien";
import { tenLop } from "./xepLopShared";

/** "LT01", "LT02"... */
export const tenLt = (so) => `LT${String(so).padStart(2, "0")}`;

/** Màu thẻ lớp lý thuyết theo thứ tự (xanh dương, tím, xanh lá, cam, ...) */
export const MAU_LT = [
  { head: "linear-gradient(90deg,#0b4fb3,#1c7cf0)", nhat: "#eef5ff", nhan: "#1c64d6", badge: "#dbe9ff" },
  { head: "linear-gradient(90deg,#5b2bc0,#8a55f0)", nhat: "#f5f0ff", nhan: "#7c3aed", badge: "#ede4ff" },
  { head: "linear-gradient(90deg,#0f8a3c,#22b45a)", nhat: "#effbf3", nhan: "#15803d", badge: "#d9f6e3" },
  { head: "linear-gradient(90deg,#c2560a,#f08a24)", nhat: "#fff6ec", nhan: "#c2560a", badge: "#ffe8cf" },
  { head: "linear-gradient(90deg,#0e7490,#14a3c2)", nhat: "#ecfbff", nhan: "#0e7490", badge: "#d3f3fb" },
];
export const mauLt = (so) => MAU_LT[(so - 1) % MAU_LT.length];

/** Tra giáo viên (DS giáo viên) theo tên — dùng để hiện ảnh / ngày sinh. Trùng tên -> không chắc -> null */
export function useGvTheoTen() {
  const { ds } = useDsGiaoVien();
  return useMemo(() => {
    const m = new Map();
    for (const g of ds) {
      const k = boDau(g.ho_ten);
      m.set(k, m.has(k) ? null : g);
    }
    return (ten) => (ten ? m.get(boDau(ten)) || null : null);
  }, [ds]);
}

/** Nhóm theo lớp lý thuyết: [{ so, hv, gvcn, nhom: [{ ...n, hoc_vien: [...] }] }] */
export function chiaTheoLt(ct) {
  const hvTheoNhom = new Map();
  for (const h of ct.hoc_vien) if (h.nhom_id) hvTheoNhom.set(h.nhom_id, [...(hvTheoNhom.get(h.nhom_id) || []), h]);
  return ct.ly_thuyet.lop.map((l) => ({
    ...l,
    nhom: ct.nhom.filter((n) => n.lt === l.so).map((n) => ({ ...n, hoc_vien: hvTheoNhom.get(n.id) || [] })),
  }));
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** HTML in danh sách lớp lý thuyết / nhóm thực hành (mỗi lớp 1 trang) */
export function lopLtHtml(ct, { thucHanh = false } = {}) {
  const ds = chiaTheoLt(ct);
  const trang = ds.map((l) => {
    let stt = 0;
    const rows = l.nhom.flatMap((n) => n.hoc_vien.map((h) => `<tr><td class="c">${++stt}</td><td class="c">N${n.stt}</td><td>${esc(h.ho_ten)}</td><td class="c">${esc(fmtDate(h.ngay_sinh))}</td><td>${esc(h.cccd)}</td><td>${esc(n.giao_vien || "")}</td><td class="c">${esc([n.xe, n.xe_b1].filter(Boolean).join(" · "))}</td></tr>`)).join("");
    return `<section><h2>${thucHanh ? "DANH SÁCH NHÓM THỰC HÀNH" : "DANH SÁCH LỚP LÝ THUYẾT"} — LỚP ${tenLt(l.so)}</h2>
      <div class="sub">Khoá ${esc(tenLop(ct.lop))} · ${l.hv} học viên${thucHanh ? ` · GV chủ nhiệm TH: <b>${esc(l.gvcn || "—")}</b>` : ct.lop.gv_ly_thuyet ? ` · GV lý thuyết: <b>${esc(ct.lop.gv_ly_thuyet)}</b>` : ""}${!thucHanh && ct.lop.phong_hoc ? ` · Phòng: ${esc(ct.lop.phong_hoc)}` : ""}</div>
      <table><thead><tr><th>STT</th><th>Nhóm</th><th>Họ và tên</th><th>Ngày sinh</th><th>CCCD</th><th>GV phụ trách</th><th>Xe</th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="c">Chưa có học viên</td></tr>`}</tbody></table></section>`;
  });
  return `<!doctype html><html><head><meta charset="utf-8"><title>Danh sách lớp</title><style>
    @page{size:A4;margin:12mm} body{font-family:"Times New Roman",serif;font-size:13px} section{page-break-after:always} section:last-child{page-break-after:auto}
    h2{text-align:center;margin:0 0 4px;font-size:17px} .sub{text-align:center;margin-bottom:8px}
    table{width:100%;border-collapse:collapse} th,td{border:1px solid #333;padding:3px 5px} th{background:#eee} .c{text-align:center}
  </style></head><body>${trang.join("")}</body></html>`;
}

/** Xuất Excel: mỗi lớp lý thuyết 1 sheet */
export function xuatLopLtExcel(ct, { thucHanh = false } = {}) {
  const wb = XLSX.utils.book_new();
  for (const l of chiaTheoLt(ct)) {
    let stt = 0;
    const data = l.nhom.flatMap((n) => n.hoc_vien.map((h) => ({
      STT: ++stt, Nhóm: `N${n.stt}`, "Mã hồ sơ": h.ma_ho_so, "Họ và tên": h.ho_ten, "Ngày sinh": fmtDate(h.ngay_sinh), CCCD: h.cccd || "", SĐT: h.dien_thoai || "",
      "GV phụ trách": n.giao_vien || "", Xe: [n.xe, n.xe_b1].filter(Boolean).join(" · "),
      ...(thucHanh ? { "GV chủ nhiệm TH": l.gvcn || "" } : { "GV lý thuyết": ct.lop.gv_ly_thuyet || "", "Phòng học": ct.lop.phong_hoc || "" }),
    })));
    const ws = XLSX.utils.json_to_sheet(data.length ? data : [{ STT: "", "Họ và tên": "Chưa có học viên" }]);
    ws["!cols"] = [{ wch: 5 }, { wch: 7 }, { wch: 16 }, { wch: 24 }, { wch: 11 }, { wch: 14 }, { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, tenLt(l.so));
  }
  XLSX.writeFile(wb, `${thucHanh ? "Nhom_thuc_hanh" : "Lop_ly_thuyet"}_${String(tenLop(ct.lop)).replace(/[^\w-]+/g, "_")}.xlsx`);
}
