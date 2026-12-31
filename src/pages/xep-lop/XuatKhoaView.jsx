import { useState } from "react";
import { Checkbox, Modal, Tooltip, message } from "antd";
import {
  FaGraduationCap, FaUsers, FaLayerGroup, FaCarSide, FaUserTie, FaChalkboardUser, FaClock, FaCircleCheck, FaTriangleExclamation, FaCircleXmark,
  FaFileExcel, FaFileWord, FaFolderOpen, FaEye, FaPrint, FaArrowLeft, FaShieldHalved, FaXmark, FaDownload, FaListCheck, FaFileExport,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { lhvXuatExcel, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate } from "../tiep-sinh/tiepSinhShared";
import { inHtml } from "../../util/inAn";
import { baoCaoLopHtml, dsBaoCao } from "./baoCaoLop";
import InBaoCaoSoModal from "./InBaoCaoSoModal";
import { C, SHADOW, HEAD, tenLop } from "./xepLopShared";
import { lopLtHtml, xuatLopLtExcel } from "./khoaOto";

const CARD = "overflow-hidden rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };
const CAM = "linear-gradient(180deg,#ff8a2a,#ec6a00)";

function Head({ icon, children, extra }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
      <span className="text-[17px]">{icon}</span> <span className="min-w-0 flex-1 truncate">{children}</span>{extra}
    </div>
  );
}

function taiBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Bước 5 — Xuất khoá học (ô tô): tổng hợp hồ sơ, xuất danh sách kèm ảnh + thư mục ảnh học viên (như mô tô),
 * kiểm tra dữ liệu và xác thực khoá.
 */
