import { useState } from "react";
import { Popover } from "antd";
import { FaUser } from "react-icons/fa6";
import { anhHocVienUrl } from "../../apis/apiTiepSinh";
import { C } from "./xepLopShared";

/** Ảnh chân dung nhỏ trong bảng (thumbnail từ server); di chuột -> ảnh lớn. Không có ảnh -> icon */
export default function AnhHocVien({ hv, size = 40 }) {
  const [loi, setLoi] = useState(false);
  const h = Math.round(size * 1.3);
  if (!hv?.co_anh || loi) {
    return (
      <span className="mx-auto flex items-center justify-center rounded-md" title="Chưa có ảnh"
        style={{ width: size, height: h, background: C.bg, color: "#A9BCD6" }}>
        <FaUser style={{ width: size / 2, height: size / 2 }} />
      </span>
    );
  }
  return (
    <Popover placement="right" mouseEnterDelay={0.3} styles={{ body: { padding: 6 } }}
      content={<img src={anhHocVienUrl(hv.id, 360, hv.updated_at)} alt={hv.ho_ten} className="block h-[260px] w-[200px] rounded-lg object-cover object-top" />}>
      <img src={anhHocVienUrl(hv.id, 120, hv.updated_at)} alt={hv.ho_ten} loading="lazy" onError={() => setLoi(true)}
        className="mx-auto block rounded-md object-cover object-top" style={{ width: size, height: h, boxShadow: "0 1px 4px rgba(16,45,98,0.18)" }} />
    </Popover>
  );
}
