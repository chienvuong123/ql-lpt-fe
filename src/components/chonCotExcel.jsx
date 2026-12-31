/* eslint-disable react-refresh/only-export-components */
import { useState } from "react";
import { Checkbox, Modal } from "antd";

/** Chỉ tài khoản admin được chọn cột khi xuất Excel; tài khoản khác xuất đủ cột */
export const coChonCot = () => sessionStorage.getItem("role_id") === "1";
const KEY = (k) => `excel-cot-bo:${k}`;

// Lưu các cột BỎ chọn -> cột mới thêm sau này mặc định vẫn được chọn
const docBo = (k) => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(k)) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
/** Các cột đang chọn (theo lựa chọn đã lưu lần trước; mặc định chọn hết) */
export const docCotChon = (key, cot) => {
  const bo = docBo(key);
  const chon = cot.filter((c) => !bo.includes(c));
  return chon.length ? chon : cot;
};
/** Lưu lựa chọn cột cho lần xuất sau */
export const luuCotChon = (key, cot, chon) => localStorage.setItem(KEY(key), JSON.stringify(cot.filter((c) => !chon.includes(c))));

/** Ô chọn cột (điều khiển ngoài): cot = tất cả cột, value = cột đang chọn */
export function ChonCotExcel({ cot, value, onChange, tieuDe }) {
  return (
    <div className="rounded-lg border border-slate-200 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2 border-b pb-2">
        <Checkbox
          checked={value.length === cot.length}
          indeterminate={value.length > 0 && value.length < cot.length}
          onChange={(e) => onChange(e.target.checked ? cot : [])}>
          <b>{tieuDe || "Chọn cột xuất"}</b>
        </Checkbox>
        <span className={`text-[12.5px] ${value.length ? "text-slate-500" : "font-semibold text-red-500"}`}>
          {value.length ? `Đã chọn ${value.length}/${cot.length} cột` : "Chưa chọn cột nào"}
        </span>
      </div>
      <Checkbox.Group value={value} onChange={(v) => onChange(cot.filter((c) => v.includes(c)))} className="grid! grid-cols-2 gap-x-4 gap-y-1.5">
        {cot.map((c) => <Checkbox key={c} value={c}>{c}</Checkbox>)}
      </Checkbox.Group>
    </div>
  );
}

function ChonNhieuSheet({ sheets, macDinh, onChange }) {
  const [chon, setChon] = useState(macDinh);
  return (
    <div className="flex max-h-[60vh] flex-col gap-3 overflow-auto pr-1">
      {sheets.map((s, i) => (
        <ChonCotExcel key={s.ten} cot={s.cot} value={chon[i]} tieuDe={sheets.length > 1 ? `Sheet “${s.ten}”` : "Chọn tất cả"}
          onChange={(v) => {
            const moi = chon.map((x, j) => (j === i ? v : x));
            setChon(moi);
            onChange(moi);
          }} />
      ))}
    </div>
  );
}

/**
 * Admin: hỏi chọn cột trước khi xuất Excel nhiều sheet (mặc định chọn hết; lựa chọn lưu cho lần sau theo storageKey + tên sheet).
 * sheets: [{ ten, data: [{cột: giá trị}] }]. Trả về sheets chỉ còn các cột đã chọn (sheet không chọn cột nào bị bỏ), hoặc null nếu Huỷ.
 */
export function chonCotSheets(sheets, storageKey) {
  const co = sheets.filter((s) => s.data?.length);
  if (!co.length || !coChonCot()) return Promise.resolve(co);
  const ds = co.map((s) => ({ ...s, cot: Object.keys(s.data[0]), key: co.length > 1 ? `${storageKey}:${s.ten}` : storageKey }));
  let chon = ds.map((s) => docCotChon(s.key, s.cot));
  return new Promise((resolve) => {
    let xong = false;
    const m = Modal.confirm({
      title: "Chọn cột xuất Excel",
      icon: null,
      width: ds.length > 1 ? 600 : 520,
      okText: "Xuất Excel",
      cancelText: "Huỷ",
      content: <ChonNhieuSheet sheets={ds} macDinh={chon} onChange={(v) => {
        chon = v;
        m.update({ okButtonProps: { disabled: !v.some((x) => x.length) } });
      }} />,
      onOk: () => {
        xong = true;
        ds.forEach((s, i) => luuCotChon(s.key, s.cot, chon[i]));
        resolve(ds.map((s, i) => ({ ten: s.ten, data: s.data.map((r) => Object.fromEntries(chon[i].map((c) => [c, r[c]]))) }))
          .filter((s, i) => chon[i].length));
      },
      afterClose: () => {
        if (!xong) resolve(null);
      },
    });
  });
}

/** 1 sheet: trả về dữ liệu chỉ còn các cột đã chọn, hoặc null nếu bấm Huỷ */
export async function chonCotExcel(data, storageKey) {
  if (!data?.length) return data;
  const r = await chonCotSheets([{ ten: "Dữ liệu", data }], storageKey);
  return r ? r[0]?.data || [] : null;
}

const HANG_OTO = ["B", "B1", "B2", "C", "C1"];
/** Cột của file Excel danh sách lớp (máy chủ dựng; "Ảnh" / "Tên file ảnh" theo ô tích riêng) */
export const COT_EXCEL_LOP = (hang) => [
  "STT", "Mã hồ sơ", "Họ và tên", "Ngày sinh", "Giới tính", "CCCD", "SĐT", "Địa chỉ", "Loại hình", "Khoá học", "Hạng",
  "Hạng GPLX", "Số GPLX", "Ngày cấp GPLX", "Khám SK",
  ...(HANG_OTO.includes(String(hang || "").toUpperCase()) ? ["Giáo viên phụ trách", "Xe tập lái", "Xe BSTĐ"] : []),
  "Đầu mối", "Cơ sở", "Thời gian khai", "Ngày nộp hồ sơ", "Ngày đóng đủ HP", "Kế toán duyệt", "Người tiếp nhận", "Phải thu", "Đã thu", "Còn lại", "Học phí", "Đào tạo", "Ngày vào lớp",
];