export default function XuatKhoaView({ ct, busy, onXacThuc, onQuayLai, buocXong }) {
  const { lop, nhom, hoc_vien: hv, tong_quan: tq, ly_thuyet: lt } = ct;
  const daXacThuc = !!lop.xac_thuc_at;
  const baoCao = dsBaoCao(ct);
  const [inSo, setInSo] = useState(false);
  const [xem, setXem] = useState(null);
  const [xuat, setXuat] = useState(null); // { kem_anh, thu_muc }
  const [dangXuat, setDangXuat] = useState(false);
  const loi = ct.canh_bao.filter((c) => c.muc !== "ok");
  const soNgay = lop.ngay_khai_giang && lop.ngay_ket_thuc ? dayjs(lop.ngay_ket_thuc).diff(dayjs(lop.ngay_khai_giang), "day") : null;

  const xuatDs = async () => {
    setDangXuat(true);
    try {
      const { blob, filename } = await lhvXuatExcel(lop.id, { kem_anh: xuat.kem_anh, thu_muc: xuat.thu_muc });
      taiBlob(blob, filename);
      message.success(xuat.thu_muc ? "Đã xuất file .zip (Excel + thư mục ảnh học viên)" : "Đã xuất Excel");
      setXuat(null);
    } catch (e) {
      message.error(errMsg(e, "Xuất dữ liệu thất bại"));
    } finally {
      setDangXuat(false);
    }
  };

  const hoSo = [
    { so: "01", ten: "Báo cáo đăng ký khoá học", mo_ta: "Gửi Sở — kèm danh sách học viên khoá", icon: <FaFileWord />, mau: "#1d5fd1", ok: !!(lop.ngay_khai_giang && lop.ngay_ket_thuc && hv.length), xem: () => setInSo(true), tai: () => setInSo(true) },
    { so: "02", ten: "Danh sách học viên (Excel)", mo_ta: `Toàn khoá ${hv.length} HV, gắn ảnh học viên`, icon: <FaFileExcel />, mau: "#15803d", ok: hv.length > 0, tai: () => setXuat({ kem_anh: true, thu_muc: false }) },
    { so: "03", ten: "Thư mục ảnh học viên (.zip)", mo_ta: "Excel + thư mục ảnh chân dung từng HV", icon: <FaFolderOpen />, mau: "#E8A90C", ok: hv.length > 0, tai: () => setXuat({ kem_anh: true, thu_muc: true }) },
    { so: "04", ten: "DS lớp lý thuyết", mo_ta: `${lt.so_lop} lớp, tối đa ${lt.toi_da} HV/lớp`, icon: <FaFileExcel />, mau: "#15803d", ok: nhom.length > 0, xem: () => inHtml(lopLtHtml(ct)), tai: () => xuatLopLtExcel(ct) },
    { so: "05", ten: "DS nhóm thực hành", mo_ta: "Nhóm GV – xe, GV chủ nhiệm TH", icon: <FaFileExcel />, mau: "#15803d", ok: nhom.length > 0, xem: () => inHtml(lopLtHtml(ct, { thucHanh: true })), tai: () => xuatLopLtExcel(ct, { thucHanh: true }) },
    ...baoCao.map((b, i) => ({
      so: String(i + 6).padStart(2, "0"), ten: b.ten, mo_ta: "Báo cáo theo mẫu trung tâm (in / lưu PDF)", icon: <FaFileWord />, mau: "#1d5fd1", ok: b.san_sang,
      xem: () => setXem({ title: b.ten, keys: [b.key] }), tai: daXacThuc ? () => inHtml(baoCaoLopHtml(ct, [b.key])) : null,
    })),
  ];
  const sanSang = hoSo.filter((h) => h.ok).length;
  const tile = [
    [<FaUsers key="i" />, hv.length, "Học viên", C.primary],
    [<FaLayerGroup key="i" />, lt.so_lop, "Lớp LT", C.purple],
    [<FaUsers key="i" />, nhom.length, "Nhóm TH", C.success],
    [<FaCarSide key="i" />, tq.xe + (tq.xe_b1 || 0), "Xe tập lái", C.primary],
    [<FaChalkboardUser key="i" />, tq.giao_vien, "GV TH", C.purple],
    [<FaUserTie key="i" />, lop.gv_ly_thuyet ? 1 : 0, "GV LT", C.purple],
    [<FaClock key="i" />, soNgay !== null ? `${soNgay} ngày` : "—", "Đào tạo", "#E8730C"],
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 xl:grid-cols-[270px_minmax(0,1fr)_300px]">
        {/* Trái */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaGraduationCap />}>Thông tin khóa học</Head>
            <div className="flex flex-col gap-1.5 p-3 text-[14px]" style={{ color: C.text }}>
              <div className="truncate text-[21px] font-extrabold" style={{ color: C.title }}>{tenLop(lop)}</div>
              <div>Khoá: <b style={{ color: C.primary }}>{lop.khoa}</b></div>
              <div>Hạng xe: <b style={{ color: C.primary }}>{lop.hang}</b></div>
              <div>Từ: <b style={{ color: C.title }}>{fmtDate(lop.ngay_khai_giang) || "—"}</b></div>
              <div>Đến: <b style={{ color: C.title }}>{fmtDate(lop.ngay_ket_thuc) || "—"}</b></div>
              <div className="flex items-center gap-2">Trạng thái:
                <span className="rounded-full px-2.5 py-0.5 text-[12.5px] font-bold" style={daXacThuc || !loi.length ? { background: "#DCF5E5", color: C.success } : { background: "#FFF1DC", color: "#E8730C" }}>
                  {daXacThuc ? "Đã xác thực" : !loi.length ? "Sẵn sàng xuất" : "Chưa đủ dữ liệu"}
                </span>
              </div>
            </div>
          </div>
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaListCheck />}>Tiến độ thiết lập</Head>
            <div className="flex flex-col gap-1.5 p-3 text-[14px]">
              {["Bước 1: Danh sách học viên", "Bước 2: Lý thuyết", "Bước 3: Thực hành", "Bước 4: Tổng quan khóa học", "Bước 5: Xuất khoá học"].map((t, i) => (
                <span key={t} className="flex items-center gap-2 rounded-lg px-2 py-1" style={{ background: i === 4 ? "#E1ECFC" : "transparent", color: C.title, fontWeight: i === 4 ? 700 : 500 }}>
                  {buocXong[i] ? <FaCircleCheck style={{ color: C.success }} /> : <FaTriangleExclamation style={{ color: "#E8A10C" }} />} {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Giữa */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaFileExport />}>Xuất khoá học — tổng hợp hồ sơ và dữ liệu</Head>
            <div className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4 lg:grid-cols-7">
              {tile.map(([ic, v, t, c]) => (
                <div key={t} className="flex flex-col items-center rounded-xl border px-1 py-2 text-center" style={{ borderColor: "#e3edfb" }}>
                  <span className="text-[20px]" style={{ color: c }}>{ic}</span>
                  <b className="text-[19px] leading-tight" style={{ color: C.title }}>{v}</b>
                  <span className="text-[12px]" style={{ color: C.text }}>{t}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaFolderOpen />} extra={<span className="rounded-full bg-white px-3 py-0.5 text-[13px]" style={{ color: C.success }}><FaCircleCheck className="mr-1 inline" />Sẵn sàng ({sanSang}/{hoSo.length})</span>}>
              Danh sách {hoSo.length} hồ sơ xuất kèm khoá học
            </Head>
            <div className="grid gap-2.5 p-3 sm:grid-cols-2 xl:grid-cols-4">
              {hoSo.map((h) => (
                <div key={h.so} className="relative flex flex-col items-center rounded-xl border p-2.5 text-center" style={{ borderColor: "#dbe7f8" }}>
                  <span className="absolute left-2 top-2 rounded-md px-1.5 text-[12px] font-bold text-white" style={{ background: C.primary }}>{h.so}</span>
                  <span className="absolute right-2 top-2">{h.ok ? <FaCircleCheck style={{ color: C.success }} /> : <FaTriangleExclamation style={{ color: "#E8A10C" }} />}</span>
                  <span className="mt-1 text-[28px]" style={{ color: h.mau }}>{h.icon}</span>
                  <b className="text-[13.5px] leading-tight" style={{ color: C.title }}>{h.ten}</b>
                  <span className="mt-0.5 text-[12px]" style={{ color: C.text }}>{h.mo_ta}</span>
                  <span className="mt-1.5 flex gap-1.5">
                    {h.xem && <button type="button" onClick={h.xem} className="flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-semibold" style={{ borderColor: C.border, color: C.sidebar }}><FaEye /> Xem</button>}
                    <Tooltip title={h.tai ? "" : "Xác thực dữ liệu trước khi in báo cáo"}>
                      <button type="button" onClick={h.tai || undefined} disabled={!h.tai || !h.ok}
                        className="flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-semibold disabled:opacity-40" style={{ borderColor: C.border, color: C.sidebar }}><FaDownload /> Tải</button>
                    </Tooltip>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Phải */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaShieldHalved />}>Kết quả kiểm tra dữ liệu</Head>
            <div className="flex flex-col gap-1.5 p-3 text-[13px]">
              {ct.canh_bao.map((c, i) => (
                <span key={i} className="flex items-start gap-2" style={{ color: C.title }}>
                  <span className="mt-0.5">{c.muc === "ok" ? <FaCircleCheck style={{ color: C.success }} /> : c.muc === "error" ? <FaCircleXmark style={{ color: C.danger }} /> : <FaTriangleExclamation style={{ color: "#E8A10C" }} />}</span>
                  <span className="flex-1">{c.text}</span>
                  <span className="shrink-0 rounded px-1.5 text-[11.5px] font-bold" style={c.muc === "ok" ? { background: "#DCF5E5", color: C.success } : { background: "#FDE4E4", color: C.danger }}>{c.muc === "ok" ? "Đạt" : "Chưa"}</span>
                </span>
              ))}
              <div className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 font-bold" style={!loi.length ? { background: "#e6f7ec", color: C.success } : { background: "#fff6ec", color: "#c2560a" }}>
                {!loi.length ? <FaCircleCheck className="text-[20px]" /> : <FaTriangleExclamation className="text-[20px]" />}
                Kết luận: {!loi.length ? "Đủ điều kiện xuất khoá học" : `Còn ${loi.length} mục cần xử lý`}
              </div>
            </div>
          </div>
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaShieldHalved />}>Xác thực khoá học</Head>
            <div className="flex flex-col gap-2 p-3">
              {daXacThuc && <div className="text-[13px]" style={{ color: C.text }}>Đã xác thực lúc {dayjs(lop.xac_thuc_at).format("HH:mm DD/MM/YYYY")}{lop.nguoi_xac_thuc ? ` — ${lop.nguoi_xac_thuc}` : ""}</div>}
              <button type="button" onClick={onXacThuc} disabled={busy}
                className="flex h-12 items-center justify-center gap-2 rounded-xl font-bold disabled:opacity-50"
                style={daXacThuc ? { background: "#fff", color: C.danger, border: `2px solid ${C.danger}55` } : { background: "linear-gradient(180deg,#2fc46c,#148a3f)", color: "#fff" }}>
                {daXacThuc ? <><FaXmark /> Bỏ xác thực (để sửa)</> : <><FaShieldHalved /> Xác thực dữ liệu khoá</>}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-2xl border bg-white/95 px-4 py-2.5 backdrop-blur" style={cardStyle}>
        <button type="button" onClick={onQuayLai} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-5 font-bold" style={{ borderColor: "#9cc3f5", color: C.sidebar }}><FaArrowLeft /> Quay lại</button>
        <span className="flex-1" />
        <button type="button" onClick={() => setXem({ title: "Tất cả báo cáo", keys: null })} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 font-bold" style={{ borderColor: "#9cc3f5", color: C.sidebar }}><FaEye /> Xem trước từng hồ sơ</button>
        <Tooltip title={daXacThuc ? "" : "Xác thực dữ liệu trước khi in"}>
          <button type="button" disabled={!daXacThuc} onClick={() => inHtml(baoCaoLopHtml(ct))} className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 font-bold disabled:opacity-45" style={{ borderColor: "#9cc3f5", color: C.sidebar }}><FaPrint /> In toàn bộ báo cáo</button>
        </Tooltip>
        <button type="button" onClick={() => setXuat({ kem_anh: true, thu_muc: true })} className="flex h-11 items-center gap-2 rounded-xl px-5 text-[15px] font-bold text-white" style={{ background: CAM, boxShadow: "0 6px 16px #ec6a0055" }}>
          <FaFileExcel /> Xuất dữ liệu (Excel + ảnh)
        </button>
      </div>

      <Modal open={!!xuat} onCancel={() => setXuat(null)} onOk={xuatDs} confirmLoading={dangXuat} okText="Xuất file" cancelText="Huỷ" destroyOnHidden width={520} title={`Xuất danh sách khoá ${tenLop(lop)}`}>
        {xuat && (
          <div className="flex flex-col gap-2 py-2">
            <div className="text-[13px]" style={{ color: C.text }}>Danh sách {hv.length} học viên kèm giáo viên, xe tập lái (giống bên mô tô).</div>
            <Checkbox checked={xuat.kem_anh} onChange={(e) => setXuat((x) => ({ ...x, kem_anh: e.target.checked }))}>Gắn ảnh học viên vào file Excel</Checkbox>
            <Checkbox checked={xuat.thu_muc} onChange={(e) => setXuat((x) => ({ ...x, thu_muc: e.target.checked }))}>
              <span className="inline-flex items-center gap-1.5"><FaFolderOpen style={{ color: "#E8A90C" }} /> Tải kèm thư mục ảnh học viên (file .zip)</span>
            </Checkbox>
          </div>
        )}
      </Modal>
      {inSo && <InBaoCaoSoModal open ct={ct} choIn={daXacThuc} onClose={() => setInSo(false)} />}
      <Modal open={!!xem} onCancel={() => setXem(null)} width="min(1000px, 96vw)" destroyOnHidden footer={null} title={xem ? `Xem trước — ${xem.title}` : ""}>
        {xem && <iframe title="Xem trước báo cáo" className="h-[72vh] w-full rounded border" srcDoc={baoCaoLopHtml(ct, xem.keys)} />}
      </Modal>
    </div>
  );
}
