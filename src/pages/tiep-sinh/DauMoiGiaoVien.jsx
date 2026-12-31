import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Form, Select } from "antd";
import { FaCheckCircle, FaPlusCircle, FaSearch, FaUser } from "react-icons/fa";
import { getDauMoiTiepSinh, anhGiaoVienUrl } from "../../apis/apiTiepSinh";
import { useDsGiaoVien } from "./useDsGiaoVien";
import GiaoVienModal from "../xep-lop/GiaoVienModal";
import { BLUE, DAU_MOI_MAC_DINH, boDau, fmtDate } from "./tiepSinhShared";

export function AnhGv({ gv, size = 30 }) {
  const [loi, setLoi] = useState(false);
  const st = { width: size, height: size };
  if (gv?.co_anh && !loi) {
    return <img src={anhGiaoVienUrl(gv.id, gv.updated_at)} alt="" onError={() => setLoi(true)} style={st}
      className="shrink-0 rounded-md border border-slate-200 object-cover object-top" />;
  }
  return (
    <span style={st} className="flex shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400">
      <FaUser />
    </span>
  );
}

/**
 * Ô "Đầu mối tuyển sinh" (Form.Item name="dau_moi"): chọn giáo viên trong DS giáo viên của trung tâm (kèm ngày sinh),
 * tìm theo tên hoặc ngày sinh, có nút "Thêm giáo viên mới". Lưu cả tên (dau_moi) và id giáo viên (dau_moi_gv_id).
 * Hồ sơ cũ có tên đầu mối không nằm trong DS giáo viên vẫn hiển thị / chọn lại được.
 */
