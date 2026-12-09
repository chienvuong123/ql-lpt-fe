import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm, Spin, Tooltip, message } from "antd";
import {
  FaTags, FaPlus, FaPenToSquare, FaTrashCan, FaCircleInfo, FaArrowRight, FaMotorcycle, FaCarSide,
  FaClockRotateLeft, FaTableList, FaCheck,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { getBangGia, getLichSuBangGia, themBangGia, suaBangGia, xoaBangGia, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate, fmtDateTime, fmtTien } from "../tiep-sinh/tiepSinhShared";

const C = { primary: "#0878F9", title: "#102D62", text: "#263B5E", sub: "#64748B", border: "#DCE7F5", success: "#16A34A", soft: "#EAF3FF", head: "#16357a", warn: "#B45309" };

// Học phí + Phí SK + Phí SH + Phí GPLX + Phí khác = Phải thu (bật / tắt từng khoản theo bảng giá)
const KHOAN = [
  { key: "hoc_phi", label: "Học phí", ngan: "Học phí" },
  { key: "phi_sk", label: "Phí sức khoẻ", ngan: "Phí SK", note: "Chỉ thu khi học viên khám theo lịch trung tâm" },
  { key: "phi_sh", label: "Phí sát hạch", ngan: "Phí SH" },
  { key: "phi_gplx", label: "Phí GPLX", ngan: "Phí GPLX" },
  { key: "phi_khac", label: "Phí khác", ngan: "Phí khác" },
];
// Bảng giá mô tô và ô tô cấu hình riêng (mỗi loại có thời gian áp dụng riêng)
const LOAI = {
  moto: {
    label: "Mô tô", icon: <FaMotorcycle />, color: "#E8730C",
    hang: [{ key: "gia_a1", label: "Hạng A1" }, { key: "gia_a_con_tay", label: "Hạng A - Côn tay" }, { key: "gia_a_tay_ga", label: "Hạng A - Tay ga (A.02)" }],
  },
  oto: {
    label: "Ô tô", icon: <FaCarSide />, color: C.primary,
    hang: [{ key: "gia_b1", label: "Hạng B1 - Số tự động" }, { key: "gia_b2", label: "Hạng B2 - Số sàn" }, { key: "gia_c1", label: "Hạng C1 - Ô tô tải" }],
  },
};
const HANH_DONG = {
  them: { text: "Thêm", bg: "#DCF5E5", color: C.success },
  sua: { text: "Sửa", bg: "#E0EDFF", color: C.primary },
  xoa: { text: "Xoá", bg: "#FDE4E4", color: "#DC2626" },
  ket_thuc: { text: "Thời gian", bg: "#FFF1DC", color: C.warn },
};

const MONEY = {
  className: "!w-full",
  min: 0,
  step: 10000,
  controls: false,
  formatter: (v) => (v === undefined || v === null || v === "" ? "" : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".")),
  parser: (v) => String(v || "").replace(/[^\d]/g, ""),
};
const ISO = "YYYY-MM-DD";
const thoiHan = (b) => (b.den_ngay ? fmtDate(b.den_ngay) : "Chưa có thời hạn");
const so = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

function trangThai(b, homNay) {
  if (b.tu_ngay > homNay) return { text: "Sắp áp dụng", bg: "#E0EDFF", color: C.primary };
  if (b.den_ngay && b.den_ngay < homNay) return { text: "Đã hết hạn", bg: "#EEF2F6", color: C.sub };
  return { text: "Đang áp dụng", bg: "#DCF5E5", color: C.success };
}

/** Phải thu của 1 hạng = tổng các khoản đang bật (học phí bật mà trống -> chưa có giá) */
function phaiThuHang(ct, hangKey) {
  const h = ct?.hang?.[hangKey] || {};
  const bat = ct?.khoan || [];
  if (bat.includes("hoc_phi") && so(h.hoc_phi) === null) return null;
  return bat.reduce((s, k) => s + (so(h[k]) || 0), 0);
}

