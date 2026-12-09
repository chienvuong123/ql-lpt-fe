import { useEffect, useState } from "react";
import { DatePicker, Form, Input, Modal, Select, Spin, message } from "antd";
import { FaPenToSquare } from "react-icons/fa6";
import dayjs from "dayjs";
import { getChiTietHoSo, xlSuaHocVienCtv, errMsg } from "../../apis/apiTiepSinh";
import { LOAI_HINH_OPTIONS, KHAM_SK_OPTIONS } from "../tiep-sinh/tiepSinhShared";
import { C } from "./xepLopShared";

const GPLX_HANG = ["B", "B1", "B2", "C", "C1", "D", "D1", "D2", "E", "BE", "C1E", "CE", "D1E", "D2E", "DE", "F", "FB2", "FC", "FD", "FE"]
  .map((h) => ({ value: h, label: `Hạng ${h}` }));
const ISO = "YYYY-MM-DD";

/** Sửa thông tin học viên ở màn Quản lý CTV (sửa dữ liệu nhập sai) */
export default function SuaHocVienCtvModal({ id, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [hs, setHs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let huy = false;
    setHs(null);
    setLoading(true);
    form.resetFields();
    getChiTietHoSo(id)
      .then((r) => {
        if (huy) return;
        const d = r.data;
        setHs(d);
        form.setFieldsValue({
          ho_ten: d.ho_ten, ngay_sinh: d.ngay_sinh ? dayjs(d.ngay_sinh) : null, gioi_tinh: d.gioi_tinh || undefined, cccd: d.cccd,
          dien_thoai: d.dien_thoai, dia_chi: d.dia_chi, loai_hinh: d.loai_hinh || undefined, kham_suc_khoe: d.kham_suc_khoe || undefined,
          gplx_hang: d.gplx_hang || undefined, ghi_chu: d.ghi_chu,
        });
      })
      .catch((e) => message.error(errMsg(e, "Không tải được hồ sơ")))
      .finally(() => !huy && setLoading(false));
    return () => { huy = true; };
  }, [id, form]);

  const luu = async () => {
    const v = await form.validateFields();
    const body = {
      ...v,
      ngay_sinh: v.ngay_sinh ? v.ngay_sinh.format(ISO) : null,
      gioi_tinh: v.gioi_tinh || null,
      gplx_hang: v.gplx_hang || null,
      cccd: (v.cccd || "").replace(/\s+/g, ""),
    };
    setSaving(true);
    try {
      await xlSuaHocVienCtv(id, body);
      message.success("Đã cập nhật thông tin học viên");
      onSaved?.();
    } catch (e) {
      message.error(errMsg(e, "Không lưu được"));
    } finally {
      setSaving(false);
    }
  };

  const khoaHang = !!hs?.lop_id;
  const daThu = !!hs?.kt_thu_at;
  return (
    <Modal open={!!id} onCancel={onClose} onOk={luu} confirmLoading={saving} okText="Lưu thông tin" cancelText="Huỷ" width={760} destroyOnHidden
      okButtonProps={{ disabled: !hs }}
      title={<span className="flex items-center gap-2" style={{ color: C.title }}><FaPenToSquare style={{ color: C.primary }} /> Sửa thông tin học viên{hs ? ` — ${hs.ma_ho_so}` : ""}</span>}>
      <Spin spinning={loading}>
        {daThu && (
          <div className="mb-3 rounded-lg px-3 py-2 text-[13px]" style={{ background: "#FFF1DC", color: "#B45309" }}>
            Kế toán đã thu tiền — không đổi được CCCD, hạng đăng ký, khám sức khoẻ, GPLX.
          </div>
        )}
        <Form form={form} layout="vertical" requiredMark={false} className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
          <Form.Item name="ho_ten" label="Họ và tên" rules={[{ required: true, whitespace: true, message: "Nhập họ tên" }]}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="ngay_sinh" label="Ngày sinh">
            <DatePicker className="!w-full" format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="cccd" label="CCCD" rules={[{ pattern: /^\s*\d{9,12}\s*$/, message: "CCCD gồm 9–12 chữ số" }]}>
            <Input maxLength={14} disabled={daThu} />
          </Form.Item>
          <Form.Item name="gioi_tinh" label="Giới tính">
            <Select allowClear options={[{ value: "Nam", label: "Nam" }, { value: "Nữ", label: "Nữ" }]} />
          </Form.Item>
          <Form.Item name="dien_thoai" label="Số điện thoại">
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item name="loai_hinh" label="Hạng đăng ký" extra={khoaHang ? "Học viên đang trong lớp — bỏ khỏi lớp trước khi đổi hạng" : undefined}>
            <Select options={LOAI_HINH_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} disabled={khoaHang || daThu} />
          </Form.Item>
          <Form.Item name="dia_chi" label="Địa chỉ" className="md:col-span-2">
            <Input maxLength={500} />
          </Form.Item>
          <Form.Item name="kham_suc_khoe" label="Khám sức khoẻ">
            <Select allowClear options={KHAM_SK_OPTIONS} disabled={daThu} />
          </Form.Item>
          <Form.Item name="gplx_hang" label="Đã có GPLX ô tô (hạng)">
            <Select allowClear showSearch options={GPLX_HANG} placeholder="Để trống nếu chưa có" disabled={daThu} />
          </Form.Item>
          <Form.Item name="ghi_chu" label="Ghi chú" className="md:col-span-2 !mb-0">
            <Input.TextArea rows={2} maxLength={1000} />
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
}
