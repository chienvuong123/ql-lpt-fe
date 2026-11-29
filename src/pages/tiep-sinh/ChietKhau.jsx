// Chiết khấu (giảm trừ lệ phí, VNĐ) — dùng chung cho Phòng Tiếp sinh và Phòng Kế toán.
// Một trong 2 phòng nhập thì cả 2 bên đều hiện thông báo "Học viên này được giảm trừ lệ phí".
import { useEffect, useState } from "react";
import { Alert, InputNumber, Modal, message } from "antd";
import { FaTags } from "react-icons/fa6";
import { errMsg } from "../../apis/apiTiepSinh";

const fmt = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;
const fmtLuc = (s) => (s ? `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "");

/** Dòng ghi chú: "Học viên này được giảm trừ lệ phí X đ" (null nếu không có chiết khấu) */
export function ChietKhauNote({ hs, className = "" }) {
  if (!hs || !(Number(hs.chiet_khau) > 0)) return null;
  const nguon = [hs.chiet_khau_phong && `Phòng ${hs.chiet_khau_phong}`, hs.chiet_khau_nguoi, fmtLuc(hs.chiet_khau_at)].filter(Boolean).join(" · ");
  return (
    <div className={`flex items-start gap-2 rounded-xl border border-fuchsia-200 bg-fuchsia-50 px-3 py-2 text-[13.5px] text-fuchsia-800 ${className}`}>
      <FaTags className="mt-0.5 shrink-0 text-[15px]" />
      <div className="min-w-0">
        <div>Học viên này được <b>giảm trừ lệ phí {fmt(hs.chiet_khau)}</b></div>
        {nguon && <div className="text-[12px] text-fuchsia-700/80">{nguon}</div>}
      </div>
    </div>
  );
}

/**
 * Hộp thoại nhập chiết khấu. save(id, { so_tien }) -> Promise.
 * Nhập 0 = bỏ chiết khấu.
 */
export function ChietKhauModal({ hs, open, onClose, onDone, save }) {
  const [soTien, setSoTien] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (open) setSoTien(Number(hs?.chiet_khau) || null);
  }, [open, hs?.chiet_khau]);

  const ok = async () => {
    setLoading(true);
    try {
      const res = await save(hs.id, { so_tien: soTien || 0 });
      message.success(soTien ? `Đã giảm trừ lệ phí ${fmt(soTien)}` : "Đã bỏ chiết khấu");
      onDone?.(res?.data);
    } catch (e) {
      message.error(errMsg(e, "Lưu chiết khấu thất bại"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} onOk={ok} okText="Lưu chiết khấu" okButtonProps={{ loading }} destroyOnHidden
      title={<span className="flex items-center gap-2"><FaTags className="text-fuchsia-600" /> Chiết khấu — giảm trừ lệ phí</span>}>
      {hs && (
        <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <b>{hs.ho_ten}</b> <span className="text-slate-500">· {hs.ma_ho_so}</span>
        </div>
      )}
      <div className="mb-1 text-sm font-semibold text-slate-700">Số tiền giảm trừ (VNĐ)</div>
      <InputNumber autoFocus size="large" className="!w-full [&_input]:!text-right [&_input]:!text-[18px] [&_input]:!font-bold"
        min={0} step={10000} controls={false} suffix="đ" value={soTien} onChange={setSoTien} onPressEnter={ok}
        formatter={(v) => (v ? Number(v).toLocaleString("vi-VN") : "")}
        parser={(v) => Number(String(v).replace(/[^\d]/g, "")) || null} />
      <Alert className="!mt-3" type="info" showIcon
        message="Số này được trừ vào số phải thu. Cả Phòng Tiếp sinh và Phòng Kế toán đều thấy ghi chú giảm trừ. Để trống hoặc 0 để bỏ chiết khấu." />
    </Modal>
  );
}