export function DauMoiGiaoVienInput({ value, onChange, disabled, form }) {
  const qc = useQueryClient();
  const { ds, isFetching } = useDsGiaoVien();
  const { data: dmRes } = useQuery({ queryKey: ["tiep-sinh-dau-moi"], queryFn: getDauMoiTiepSinh, staleTime: 60000 });
  const gvId = Form.useWatch("dau_moi_gv_id", form);
  const [tim, setTim] = useState("");
  const [moThem, setMoThem] = useState(false);
  const [mo, setMo] = useState(false);

  const gvChon = ds.find((g) => g.id === gvId) || null;
  // tên đầu mối cũ (đã lưu trước đây) không phải giáo viên trong DS
  const tenCu = useMemo(() => {
    const tenGv = new Set(ds.map((g) => boDau(g.ho_ten)));
    return (dmRes?.data || []).map((d) => d.ten).filter((t) => t && t !== DAU_MOI_MAC_DINH && !tenGv.has(boDau(t)));
  }, [ds, dmRes]);

  const q = boDau(tim.trim());
  const khop = (g) => !q || boDau(g.ho_ten).includes(q) || fmtDate(g.ngay_sinh).includes(tim.trim()) || String(g.ngay_sinh || "").includes(tim.trim());
  const dsLoc = ds.filter(khop).slice(0, q ? 100 : 300);
  const tenCuLoc = tenCu.filter((t) => !q || boDau(t).includes(q)).slice(0, 30);

  const chon = (gv, ten) => {
    form.setFieldValue("dau_moi_gv_id", gv ? gv.id : null);
    onChange?.(gv ? gv.ho_ten : ten || "");
    setMo(false);
    setTim("");
  };

  // giá trị hiển thị trên ô
  const giaTri = gvChon ? `gv:${gvChon.id}` : value && value !== DAU_MOI_MAC_DINH ? `ten:${value}` : undefined;
  // Dùng ô tìm sẵn của Select (showSearch) -> gõ được ký tự / tiếng Việt bình thường
  const options = [
    ...dsLoc.map((g) => ({ value: `gv:${g.id}`, label: g.ho_ten, gv: g })),
    ...(gvChon && !dsLoc.some((g) => g.id === gvChon.id) ? [{ value: `gv:${gvChon.id}`, label: gvChon.ho_ten, gv: gvChon, an: true }] : []),
    ...(tenCuLoc.length ? [{
      label: "Đầu mối đã lưu (không có trong DS giáo viên)",
      options: tenCuLoc.map((t) => ({ value: `ten:${t}`, label: t, ten: t })),
    }] : []),
    ...(!gvChon && giaTri && !tenCuLoc.includes(value) ? [{ value: giaTri, label: value, ten: value, an: true }] : []),
  ];
  const doiChon = (v) => {
    if (!v) return chon(null, "");
    if (v.startsWith("gv:")) return chon(ds.find((g) => `gv:${g.id}` === v) || null);
    return chon(null, v.slice(4));
  };

  return (
    <>
      <Select
        value={giaTri}
        open={mo}
        onOpenChange={(o) => { setMo(o); if (!o) setTim(""); }}
        showSearch
        searchValue={tim}
        onSearch={setTim}
        filterOption={false}
        onChange={doiChon}
        disabled={disabled}
        allowClear={!disabled}
        placeholder={`Để trống = ${DAU_MOI_MAC_DINH} (trung tâm) — gõ để tìm`}
        className="w-full"
        loading={isFetching}
        options={options.filter((o) => !o.an || o.value === giaTri)}
        labelRender={() => (gvChon ? (
          <span className="flex items-center gap-2">
            <AnhGv gv={gvChon} size={22} />
            <b className="truncate">{gvChon.ho_ten}</b>
            {gvChon.ngay_sinh && <span className="text-slate-500">({fmtDate(gvChon.ngay_sinh)})</span>}
          </span>
        ) : <span>{value}</span>)}
        optionRender={(o) => (o.data.gv ? (
          <span className="flex items-center gap-2.5">
            <AnhGv gv={o.data.gv} />
            <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{o.data.gv.ho_ten}</span>
            <span className="shrink-0 text-[13px] text-slate-500">{fmtDate(o.data.gv.ngay_sinh)}</span>
          </span>
        ) : (
          <span className="flex items-center gap-2.5">
            <AnhGv gv={null} />
            <span className="min-w-0 flex-1 truncate text-slate-700">{o.data.ten}</span>
          </span>
        ))}
        menuItemSelectedIcon={<FaCheckCircle style={{ color: BLUE }} />}
        notFoundContent={<div className="py-2 text-center text-slate-400">{isFetching ? "Đang tải DS giáo viên..." : "Không tìm thấy giáo viên"}</div>}
        popupMatchSelectWidth={360}
        listHeight={300}
        popupRender={(menu) => (
          <div>
            <div className="px-2 pb-1 pt-0.5 text-[12px] text-slate-500"><FaSearch className="mr-1 inline" />Gõ tên hoặc ngày sinh giáo viên để tìm</div>
            {menu}
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setMo(false); setMoThem(true); }}
              className="mt-1 flex w-full items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 font-semibold transition hover:bg-blue-100" style={{ color: BLUE }}>
              <FaPlusCircle className="text-[16px]" /> Thêm giáo viên mới
            </button>
          </div>
        )}
      />
      <GiaoVienModal open={moThem} gv={null} onClose={() => setMoThem(false)}
        onSaved={async (moi) => {
          setMoThem(false);
          await qc.invalidateQueries({ queryKey: ["tiep-sinh-ds-giao-vien"] });
          const list = qc.getQueryData(["tiep-sinh-ds-giao-vien"]) || [];
          const gv = list.find((g) => (moi?.id && g.id === moi.id) || (moi?.ma_gv && g.ma_gv === moi.ma_gv))
            || list.find((g) => boDau(g.ho_ten) === boDau(moi?.ho_ten) && String(g.ngay_sinh || "").slice(0, 10) === String(moi?.ngay_sinh || "").slice(0, 10));
          if (gv) chon(gv);
          else if (moi?.ho_ten) chon(null, moi.ho_ten);
        }} />
    </>
  );
}

