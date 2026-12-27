import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Modal, Popconfirm, Spin, Table, Tag, message } from "antd";
import { FaFolderOpen, FaRotateLeft } from "react-icons/fa6";
import { getBieuMau, taiLenThuMucBieuMau, boThuMucBieuMau, errMsg } from "../../apis/apiTiepSinh";

// Đọc file thành base64 (bỏ tiền tố data:...;base64,)
const docBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] || "");
  r.onerror = () => reject(r.error);
  r.readAsDataURL(file);
});

const TEN_LUONG = { moto: "Mô-tô", oto: "Ô-tô" };

/**
 * Cài đặt biểu mẫu in của 1 luồng (Mô-tô / Ô-tô): chọn thư mục trên máy -> mọi file Word trong thư mục là 1 biểu mẫu in,
 * phần mềm tự điền thông tin học viên. Tên file có "hạng ..." -> chỉ in cho học viên hạng đó.
 */
export default function CaiDatBieuMauModal({ open, onClose, onSaved, luong = "moto" }) {
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["bieu-mau-luong", luong],
    queryFn: () => getBieuMau({ luong }),
    enabled: open,
    staleTime: 0,
  });
  const cd = data?.data;
  const [dangLam, setDangLam] = useState(false);
  const inputRef = useRef(null);

  // Chọn thư mục trên máy (như upload): tải các file Word ở cấp đầu thư mục lên máy chủ
  const chonThuMuc = async (e) => {
    const all = [...(e.target.files || [])];
    e.target.value = ""; // chọn lại cùng thư mục vẫn tải lại
    if (!all.length) return;
    const goc = (all[0].webkitRelativePath || "").split("/")[0] || "bieu-mau";
    const ds = all.filter((f) => {
      const parts = (f.webkitRelativePath || f.name).split("/");
      return parts.length <= 2 && /\.docx$/i.test(f.name) && !f.name.startsWith("~$");
    });
    if (!ds.length) return message.warning(`Thư mục “${goc}” không có file Word (.docx)`);
    if (ds.reduce((t, f) => t + f.size, 0) > 7 * 1024 * 1024) return message.warning("Các file Word trong thư mục quá lớn (tối đa 7MB)");
    setDangLam(true);
    try {
      const files = await Promise.all(ds.map(async (f) => ({ ten: f.name, data: await docBase64(f) })));
      await taiLenThuMucBieuMau({ luong, ten_thu_muc: goc, files });
      await refetch();
      onSaved?.();
      message.success(`Đã lấy ${ds.length} biểu mẫu từ thư mục “${goc}”`);
    } catch (err) {
      message.error(errMsg(err, "Tải thư mục lên thất bại"));
    } finally {
      setDangLam(false);
    }
  };

  const boThuMuc = async () => {
    setDangLam(true);
    try {
      await boThuMucBieuMau(luong);
      await refetch();
      onSaved?.();
      message.success("Đã bỏ thư mục, dùng lại mẫu mặc định");
    } catch (err) {
      message.error(errMsg(err, "Bỏ thư mục thất bại"));
    } finally {
      setDangLam(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} title={`Cài đặt biểu mẫu in — ${TEN_LUONG[luong] || luong}`} width={760}
      footer={<Button onClick={onClose}>Đóng</Button>} destroyOnHidden>
      <input ref={inputRef} type="file" hidden aria-label="Chọn thư mục biểu mẫu" webkitdirectory="" directory="" multiple onChange={chonThuMuc} />
      <Spin spinning={isFetching || dangLam}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-600">Thư mục biểu mẫu:</span>
            {cd?.co_thu_muc
              ? <Tag color="blue" className="!m-0 text-sm">{cd.ten_thu_muc}</Tag>
              : <Tag className="!m-0">Chưa chọn — đang dùng mẫu mặc định</Tag>}
            <span className="ml-auto flex gap-2">
              <Button type="primary" icon={<FaFolderOpen />} onClick={() => inputRef.current?.click()}>
                {cd?.co_thu_muc ? "Chọn lại thư mục" : "Chọn thư mục"}
              </Button>
              {cd?.co_thu_muc && (
                <Popconfirm title="Bỏ thư mục này và in bằng mẫu mặc định?" okText="Bỏ" cancelText="Không" onConfirm={boThuMuc}>
                  <Button icon={<FaRotateLeft />}>Dùng mẫu mặc định</Button>
                </Popconfirm>
              )}
            </span>
          </div>
          {cd?.loi && <Alert type="error" showIcon message={cd.loi} />}
          {cd?.co_thu_muc && (cd.goc
            ? <Alert type="success" showIcon message={<span className="text-[13px]">Đang đọc trực tiếp thư mục <b>{cd.goc}</b> — sửa file Word, bấm Lưu (Ctrl+S) là lần in sau theo bản mới, không cần chọn lại thư mục.</span>} />
            : <Alert type="warning" showIcon message={<span className="text-[13px]">Thư mục được chọn từ máy khác (không phải máy chủ) — phần mềm in theo bản đã tải lên. Sửa file xong, bấm <b>Chọn lại thư mục</b> để cập nhật.</span>} />)}
          {cd?.co_thu_muc && (
            <Table size="small" rowKey="file" pagination={false} dataSource={cd.mau || []}
              locale={{ emptyText: "Thư mục không có file Word" }}
              columns={[
                { title: "#", width: 40, render: (_, __, i) => i + 1 },
                {
                  title: "Biểu mẫu", dataIndex: "ten",
                  render: (v, r) => <div><div className="font-medium">{v}</div><div className="text-xs text-slate-400">{r.file}</div></div>,
                },
                {
                  title: "In cho", dataIndex: "chi_hang", width: 150,
                  render: (v) => (v ? <Tag color="purple">Hạng {v}</Tag> : <Tag color="green">Mọi học viên</Tag>),
                },
              ]} />
          )}
          <Alert type="info" showIcon message={
            <div className="text-[13px] leading-6">
              Mỗi file Word (.docx) trong thư mục là 1 biểu mẫu in của luồng {TEN_LUONG[luong]}, in theo thứ tự tên file.
              Phần mềm tự điền vào chỗ chấm sau các nhãn như “Họ và tên”, “Số CCCD”, “Cấp ngày”, “Ngày sinh”, “Địa chỉ”, “Điện thoại”,
              “Số GPLX”, “Hạng”, “Học phí”, “Bằng chữ”, “Hải Phòng, ngày … tháng … năm …” và tích ô Khám sức khoẻ / hạng đăng ký.
              Tên file có chữ “hạng …” (vd “HĐ đào tạo - hạng C1”) thì chỉ in cho học viên hạng đó.
              <br />Thư mục nằm trên máy chủ: sửa file + lưu là tự cập nhật. Thư mục ở máy khác: sửa xong bấm <b>Chọn lại thư mục</b>.
            </div>
          } />
        </div>
      </Spin>
    </Modal>
  );
}
