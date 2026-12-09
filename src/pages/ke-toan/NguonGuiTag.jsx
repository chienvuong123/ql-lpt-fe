/** Bên gửi hồ sơ / đợt lên kế toán: Tiếp sinh (mặc định) hoặc Đào tạo (nhập DS hàng loạt ở Vào khóa) */
export default function NguonGuiTag({ v, small }) {
  const dt = v === "dao_tao";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full font-bold ${small ? "px-2 py-0 text-[11px]" : "px-2.5 py-0.5 text-[12px]"}`}
      style={dt ? { background: "#F1EAFF", color: "#873FF0" } : { background: "#DCEBFF", color: "#0646A8" }}>
      {dt ? "Đào tạo" : "Tiếp sinh"}
    </span>
  );
}
