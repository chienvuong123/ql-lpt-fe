import { useState } from "react";
import { Alert, Input, Modal, Radio, message } from "antd";
import { FaRotateLeft } from "react-icons/fa6";
import dayjs from "dayjs";
import { ktHoanTacThu, errMsg } from "../../apis/apiTiepSinh";
import { fmtTien } from "../tiep-sinh/tiepSinhShared";

/**
 * Hoàn tác lần thu (bấm thu nhầm học viên): chọn phiếu, BẮT BUỘC ghi lý do.
 * Phiếu được lưu vết ở danh sách "đã hoàn tác", số đã thu của học viên giảm tương ứng.
 * Mount mới mỗi lần mở (key ở nơi gọi).
 */
export default function HoanTacThuModal({ open, hs, onClose, onDone }) {
  const ds = hs?.phieu_thu || [];
  const [phieuId, setPhieuId] = useState(ds[0]?.id ?? null);
  const [lyDo, setLyDo] = useState("");
  const [luu, setLuu] = useState(false);
  const p = ds.find((x) => x.id === phieuId);
  const ok = async () => {
    if (!phieuId) return message.warning("Chọn phiếu thu cần hoàn tác");
    if (lyDo.trim().length < 5) return message.warning("Bắt buộc ghi rõ lý do hoàn tác");
    setLuu(true);
    try {
      await ktHoanTacThu(hs.id, { phieu_id: phieuId, ly_do: lyDo.trim() });
      message.success(`Đã hoàn tác phiếu ${p?.so_phieu || ""}`);
      onDone?.();
    } catch (e) {
      message.error(errMsg(e, "Không hoàn tác được"));
    } finally {
      setLuu(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} onOk={ok} confirmLoading={luu} okText="Hoàn tác thu" okButtonProps={{ danger: true, disabled: !ds.length }}
      cancelText="Đóng" destroyOnHidden width={560}
      title={<span className="flex items-center gap-2 text-red-600"><FaRotateLeft /> Hoàn tác thu tiền — {hs?.ho_ten}</span>}>
      {!ds.length ? <Alert type="info" showIcon message="Học viên chưa có phiếu thu nào" /> : (
        <>
          <div className="mb-1 font-semibold">Chọn lần thu cần hoàn tác</div>
          <Radio.Group value={phieuId} onChange={(e) => setPhieuId(e.target.value)} className="!flex !flex-col gap-1.5">
            {ds.map((x) => (
              <Radio key={x.id} value={x.id}>
                <b>{x.so_phieu}</b> · {dayjs(x.created_at).format("HH:mm DD/MM/YYYY")} · <b className="text-green-700">{fmtTien(x.so_tien)}</b>
                {x.nguoi_thu && <span className="text-slate-500"> · thu bởi {x.nguoi_thu}</span>}
              </Radio>
            ))}
          </Radio.Group>
          <div className="mb-1 mt-3 font-semibold">Lý do hoàn tác <span className="text-red-500">*</span></div>
          <Input.TextArea rows={3} maxLength={500} showCount value={lyDo} onChange={(e) => setLyDo(e.target.value)}
            placeholder="VD: Bấm thu nhầm học viên Nguyễn Văn A — tiền là của học viên khác" />
          <Alert className="!mt-3" type="warning" showIcon
            message="Số đã thu của học viên sẽ giảm tương ứng. Phiếu được lưu lại ở mục “Đã hoàn tác” trong lịch sử để đối chiếu." />
        </>
      )}
    </Modal>
  );
}
