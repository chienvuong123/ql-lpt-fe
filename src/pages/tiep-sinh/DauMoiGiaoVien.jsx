import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Form, Input, Select } from "antd";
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
  const options = [
    ...(gvChon ? [{ value: `gv:${gvChon.id}`, gv: gvChon }] : []),
    ...(!gvChon && giaTri ? [{ value: giaTri, ten: value }] : []),
  ];

  const dong = "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-blue-50";
  return (
    <>
      <Select
        value={giaTri}
        open={mo}
        onOpenChange={(o) => { setMo(o); if (!o) setTim(""); }}
        disabled={disabled}
        allowClear={!disabled}
        onClear={() => chon(null, "")}
        placeholder={`Để trống = ${DAU_MOI_MAC_DINH} (trung tâm)`}
        className="w-full"
        loading={isFetching}
        options={options}
        labelRender={() => (gvChon ? (
          <span className="flex items-center gap-2">
            <AnhGv gv={gvChon} size={22} />
            <b className="truncate">{gvChon.ho_ten}</b>
            {gvChon.ngay_sinh && <span className="text-slate-500">({fmtDate(gvChon.ngay_sinh)})</span>}
          </span>
        ) : <span>{value}</span>)}
        popupMatchSelectWidth={360}
        popupRender={() => (
          <div className="p-1" onMouseDown={(e) => e.target.tagName !== "INPUT" && e.preventDefault()}>
            <Input autoFocus allowClear value={tim} onChange={(e) => setTim(e.target.value)} prefix={<FaSearch className="text-slate-400" />}
              placeholder="Tìm giáo viên theo tên hoặc ngày sinh..." className="!mb-1" onKeyDown={(e) => e.stopPropagation()} />
            <div className="max-h-[300px] overflow-y-auto">
              {dsLoc.map((g) => {
                const on = g.id === gvChon?.id;
                return (
                  <button key={g.id} type="button" onClick={() => chon(g)} className={`${dong} ${on ? "bg-blue-50" : ""}`}>
                    <AnhGv gv={g} />
                    <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{g.ho_ten}</span>
                    <span className="shrink-0 text-[13px] text-slate-500">{fmtDate(g.ngay_sinh)}</span>
                    <span className="w-4 shrink-0">{on && <FaCheckCircle style={{ color: BLUE }} />}</span>
                  </button>
                );
              })}
              {tenCuLoc.length > 0 && (
                <>
                  <div className="px-2 pb-0.5 pt-2 text-[12px] font-semibold uppercase text-slate-400">Đầu mối đã lưu (không có trong DS giáo viên)</div>
                  {tenCuLoc.map((t) => (
                    <button key={t} type="button" onClick={() => chon(null, t)} className={dong}>
                      <AnhGv gv={null} />
                      <span className="min-w-0 flex-1 truncate text-slate-700">{t}</span>
                    </button>
                  ))}
                </>
              )}
              {!dsLoc.length && !tenCuLoc.length && (
                <div className="px-2 py-3 text-center text-slate-400">{isFetching ? "Đang tải DS giáo viên..." : "Không tìm thấy giáo viên"}</div>
              )}
            </div>
            <button type="button" onClick={() => { setMo(false); setMoThem(true); }}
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

