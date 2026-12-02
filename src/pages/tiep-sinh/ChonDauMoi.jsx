import { Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { getDauMoiTiepSinh } from "../../apis/apiTiepSinh";
import { DAU_MOI_MAC_DINH } from "./tiepSinhShared";

/** Ô lọc danh sách theo đầu mối tuyển sinh (gõ để tìm, bỏ dấu) */
export default function ChonDauMoi({ value, onChange, style, className, size }) {
  const { data } = useQuery({ queryKey: ["tiep-sinh-dau-moi"], queryFn: getDauMoiTiepSinh, staleTime: 60000 });
  const ten = [...new Set([DAU_MOI_MAC_DINH, ...(data?.data || []).map((d) => d.ten).filter(Boolean)])];
  const bo = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  return (
    <Select allowClear showSearch placeholder="Tất cả đầu mối" value={value || undefined} onChange={(v) => onChange(v || undefined)}
      style={style} className={className} size={size} popupMatchSelectWidth={false}
      filterOption={(input, o) => bo(o.value).includes(bo(input))}
      options={ten.map((t) => ({ value: t, label: t }))} />
  );
}
