// Biên bản xác nhận chi phí phải nộp lên kế toán (dùng chung: tiếp sinh nộp KT + kế toán xem đợt gửi)
import dayjs from "dayjs";
import { KHAM_SK_TU_KHAM, fmtDate, fmtTien } from "./tiepSinhShared";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Ghi chú từng học viên: tự khám sức khoẻ / đã có bằng ô tô
function ghiChuHv(r) {
  const gc = [];
  if (r.bo_hoc) gc.push(`Bỏ học${r.ly_do_bo_hoc ? `-${r.ly_do_bo_hoc}` : ""}${r.da_gui_truoc ? " (học phí đã nộp đợt trước)" : ""}`);
  if (r.kham_suc_khoe === KHAM_SK_TU_KHAM || /tự khám/i.test(r.kham_suc_khoe || "")) gc.push("Tự khám");
  if (r.gplx_hang) gc.push(`Có bằng ô tô (hạng ${r.gplx_hang})`);
  return gc.join("; ");
}

/** Biên bản xác nhận chi phí phải nộp lên kế toán (HTML để in / xem trước) */
// Mã hồ sơ biên bản = KT- + thời điểm tiếp sinh bấm gửi (yyMMddHHmmss); chưa gửi thì theo giờ hiện tại
export function bienBanHtml({ rows, tu, den, nguoi, ghiChu, thoiGian }) {
  const tong = rows.reduce((s, r) => s + (r.so_tien || 0), 0);
  const t = dayjs(thoiGian || undefined);
  const body = rows
    .map(
      (r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.ma_ho_so)}</td><td>${esc(r.ho_ten)}</td><td class="c">${esc(r.hang)}</td>
      <td class="c">${esc(r.duyet_at || r.ngay_dong_tien ? dayjs(r.duyet_at || r.ngay_dong_tien).format("HH:mm DD/MM/YYYY") : "")}</td>
      <td class="c">${esc(fmtDate(r.ngay_dong_tien))}</td><td class="r">${esc(fmtTien(r.so_tien) || "—")}</td><td>${esc(ghiChuHv(r))}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Biên bản xác nhận chi phí phải nộp</title>
<style>
  @page { size: A4; margin: 15mm 14mm; }
  body { font-family: "Times New Roman", serif; font-size: 13pt; color: #000; }
  .b { font-weight: bold; }
  h1 { text-align: center; font-size: 16pt; margin: 0 0 4px; }
  .ma { text-align: center; margin: 0 0 14px; word-break: break-word; }
  .sub { text-align: center; font-style: italic; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #000; padding: 4px 6px; font-size: 12pt; }
  th { background: #eee; } .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  tfoot td { font-weight: bold; }
</style></head><body>
<div class="sub">Từ ngày ${esc(fmtDate(tu))} đến ngày ${esc(fmtDate(den))}</div>
<div class="ma">Mã hồ sơ: ${esc(`KT-${t.format("YYMMDDHHmmss")}`)}</div>
<div>Người lập: <b>${esc(nguoi)}</b> — Thời gian gửi: ${esc(thoiGian ? t.format("HH:mm DD/MM/YYYY") : "(chưa gửi)")}</div>
<div>Tổng số học viên: <b>${rows.length}</b> — Tổng số tiền phải nộp: <b>${esc(fmtTien(tong))}</b></div>
${ghiChu ? `<div>Ghi chú: ${esc(ghiChu)}</div>` : ""}
<table>
  <thead><tr><th>STT</th><th>Mã hồ sơ</th><th>Họ và tên</th><th>Hạng</th><th>Thời gian duyệt</th><th>Ngày đóng tiền</th><th>Số tiền thu</th><th>Ghi chú</th></tr></thead>
  <tbody>${body}</tbody>
  <tfoot><tr><td colspan="6" class="r">Tổng cộng</td><td class="r">${esc(fmtTien(tong))}</td><td></td></tr></tfoot>
</table>
<div style="text-align:right;margin-top:14px;font-style:italic">Ngày ${t.format("DD")} tháng ${t.format("MM")} năm ${t.format("YYYY")}</div>
</body></html>`;
}

