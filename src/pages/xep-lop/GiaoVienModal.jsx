import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DatePicker, Form, Input, Modal, Radio, Select, Upload, message } from "antd";
import { FaUser } from "react-icons/fa6";
import dayjs from "dayjs";
import { getMaLpTiepTheo, themGiaoVien, suaGiaoVien, anhGiaoVienUrl, errMsg } from "../../apis/apiTiepSinh";
import { C } from "./xepLopShared";

const NOI_DUNG_DT = ["Thực hành", "Lý thuyết", "Lý thuyết và Thực hành"];
const HANG = ["A1", "A", "B1", "B", "B2", "C1", "C", "D1", "D2", "D", "BE", "C1E", "CE", "D1E", "D2E", "DE"];
const NGAY = ["ngay_sinh", "ngay_cap_gplx", "ngay_hh_gplx", "ngay_qd_gcn"];
const dd = "DD/MM/YYYY";

/** Giá trị form từ 1 giáo viên (sửa) — loại GV / nội dung ĐT đọc từ "Loại: GV ô tô - NDĐT: ..." */
function tuGiaoVien(g) {
  if (!g) return { gioi_tinh: "Nam", loai_gv: "oto", noi_dung_dt: "Lý thuyết" }; // thêm mới: chỉ giáo viên lý thuyết
  const nd = (String(g.loai_hinh_dao_tao || "").split("NDĐT:")[1] || "").trim();
  return {
    ...g,
    ...Object.fromEntries(NGAY.map((k) => [k, g[k] ? dayjs(g[k]) : null])),
    loai_gv: /mô tô/i.test(g.loai_hinh_dao_tao || "") ? "moto" : "oto",
    noi_dung_dt: NOI_DUNG_DT.find((x) => x.toLowerCase() === nd.toLowerCase()) || (/lý thuyết/i.test(nd) ? (/thực hành/i.test(nd) ? "Lý thuyết và Thực hành" : "Lý thuyết") : "Thực hành"),
    hang_duoc_dao_tao: g.hang_duoc_dao_tao ? String(g.hang_duoc_dao_tao).split(",").map((x) => x.trim()).filter(Boolean) : [],
  };
}

const docBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(file);
});