/** Bảng hạng × khoản của 1 bảng giá (chỉ xem) */
function BangKhoan({ ct, loai }) {
  const bat = ct?.khoan || [];
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr className="text-white" style={{ background: C.head }}>
            <th className="px-3 py-2 text-left font-semibold">Hạng</th>
            {KHOAN.map((k) => (
              <th key={k.key} className="px-3 py-2 text-right font-semibold" style={{ opacity: bat.includes(k.key) ? 1 : 0.5 }}>
                {k.ngan}{!bat.includes(k.key) && <span className="ml-1 text-[11px] font-normal">(tắt)</span>}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-bold">= Phải thu</th>
          </tr>
        </thead>
        <tbody>
          {LOAI[loai].hang.map((h, i) => {
            const tong = phaiThuHang(ct, h.key);
            return (
              <tr key={h.key} style={{ background: i % 2 ? "#F6F9FE" : "#fff" }}>
                <td className="whitespace-nowrap px-3 py-2 font-semibold" style={{ color: C.title }}>{h.label}</td>
                {KHOAN.map((k) => {
                  const on = bat.includes(k.key);
                  const v = so(ct?.hang?.[h.key]?.[k.key]);
                  return (
                    <td key={k.key} className="whitespace-nowrap px-3 py-2 text-right tabular-nums"
                      style={{ color: on ? C.text : "#B6C2D2", textDecoration: on && v !== null ? "none" : on ? "none" : "line-through" }}>
                      {v === null ? "—" : fmtTien(v)}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-3 py-2 text-right text-[15px] font-extrabold tabular-nums" style={{ color: tong === null ? C.warn : C.primary }}>
                  {tong === null ? "Chưa có giá" : fmtTien(tong)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Form thêm / sửa 1 bảng giá. cheDo: "them" | "sua" */
function BieuGiaForm({ open, loai, cheDo, bg, list, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const cuoi = list[list.length - 1] || null;
  const laCuoi = cheDo === "sua" && bg && cuoi && bg.id === cuoi.id;
  const truoc = cheDo === "sua" && bg ? list[list.findIndex((x) => x.id === bg.id) - 1] || null : null;
  const ketThucCu = Form.useWatch("ket_thuc_cu", form);
  const tuNgaySua = Form.useWatch("tu_ngay", form);
  const khoanBat = Form.useWatch("khoan", form) || [];
  const hangGia = Form.useWatch("hang", form) || {};
  const HANG = LOAI[loai].hang;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    const goc = cheDo === "them" ? cuoi : bg; // thêm mới: chép sẵn số tiền của bảng giá mới nhất để sửa nhanh
    const ct = goc?.chi_tiet;
    const hang = Object.fromEntries(HANG.map((h) => [h.key, Object.fromEntries(KHOAN.map((k) => [k.key, ct?.hang?.[h.key]?.[k.key] ?? null]))]));
    form.setFieldsValue({
      khoan: ct?.khoan || ["hoc_phi", "phi_sk"],
      hang,
      giam_tru_gplx: ct?.giam_tru_gplx ?? null,
      ...(cheDo === "them"
        // mặc định: bảng giá hiện tại kết thúc hôm nay (hoặc ngày kết thúc đã đặt) -> bảng giá mới từ ngày kế tiếp
        ? { ket_thuc_cu: cuoi ? dayjs(cuoi.den_ngay || dayjs().format(ISO)) : undefined, tu_ngay: cuoi ? undefined : dayjs() }
        : { tu_ngay: dayjs(bg.tu_ngay), den_ngay: bg.den_ngay ? dayjs(bg.den_ngay) : null, ghi_chu: bg.ghi_chu }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại khi mở form
  }, [open, cheDo, bg, loai]);

  const tuNgayMoi = cheDo === "them" && cuoi ? (ketThucCu ? ketThucCu.add(1, "day") : null) : null;
  const doiKhoan = (k) => {
    const moi = khoanBat.includes(k) ? khoanBat.filter((x) => x !== k) : [...khoanBat, k];
    if (!moi.length) return message.warning("Phải bật ít nhất 1 khoản thu");
    form.setFieldValue("khoan", KHOAN.map((x) => x.key).filter((x) => moi.includes(x)));
  };

  const luu = async () => {
    const v = await form.validateFields();
    const body = {
      loai,
      khoan: v.khoan,
      hang: v.hang,
      ghi_chu: v.ghi_chu || "",
      den_ngay: v.den_ngay ? v.den_ngay.format(ISO) : null,
    };
    if (loai === "moto") body.giam_tru_gplx = v.giam_tru_gplx ?? null;
    if (cheDo === "them") {
      if (cuoi) body.ket_thuc_cu = v.ket_thuc_cu.format(ISO);
      else body.tu_ngay = v.tu_ngay.format(ISO);
    } else if (laCuoi) {
      body.tu_ngay = v.tu_ngay.format(ISO);
    } else {
      delete body.den_ngay; // bảng giá cũ: chỉ sửa số tiền
    }
    setSaving(true);
    try {
      await (cheDo === "them" ? themBangGia(body) : suaBangGia(bg.id, body));
      message.success(cheDo === "them" ? "Đã thêm bảng giá mới" : "Đã cập nhật bảng giá");
      onSaved();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const ten = LOAI[loai].label.toLowerCase();
  const tieuDe = cheDo === "them" ? `Thêm bảng giá ${ten} mới` : `Sửa bảng giá ${ten} áp dụng từ ${fmtDate(bg?.tu_ngay)}`;
  return (
    <Modal open={open} onCancel={onClose} onOk={luu} confirmLoading={saving} okText="Lưu bảng giá" cancelText="Huỷ" width={1040} destroyOnHidden
      title={<span style={{ color: C.title }}>{tieuDe}</span>}>
      {cheDo === "sua" && (
        <div className="mb-3 rounded-lg px-3 py-2 text-[13px]" style={{ background: "#FFF1DC", color: C.warn }}>
          Đổi số tiền / khoản thu sẽ tính lại phải thu của các hồ sơ khai trong thời gian áp dụng của bảng giá này (trừ lớp đã khai giảng) — kể cả hồ sơ đã thu.
          Nếu giá thay đổi từ một ngày mới, hãy dùng "Thêm bảng giá mới".
        </div>
      )}
      <Form form={form} layout="vertical" requiredMark={false}>
        {/* Thời gian áp dụng */}
        <div className="mb-4 rounded-xl border p-3" style={{ borderColor: C.border, background: C.soft }}>
          <div className="mb-2 text-[14px] font-bold" style={{ color: C.title }}>Thời gian áp dụng</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cheDo === "them" && cuoi && (
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Form.Item className="!mb-0" name="ket_thuc_cu"
                  label={<span>Kết thúc bảng giá hiện tại <span style={{ color: C.sub }}>(từ {fmtDate(cuoi.tu_ngay)})</span></span>}
                  rules={[{ required: true, message: "Chọn ngày kết thúc bảng giá hiện tại" }]}>
                  <DatePicker className="!w-full" format="DD/MM/YYYY" allowClear={false} disabledDate={(d) => d.isBefore(dayjs(cuoi.tu_ngay), "day")} />
                </Form.Item>
                <FaArrowRight className="mb-2.5" style={{ color: C.primary }} />
                <div>
                  <div className="mb-2 text-[14px]">Bảng giá mới từ</div>
                  <div className="flex h-8 items-center rounded-md border bg-white px-3 font-bold" style={{ borderColor: C.border, color: C.primary }}>
                    {tuNgayMoi ? tuNgayMoi.format("DD/MM/YYYY") : "—"}
                  </div>
                </div>
              </div>
            )}
            {(cheDo === "sua" ? laCuoi : !cuoi) && (
              <Form.Item className="!mb-0" name="tu_ngay" label="Áp dụng từ ngày" rules={[{ required: true, message: "Chọn ngày bắt đầu áp dụng" }]}
                extra={truoc && tuNgaySua ? `Bảng giá trước (từ ${fmtDate(truoc.tu_ngay)}) sẽ kết thúc ngày ${tuNgaySua.subtract(1, "day").format("DD/MM/YYYY")}` : undefined}>
                <DatePicker className="!w-full" format="DD/MM/YYYY" allowClear={false}
                  disabledDate={truoc ? (d) => !d.isAfter(dayjs(truoc.tu_ngay), "day") : undefined} />
              </Form.Item>
            )}
            {cheDo === "sua" && !laCuoi && (
              <div className="text-[14px]" style={{ color: C.text }}>
                Từ <b>{fmtDate(bg?.tu_ngay)}</b> đến <b>{thoiHan(bg || {})}</b>
                <div className="text-[12px]" style={{ color: C.sub }}>Bảng giá cũ chỉ sửa được số tiền — thời gian do bảng giá kế tiếp quyết định.</div>
              </div>
            )}
            {(cheDo === "them" || laCuoi) && (
              <Form.Item className="!mb-0" name="den_ngay" label="Ngày kết thúc (trống = chưa có thời hạn)" dependencies={["ket_thuc_cu", "tu_ngay"]}
                rules={[{
                  validator: (_, d) => {
                    const tu = cheDo === "them" && cuoi ? tuNgayMoi : form.getFieldValue("tu_ngay");
                    return !d || !tu || !d.isBefore(tu, "day") ? Promise.resolve() : Promise.reject(new Error("Ngày kết thúc phải sau ngày bắt đầu"));
                  },
                }]}>
                <DatePicker className="!w-full" format="DD/MM/YYYY" placeholder="Chưa có thời hạn" />
              </Form.Item>
            )}
          </div>
        </div>

        {/* Bật / tắt khoản thu */}
        <Form.Item name="khoan" hidden><Input /></Form.Item>
        <div className="mb-2 text-[14px] font-bold" style={{ color: C.title }}>
          Các khoản thu <span className="font-normal" style={{ color: C.sub }}>— tích để bật / tắt khoản thu</span>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          {KHOAN.map((k) => {
            const on = khoanBat.includes(k.key);
            return (
              <Tooltip key={k.key} title={k.note}>
                <button type="button" onClick={() => doiKhoan(k.key)} aria-pressed={on}
                  className="flex h-9 items-center gap-2 rounded-lg border-2 px-3 text-[14px] font-semibold transition"
                  style={on ? { background: C.primary, borderColor: C.primary, color: "#fff" } : { background: "#fff", borderColor: C.border, color: C.sub }}>
                  <span className="flex h-4 w-4 items-center justify-center rounded border text-[10px]"
                    style={{ borderColor: on ? "#fff" : "#94A3B8", background: on ? "#fff" : "transparent", color: C.primary }}>
                    {on && <FaCheck />}
                  </span>
                  {k.label}
                </button>
              </Tooltip>
            );
          })}
        </div>

        {/* Bảng nhập: hạng × khoản = phải thu */}
        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: C.border }}>
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="text-white" style={{ background: C.head }}>
                <th className="px-3 py-2 text-left font-semibold">Hạng</th>
                {KHOAN.filter((k) => khoanBat.includes(k.key)).map((k, i) => (
                  <th key={k.key} className="min-w-[130px] px-2 py-2 text-left font-semibold">{i ? "+ " : ""}{k.ngan}{k.key === "phi_sk" && " *"}</th>
                ))}
                <th className="min-w-[130px] px-3 py-2 text-right font-bold">= Phải thu</th>
              </tr>
            </thead>
            <tbody>
              {HANG.map((h, i) => {
                const tong = phaiThuHang({ khoan: khoanBat, hang: hangGia }, h.key);
                return (
                  <tr key={h.key} style={{ background: i % 2 ? "#F6F9FE" : "#fff" }}>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold" style={{ color: C.title }}>{h.label}</td>
                    {/* khoản tắt: ẩn ô nhưng vẫn giữ giá trị (bật lại không phải nhập lại) */}
                    {KHOAN.map((k) => (
                      <td key={k.key} className="px-2 py-1.5" style={khoanBat.includes(k.key) ? undefined : { display: "none" }}>
                        <Form.Item name={["hang", h.key, k.key]} className="!mb-0">
                          <InputNumber {...MONEY} placeholder={k.key === "hoc_phi" ? "Chưa có giá" : "0"} />
                        </Form.Item>
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-3 py-2 text-right text-[15px] font-extrabold tabular-nums" style={{ color: tong === null ? C.warn : C.primary }}>
                      {tong === null ? "Chưa có giá" : fmtTien(tong)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-1 text-[12px]" style={{ color: C.sub }}>
          {khoanBat.includes("phi_sk") && "* Phí SK chỉ cộng vào phải thu khi học viên khám theo lịch trung tâm. "}
          Học phí để trống = hạng đó chưa có giá; các khoản khác để trống = 0 đ.
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[280px_1fr]">
          {loai === "moto" && (
            <Form.Item name="giam_tru_gplx" label="Giảm trừ học phí khi HV đã có GPLX ô tô" className="!mb-0">
              <InputNumber {...MONEY} placeholder="0" suffix="đ" />
            </Form.Item>
          )}
          <Form.Item name="ghi_chu" label="Ghi chú" className="!mb-0">
            <Input.TextArea rows={2} maxLength={500} placeholder="VD: Điều chỉnh học phí theo quyết định số ..." />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

/** Tách nội dung lịch sử thành dòng tiêu đề + các ý (để dễ đọc) */
function tachNoiDung(x) {
  const s = String(x.noi_dung || "");
  const cat = x.hanh_dong === "sua" ? s.indexOf(": ") : x.hanh_dong === "them" || x.hanh_dong === "xoa" ? s.indexOf(". ") : -1;
  if (cat < 0) return { dau: s, y: [] };
  return { dau: s.slice(0, cat), y: s.slice(cat + 2).split("; ").filter(Boolean) };
}

/** Lịch sử thay đổi cài đặt bảng giá */
function LichSu({ loai }) {
  const { data: res, isLoading } = useQuery({ queryKey: ["ke-toan-bang-gia-lich-su", loai], queryFn: () => getLichSuBangGia({ loai }), staleTime: 0 });
  const ds = res?.data?.data || [];
  if (isLoading) return <div className="py-10 text-center"><Spin /></div>;
  if (!ds.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`Chưa có thay đổi nào ở bảng giá ${LOAI[loai].label.toLowerCase()}`} />;
  return (
    <div className="flex max-h-[62vh] flex-col gap-2 overflow-y-auto pr-1">
      {ds.map((x) => {
        const hd = HANH_DONG[x.hanh_dong] || HANH_DONG.sua;
        const { dau, y } = tachNoiDung(x);
        return (
          <div key={x.id} className="flex gap-3 rounded-xl border bg-white p-3" style={{ borderColor: C.border }}>
            <div className="w-[150px] shrink-0 text-[12px]" style={{ color: C.sub }}>
              <div className="font-semibold" style={{ color: C.title }}>{fmtDateTime(x.created_at)}</div>
              <div className="truncate" title={x.nguoi || ""}>{x.nguoi || "—"}</div>
              <span className="mt-1 inline-block rounded-md px-2 py-0.5 text-[12px] font-bold" style={{ background: hd.bg, color: hd.color }}>{hd.text}</span>
            </div>
            <div className="min-w-0 flex-1 text-[13px]" style={{ color: C.text }}>
              <div className="font-semibold break-words" style={{ color: C.title }}>{dau}</div>
              {!!y.length && <ul className="mt-1 list-disc pl-5">{y.map((c, i) => <li key={i} className="break-words">{c}</li>)}</ul>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Cài đặt giá — chỉ Phòng Kế toán: bảng giá theo thời gian áp dụng, mỗi hạng gồm các khoản thu bật / tắt được */
export default function BangGiaModal({ open, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(null); // { cheDo, bg }
  const [loai, setLoai] = useState("moto");
  const [xem, setXem] = useState("bang"); // bang | lich_su
  const { data: res, isLoading } = useQuery({ queryKey: ["ke-toan-bang-gia"], queryFn: getBangGia, enabled: open });
  const tatCa = useMemo(() => res?.data?.data || [], [res]);
  const list = useMemo(() => tatCa.filter((b) => (b.loai || "moto") === loai), [tatCa, loai]);
  const homNay = res?.data?.hom_nay || dayjs().format(ISO);
  const dangAp = list.find((b) => trangThai(b, homNay).text === "Đang áp dụng");
  const cuoi = list[list.length - 1];
  const ten = LOAI[loai].label.toLowerCase();

  const daLuu = () => {
    setForm(null);
    qc.invalidateQueries({ queryKey: ["ke-toan-bang-gia"] });
    qc.invalidateQueries({ queryKey: ["ke-toan-bang-gia-lich-su"] });
    // giá đổi -> số phải thu ở tiếp sinh / kế toán / vào khóa tính lại
    qc.invalidateQueries({ queryKey: ["tiep-sinh-cau-hinh"] });
    qc.invalidateQueries({ queryKey: ["kt-hoc-vien"] });
    qc.invalidateQueries({ queryKey: ["kt-danh-sach"] });
    qc.invalidateQueries({ queryKey: ["kt-thong-ke"] });
  };
  const xoa = async (b) => {
    try {
      await xoaBangGia(b.id);
      message.success("Đã xoá bảng giá");
      daLuu();
    } catch (e) {
      message.error(errMsg(e));
    }
  };

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={1180} destroyOnHidden
      title={<span className="flex items-center gap-2" style={{ color: C.title }}><FaTags style={{ color: C.primary }} /> Cài đặt giá — bảng giá theo thời gian áp dụng</span>}>
      <Spin spinning={isLoading}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {Object.entries(LOAI).map(([k, o]) => {
            const on = loai === k;
            const n = tatCa.filter((b) => (b.loai || "moto") === k).length;
            return (
              <button key={k} type="button" onClick={() => setLoai(k)}
                className="flex h-11 items-center gap-2 rounded-xl border-2 px-5 text-[15px] font-bold transition"
                style={on ? { background: o.color, borderColor: o.color, color: "#fff", boxShadow: `0 6px 16px ${o.color}44` } : { background: "#fff", borderColor: C.border, color: C.title }}>
                <span className="text-[18px]">{o.icon}</span> Bảng giá {o.label.toLowerCase()}
                <span className="rounded-full px-2 text-[12px]" style={on ? { background: "rgba(255,255,255,0.25)" } : { background: C.soft, color: C.primary }}>{n}</span>
              </button>
            );
          })}
          <div className="ml-auto flex rounded-xl border p-1" style={{ borderColor: C.border }}>
            {[{ k: "bang", label: "Bảng giá", icon: <FaTableList /> }, { k: "lich_su", label: "Lịch sử thay đổi", icon: <FaClockRotateLeft /> }].map((t) => (
              <button key={t.k} type="button" onClick={() => setXem(t.k)} aria-pressed={xem === t.k}
                className="flex h-9 items-center gap-2 rounded-lg px-3 text-[14px] font-semibold transition"
                style={xem === t.k ? { background: C.soft, color: C.primary } : { color: C.sub }}>
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        {xem === "lich_su" ? <LichSu loai={loai} /> : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 rounded-xl px-4 py-2.5" style={{ background: dangAp ? "#DCF5E5" : "#FFF1DC" }}>
                {dangAp ? (
                  <span style={{ color: C.text }}>Đang áp dụng: bảng giá {ten} từ <b>{fmtDate(dangAp.tu_ngay)}</b>{dangAp.den_ngay ? <> đến <b>{fmtDate(dangAp.den_ngay)}</b></> : <> — <b>chưa có thời hạn</b></>}</span>
                ) : (
                  <span className="font-semibold" style={{ color: C.warn }}>Hôm nay chưa có bảng giá {ten} — học viên {ten} khai hôm nay sẽ hiện "Chưa có giá"</span>
                )}
              </div>
              <button type="button" onClick={() => setForm({ cheDo: "them" })}
                className="flex h-10 items-center gap-2 rounded-xl px-4 text-[14px] font-bold text-white transition hover:brightness-110"
                style={{ background: `linear-gradient(180deg, #2495FF, ${C.primary})`, boxShadow: `0 6px 16px ${C.primary}55` }}>
                <FaPlus /> Thêm bảng giá {ten}
              </button>
            </div>
            <div className="mb-3 flex items-start gap-2 text-[13px]" style={{ color: C.sub }}>
              <FaCircleInfo className="mt-0.5 shrink-0" />
              <span>
                <b style={{ color: C.text }}>Phải thu = Học phí + Phí SK + Phí SH + Phí GPLX + Phí khác</b> (chỉ các khoản đang bật), theo bảng giá có hiệu lực vào <b>ngày học viên khai hồ sơ</b>.
                Thêm bảng giá mới: chọn ngày kết thúc bảng giá hiện tại, bảng giá mới tự áp dụng từ ngày kế tiếp.
              </span>
            </div>
            {!list.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`Chưa có bảng giá ${ten} — bấm "Thêm bảng giá ${ten}"`} />}
            <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
              {[...list].reverse().map((b) => {
                const tt = trangThai(b, homNay);
                return (
                  <div key={b.id} className="overflow-hidden rounded-xl border bg-white" style={{ borderColor: tt.text === "Đang áp dụng" ? "#86EFAC" : C.border }}>
                    <div className="flex flex-wrap items-center gap-3 px-4 py-2.5" style={{ background: "#F8FBFF" }}>
                      <span className="text-[15px] font-bold" style={{ color: C.title }}>{fmtDate(b.tu_ngay)} → {thoiHan(b)}</span>
                      <span className="rounded-md px-2 py-0.5 text-[12px] font-bold" style={{ background: tt.bg, color: tt.color }}>{tt.text}</span>
                      {b.ghi_chu && <span className="min-w-0 truncate text-[13px]" style={{ color: C.text }} title={b.ghi_chu}>{b.ghi_chu}</span>}
                      <span className="ml-auto text-[12px]" style={{ color: C.sub }}>{b.nguoi_sua || b.nguoi_tao || "—"} · {fmtDateTime(b.updated_at || b.created_at)}</span>
                      <Tooltip title="Sửa">
                        <button type="button" aria-label="Sửa bảng giá" onClick={() => setForm({ cheDo: "sua", bg: b })}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border bg-white" style={{ borderColor: C.border, color: C.primary }}><FaPenToSquare /></button>
                      </Tooltip>
                      {b.id === cuoi?.id && list.length > 1 && (
                        <Popconfirm title="Xoá bảng giá mới nhất?"
                          description="Bảng giá trước sẽ áp dụng tiếp, chưa có thời hạn."
                          okText="Xoá" okButtonProps={{ danger: true }} cancelText="Huỷ" onConfirm={() => xoa(b)}>
                          <Tooltip title="Xoá">
                            <button type="button" aria-label="Xoá bảng giá" className="flex h-8 w-8 items-center justify-center rounded-lg border bg-white text-red-500" style={{ borderColor: C.border }}><FaTrashCan /></button>
                          </Tooltip>
                        </Popconfirm>
                      )}
                    </div>
                    <BangKhoan ct={b.chi_tiet} loai={loai} />
                    {(loai === "moto" || b.chi_tiet?.khoan?.includes("phi_sk")) && (
                      <div className="flex flex-wrap gap-x-6 border-t px-4 py-2 text-[13px]" style={{ borderColor: C.border, color: C.text }}>
                        {loai === "moto" && <span>Giảm trừ học phí khi HV đã có GPLX ô tô: <b>{b.chi_tiet?.giam_tru_gplx ? fmtTien(b.chi_tiet.giam_tru_gplx) : "Không"}</b></span>}
                        {b.chi_tiet?.khoan?.includes("phi_sk") && <span style={{ color: C.sub }}>Phí SK chỉ thu khi khám theo lịch trung tâm</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Spin>
      <BieuGiaForm open={!!form} loai={loai} cheDo={form?.cheDo} bg={form?.bg} list={list} onClose={() => setForm(null)} onSaved={daLuu} />
    </Modal>
  );
}
