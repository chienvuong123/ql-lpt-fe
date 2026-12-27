/* eslint-disable react-refresh/only-export-components */
import { useState } from "react";
import { Checkbox, Modal } from "antd";

const laAdmin = () => sessionStorage.getItem("role_id") === "1";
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

function ChonCot({ cot, macDinh, onChange }) {
  const [chon, setChon] = useState(macDinh);
  const doi = (v) => {
    setChon(v);
    onChange(v);
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between border-b pb-2">
        <Checkbox
          checked={chon.length === cot.length}
          indeterminate={chon.length > 0 && chon.length < cot.length}
          onChange={(e) => doi(e.target.checked ? cot : [])}>
          <b>Chọn tất cả</b>
        </Checkbox>
        <span className="text-[12.5px] text-slate-500">Đã chọn {chon.length}/{cot.length} cột</span>
      </div>
      <Checkbox.Group value={chon} onChange={(v) => doi(cot.filter((c) => v.includes(c)))} className="grid! grid-cols-2 gap-x-4 gap-y-1.5">
        {cot.map((c) => <Checkbox key={c} value={c}>{c}</Checkbox>)}
      </Checkbox.Group>
    </div>
  );
}

/**
 * Admin: hỏi chọn cột trước khi xuất Excel (mặc định chọn hết; lựa chọn được lưu cho lần sau theo storageKey).
 * Tài khoản khác: xuất đủ cột. Trả về dữ liệu chỉ còn các cột đã chọn, hoặc null nếu bấm Huỷ.
 */
export function chonCotExcel(data, storageKey) {
  if (!data?.length || !laAdmin()) return Promise.resolve(data);
  const cot = Object.keys(data[0]);
  const bo = docBo(storageKey);
  let chon = cot.filter((c) => !bo.includes(c));
  if (!chon.length) chon = cot;
  return new Promise((resolve) => {
    let xong = false;
    const m = Modal.confirm({
      title: "Chọn cột xuất Excel",
      icon: null,
      width: 520,
      okText: "Xuất Excel",
      cancelText: "Huỷ",
      content: <ChonCot cot={cot} macDinh={chon} onChange={(v) => {
        chon = v;
        m.update({ okButtonProps: { disabled: !v.length } });
      }} />,
      onOk: () => {
        xong = true;
        localStorage.setItem(KEY(storageKey), JSON.stringify(cot.filter((c) => !chon.includes(c))));
        resolve(data.map((r) => Object.fromEntries(chon.map((c) => [c, r[c]]))));
      },
      afterClose: () => {
        if (!xong) resolve(null);
      },
    });
  });
}