/** Thêm / sửa giáo viên (các trường như bảng danh sách) */
export default function GiaoVienModal({ open, gv, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [luu, setLuu] = useState(false);
  const [anh, setAnh] = useState(null); // data URL ảnh mới chọn
  // thêm mới: hiện luôn mã LP sẽ được cấp (máy chủ cấp lại đúng mã khi lưu)
  const { data: maLp, isFetching: dangLayMa } = useQuery({
    queryKey: ["gv-ma-lp-tiep-theo"], queryFn: getMaLpTiepTheo, enabled: open && !gv, staleTime: 0, gcTime: 0,
    select: (r) => r?.data?.ma_gv,
  });
  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(tuGiaoVien(gv));
    setAnh(null);
  }, [open, gv, form]);

  const ok = async () => {
    const v = await form.validateFields();
    const body = {
      ...v,
      ...Object.fromEntries(NGAY.map((k) => [k, v[k] ? v[k].format("YYYY-MM-DD") : null])),
      hang_duoc_dao_tao: (v.hang_duoc_dao_tao || []).join(", "),
      anh: anh || undefined,
    };
    setLuu(true);
    try {
      const r = gv ? await suaGiaoVien(gv.id, body) : await themGiaoVien(body);
      message.success(gv ? "Đã cập nhật giáo viên" : `Đã thêm giáo viên ${v.ho_ten} (mã ${r?.data?.ma_gv || ""})`);
      onSaved?.({ ho_ten: v.ho_ten, ngay_sinh: body.ngay_sinh, ...(gv ? { id: gv.id } : {}), ...(r?.data || {}) });
    } catch (e) {
      message.error(errMsg(e, "Lưu giáo viên thất bại"));
    } finally {
      setLuu(false);
    }
  };

  const anhHien = anh || (gv?.co_anh ? anhGiaoVienUrl(gv.id, gv.updated_at) : null);
  return (
    <Modal open={open} onCancel={onClose} onOk={ok} confirmLoading={luu} width={860} destroyOnHidden
      okText={gv ? "Lưu" : "Thêm giáo viên"} cancelText="Huỷ" title={gv ? `Sửa giáo viên — ${gv.ho_ten}` : "Thêm giáo viên lý thuyết"}>
      <Form form={form} layout="vertical" className="pt-1" requiredMark>
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex shrink-0 flex-col items-center gap-2">
            {anhHien
              ? <img src={anhHien} alt="Ảnh giáo viên" className="h-[160px] w-[120px] rounded-xl border object-cover" style={{ borderColor: C.border }} />
              : <div className="flex h-[160px] w-[120px] items-center justify-center rounded-xl text-[40px]" style={{ background: C.bg, color: C.sub }}><FaUser /></div>}
            <Upload accept="image/*" showUploadList={false} beforeUpload={async (f) => {
              if (f.size > 5 * 1024 * 1024) message.warning("Ảnh tối đa 5MB");
              else setAnh(await docBase64(f));
              return false;
            }}>
              <button type="button" className="rounded-lg border px-3 py-1 text-[13px] font-semibold" style={{ borderColor: C.border, color: C.sidebar }}>
                {anhHien ? "Đổi ảnh" : "Chọn ảnh"}
              </button>
            </Upload>
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-3 sm:grid-cols-3 [&_.ant-form-item]:!mb-3">
            {gv ? (
              <Form.Item name="ma_gv" label="Mã GV"><Input maxLength={20} /></Form.Item>
            ) : (
              <Form.Item label="Mã GV" tooltip="Mã giáo viên lý thuyết tự sinh tịnh tiến LP001, LP002, ...">
                <Input disabled value={maLp || (dangLayMa ? "Đang lấy mã..." : "")} className="!font-bold" style={{ color: C.sidebar }} />
              </Form.Item>
            )}
            <Form.Item name="ho_ten" label="Họ và tên" rules={[{ required: true, whitespace: true, message: "Nhập họ và tên" }]} className="sm:col-span-2">
              <Input maxLength={160} />
            </Form.Item>
            <Form.Item name="ngay_sinh" label="Ngày sinh"><DatePicker format={dd} className="w-full" /></Form.Item>
            <Form.Item name="gioi_tinh" label="Giới tính">
              <Radio.Group options={["Nam", "Nữ"]} />
            </Form.Item>
            <Form.Item name="cccd" label="CCCD" rules={[{ pattern: /^\d{9,12}$/, message: "9–12 chữ số" }]}><Input maxLength={12} /></Form.Item>
            <Form.Item name="dien_thoai" label="Điện thoại" rules={[{ pattern: /^[0-9+ .]{8,15}$/, message: "Số điện thoại không hợp lệ" }]}><Input maxLength={15} /></Form.Item>
            <Form.Item name="noi_cu_tru" label="Nơi cư trú" className="sm:col-span-2"><Input maxLength={255} /></Form.Item>

            <Form.Item name="hang_gplx" label="Hạng GPLX"><Input placeholder="VD: B, C1" maxLength={50} /></Form.Item>
            <Form.Item name="ngay_cap_gplx" label="Ngày cấp GPLX"><DatePicker format={dd} className="w-full" /></Form.Item>
            <Form.Item name="ngay_hh_gplx" label="Hạn GPLX"><DatePicker format={dd} className="w-full" /></Form.Item>

            <Form.Item name="loai_gv" label="Loại giáo viên">
              <Radio.Group options={[{ value: "oto", label: "Ô tô" }, { value: "moto", label: "Mô tô" }]} />
            </Form.Item>
            <Form.Item name="noi_dung_dt" label="Nội dung ĐT" rules={[{ required: true, message: "Chọn nội dung đào tạo" }]}>
              <Select disabled={!gv} options={NOI_DUNG_DT.map((x) => ({ value: x, label: x }))} />
            </Form.Item>
            <Form.Item name="hang_duoc_dao_tao" label="Hạng được ĐT">
              <Select mode="tags" options={HANG.map((x) => ({ value: x, label: x }))} placeholder="Chọn hạng" />
            </Form.Item>

            <Form.Item name="so_qd_gcn" label="Số GCN"><Input maxLength={30} /></Form.Item>
            <Form.Item name="ngay_qd_gcn" label="Ngày GCN"><DatePicker format={dd} className="w-full" /></Form.Item>
            <Form.Item name="tham_nien" label="Thâm niên lái xe (năm)"><Input maxLength={20} /></Form.Item>

            <Form.Item name="trinh_do_chuyen_mon" label="Trình độ CM">
              <Select allowClear options={["Trung cấp", "Cao đẳng", "Đại học", "Thạc sĩ", "Tiến sĩ"].map((x) => ({ value: x, label: x }))} />
            </Form.Item>
            <Form.Item name="trinh_do_van_hoa" label="Trình độ văn hoá"><Input maxLength={100} placeholder="VD: 12/12" /></Form.Item>
            <Form.Item name="hinh_thuc_tuyen_dung" label="Hình thức tuyển dụng"><Input maxLength={100} /></Form.Item>
            <Form.Item name="trinh_do_su_pham" label="Trình độ sư phạm" className="sm:col-span-3"><Input maxLength={255} /></Form.Item>
          </div>
        </div>
      </Form>
    </Modal>
  );
}
