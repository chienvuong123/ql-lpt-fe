import { useState } from "react";
import { Button, DatePicker, Modal } from "antd";
import { laHoSoOto, ngayLamDonMacDinh } from "./mauDon";

// eslint-disable-next-line react-refresh/only-export-components -- file chỉ xuất hàm mở hộp thoại
function ONhapNgay({ hs, onChange }) {
  const macDinh = ngayLamDonMacDinh(hs);
  const [v, setV] = useState(macDinh);
  const doi = (d) => {
    setV(d);
    onChange(d);
  };
  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="text-slate-600">
        Ngày in trên Phiếu xác nhận, Đơn đề nghị, Đơn đăng ký tự học (hợp đồng giữ nguyên). Mặc định là ngày học viên khai hồ sơ.
      </div>
      <div className="flex items-center gap-2">
        <span className="font-medium">Ngày làm đơn:</span>
        <DatePicker format="DD/MM/YYYY" value={v} allowClear={false} className="w-[150px]" onChange={(d) => d && doi(d)} />
        {!v.isSame(macDinh, "day") && <Button size="small" type="link" className="!px-0" onClick={() => doi(macDinh)}>Về ngày khai</Button>}
      </div>
    </div>
  );
}

/** Hỏi ngày làm đơn trước khi in nhanh: trả về "YYYY-MM-DD", hoặc null nếu huỷ */
export function chonNgayLamDon(hs) {
  let ngay = ngayLamDonMacDinh(hs);
  // ô tô: biểu mẫu bỏ trống ngày làm đơn -> không hỏi
  if (laHoSoOto(hs)) return Promise.resolve(ngay.format("YYYY-MM-DD"));
  return new Promise((resolve) => {
    Modal.confirm({
      title: `In hồ sơ ${hs.ma_ho_so || ""} — ${hs.ho_ten || ""}`,
      icon: null,
      width: 460,
      content: <ONhapNgay hs={hs} onChange={(d) => { ngay = d; }} />,
      okText: "In hồ sơ",
      cancelText: "Huỷ",
      onOk: () => resolve(ngay.format("YYYY-MM-DD")),
      onCancel: () => resolve(null),
    });
  });
}
