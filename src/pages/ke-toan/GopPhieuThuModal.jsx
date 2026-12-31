import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Checkbox, Input, InputNumber, Modal, Select, Spin, Table, message } from "antd";
import { FaLayerGroup, FaUsers, FaUserTie, FaMoneyBill1, FaBuildingColumns, FaShuffle, FaXmark, FaFileInvoiceDollar, FaCircleInfo } from "react-icons/fa6";
import { getKtDanhSach, ktThuGop, errMsg } from "../../apis/apiTiepSinh";
import { fmtTien, boDau, DAU_MOI_MAC_DINH } from "../tiep-sinh/tiepSinhShared";
import ChonDauMoi from "../tiep-sinh/ChonDauMoi";
import { useDsGiaoVien } from "../tiep-sinh/useDsGiaoVien";
import { phieuThuGopHtml, inHtml } from "./phieuThu";

const NAVY = "#0a3a8c";
const BLUE = "#0b5ed7";
const HT = [
  { key: "tien_mat", label: "Tiền mặt", icon: <FaMoneyBill1 /> },
  { key: "chuyen_khoan", label: "Chuyển khoản", icon: <FaBuildingColumns /> },
  { key: "ket_hop", label: "Kết hợp", icon: <FaShuffle /> },
];
const conThu = (r) => r.trang_thai !== "bo_hoc" && (r.con_lai === null || r.con_lai === undefined || r.con_lai > 0);

function Nut({ on, onClick, icon, children }) {
  return (
    <button type="button" onClick={onClick}
      className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border text-[14px] font-semibold transition"
      style={on ? { background: BLUE, borderColor: BLUE, color: "#fff" } : { background: "#fff", borderColor: "#cfe0fb", color: NAVY }}>
      {icon}{children}
    </button>
  );
}

/**
 * Gộp phiếu thu: lập 1 phiếu thu (1 số phiếu) cho nhiều học viên.
 * Thu gộp theo học viên (các dòng đã tick ở danh sách) hoặc theo đầu mối (mọi học viên còn nợ của đầu mối).
 * Remount bằng key mỗi lần mở.
 */
export default function GopPhieuThuModal({ open, onClose, loai, dsChon = [], onDone }) {
  const [theo, setTheo] = useState(dsChon.length ? "hoc_vien" : "dau_moi");
  const [dauMoi, setDauMoi] = useState(dsChon.find((r) => r.dau_moi)?.dau_moi);
  const [boChon, setBoChon] = useState([]); // id bỏ tick (mặc định tick hết)
  const [chiConThu, setChiConThu] = useState(true);
  const [soTien, setSoTien] = useState({}); // id -> số tiền sửa tay
  const [ht, setHt] = useState("tien_mat");
  const [tienMat, setTienMat] = useState(null);
  const [gvId, setGvId] = useState();
  const [daChonGv, setDaChonGv] = useState(false);
  const [tenNop, setTenNop] = useState("");
  const [noiDung, setNoiDung] = useState("Nộp học phí");
  const [inLuon, setInLuon] = useState(true);
  const [saving, setSaving] = useState(false);
  const { ds: dsGv } = useDsGiaoVien();

  const { data: dmRes, isFetching } = useQuery({
    queryKey: ["kt-gop-dau-moi", loai, dauMoi],
    queryFn: () => getKtDanhSach({ loai, tab: "cong_no", dau_moi: dauMoi, page: 1, limit: 500 }),
    enabled: open && theo === "dau_moi" && !!dauMoi,
    staleTime: 0,
  });
  const nguon = useMemo(() => (theo === "dau_moi" ? dmRes?.data || [] : dsChon).filter(conThu), [theo, dmRes, dsChon]);
  const tien = (r) => (chiConThu ? r.con_lai ?? 0 : soTien[r.id] ?? r.con_lai ?? 0);
  const chon = nguon.filter((r) => !boChon.includes(r.id) && tien(r) > 0);
  const tong = chon.reduce((t, r) => t + tien(r), 0);

  // Người nộp mặc định = giáo viên đầu mối (khi cả nhóm chung 1 đầu mối)
  const gvMacDinh = useMemo(() => {
    const ids = [...new Set(chon.map((r) => r.dau_moi_gv_id).filter(Boolean))];
    if (ids.length === 1) return dsGv.find((g) => g.id === ids[0]);
    const ten = theo === "dau_moi" ? dauMoi : [...new Set(chon.map((r) => r.dau_moi).filter(Boolean))].length === 1 ? chon[0]?.dau_moi : null;
    if (!ten || ten === DAU_MOI_MAC_DINH) return null;
    const k = dsGv.filter((g) => boDau(g.ho_ten) === boDau(ten));
    return k.length === 1 ? k[0] : null;
  }, [chon, dsGv, theo, dauMoi]);
  const gvNop = daChonGv ? dsGv.find((g) => g.id === gvId) : gvMacDinh;
  const nguoiNop = gvNop?.ho_ten || tenNop.trim() || "";

  const lap = async () => {
    if (!chon.length) return message.warning("Chưa có học viên nào để thu");
    if (ht === "ket_hop" && !(tienMat > 0 && tienMat < tong)) return message.warning("Kết hợp: nhập số tiền mặt (lớn hơn 0 và nhỏ hơn tổng thu)");
    setSaving(true);
    try {
      const r = await ktThuGop({
        items: chon.map((x) => ({ id: x.id, so_tien: tien(x) })),
        hinh_thuc: ht, tien_mat: ht === "ket_hop" ? tienMat : undefined,
        nguoi_nop: nguoiNop || undefined, nguoi_nop_gv_id: gvNop?.id, ghi_chu: noiDung.trim() || undefined,
      });
      const kq = r.data;
      message.success(`Đã lập phiếu thu gộp ${kq.so_phieu} — ${kq.so_hoc_vien} học viên, ${fmtTien(kq.tong)}`);
      if (inLuon) {
        inHtml(phieuThuGopHtml(kq, chon, {
          nguoi_nop: nguoiNop, noi_dung: noiDung.trim(),
          hinh_thuc: ht === "ket_hop" ? `Tiền mặt ${fmtTien(tienMat)}, chuyển khoản ${fmtTien(tong - tienMat)}` : HT.find((h) => h.key === ht).label,
        }));
      }
      onDone?.(kq);
    } catch (e) {
      message.error(errMsg(e, "Không lập được phiếu thu gộp"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(980px, 96vw)" style={{ top: 28 }} destroyOnHidden
      styles={{ container: { padding: 0, overflow: "hidden", borderRadius: 16 }, content: { padding: 0 }, body: { padding: 0 } }}>
      <div className="flex items-center gap-2.5 px-5 py-2.5 text-white" style={{ background: `linear-gradient(100deg, ${NAVY}, ${BLUE})` }}>
        <FaLayerGroup className="text-[20px]" />
        <span className="flex-1 text-[19px] font-bold">Gộp phiếu thu</span>
        <button type="button" onClick={onClose} aria-label="Đóng" className="text-[20px] text-white"><FaXmark /></button>
      </div>

      <div className="flex flex-col gap-3 bg-[#F5F9FF] p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
            <div className="mb-2 text-[14px] font-bold" style={{ color: NAVY }}>Thu gộp theo</div>
            <div className="flex gap-2">
              <Nut on={theo === "hoc_vien"} onClick={() => { setTheo("hoc_vien"); setBoChon([]); }} icon={<FaUsers />}>Học viên ({dsChon.length})</Nut>
              <Nut on={theo === "dau_moi"} onClick={() => { setTheo("dau_moi"); setBoChon([]); }} icon={<FaUserTie />}>Đầu mối</Nut>
            </div>
            {theo === "dau_moi" ? (
              <ChonDauMoi style={{ width: "100%", marginTop: 8 }} value={dauMoi} onChange={(v) => { setDauMoi(v); setBoChon([]); }} />
            ) : !dsChon.length && (
              <div className="mt-2 flex items-center gap-1.5 text-[13px] text-amber-700"><FaCircleInfo /> Tick học viên ở danh sách trước, hoặc chọn thu theo đầu mối</div>
            )}
          </div>
          <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
            <div className="mb-2 text-[14px] font-bold" style={{ color: NAVY }}>Hình thức thanh toán</div>
            <div className="flex gap-2">
              {HT.map((h) => <Nut key={h.key} on={ht === h.key} onClick={() => setHt(h.key)} icon={h.icon}>{h.label}</Nut>)}
            </div>
            {ht === "ket_hop" && (
              <div className="mt-2 flex items-center gap-2 text-[13.5px]">
                <span className="shrink-0">Tiền mặt:</span>
                <InputNumber min={0} max={tong} step={100000} value={tienMat} onChange={setTienMat} style={{ width: 160 }}
                  formatter={(v) => (v ? Number(v).toLocaleString("vi-VN") : "")} parser={(v) => String(v || "").replace(/[^\d]/g, "")} />
                <span className="text-slate-600">Chuyển khoản: <b>{fmtTien(Math.max(0, tong - (tienMat || 0)))}</b></span>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
          <div className="mb-2 flex items-center gap-3">
            <span className="flex-1 text-[14px] font-bold" style={{ color: NAVY }}>Danh sách học viên ({chon.length}/{nguon.length})</span>
            <Checkbox checked={chiConThu} onChange={(e) => setChiConThu(e.target.checked)}>Chỉ lấy số còn thu</Checkbox>
          </div>
          <Table size="small" rowKey="id" pagination={false} dataSource={nguon} scroll={{ y: 300, x: 760 }} loading={isFetching}
            locale={{ emptyText: theo === "dau_moi" && !dauMoi ? "Chọn đầu mối" : "Không có học viên còn nợ" }}
            rowSelection={{
              selectedRowKeys: nguon.filter((r) => !boChon.includes(r.id)).map((r) => r.id), columnWidth: 40,
              onChange: (keys) => setBoChon(nguon.filter((r) => !keys.includes(r.id)).map((r) => r.id)),
            }}
            columns={[
              { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 110 },
              { title: "Họ và tên", dataIndex: "ho_ten", ellipsis: true },
              { title: "Hạng", dataIndex: "hang", width: 60, align: "center" },
              { title: "Đầu mối", dataIndex: "dau_moi", width: 140, ellipsis: true },
              { title: "Còn thu", dataIndex: "con_lai", width: 115, align: "right", render: (v) => (v === null || v === undefined ? <span className="text-slate-400">Chưa có giá</span> : fmtTien(v)) },
              { title: "Số tiền thu", width: 140, align: "right",
                render: (_, r) => (chiConThu ? <b>{fmtTien(tien(r))}</b> : (
                  <InputNumber size="small" min={0} max={r.con_lai ?? undefined} step={100000} value={tien(r)} style={{ width: 125 }}
                    onChange={(v) => setSoTien((m) => ({ ...m, [r.id]: v || 0 }))}
                    formatter={(v) => (v ? Number(v).toLocaleString("vi-VN") : "")} parser={(v) => String(v || "").replace(/[^\d]/g, "")} />
                )) },
            ]} />
          {chiConThu && nguon.some((r) => r.con_lai === null || r.con_lai === undefined) && (
            <div className="mt-1.5 text-[12.5px] text-amber-700">Học viên chưa có giá không được tính — bỏ tick "Chỉ lấy số còn thu" để nhập tay.</div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
            <div className="mb-1.5 text-[14px] font-bold" style={{ color: NAVY }}>Người nộp</div>
            <Select showSearch allowClear placeholder="Chọn giáo viên nộp" style={{ width: "100%" }}
              value={gvNop?.id} onChange={(v) => { setGvId(v); setDaChonGv(true); }}
              optionFilterProp="label" options={dsGv.map((g) => ({ value: g.id, label: g.ho_ten }))} />
            {!gvNop && <Input className="!mt-2" placeholder="Hoặc nhập tên người nộp" value={tenNop} onChange={(e) => setTenNop(e.target.value)} />}
          </div>
          <div className="rounded-xl border bg-white p-3" style={{ borderColor: "#cfe0fb" }}>
            <div className="mb-1.5 text-[14px] font-bold" style={{ color: NAVY }}>Nội dung thu</div>
            <Input.TextArea rows={2} maxLength={300} value={noiDung} onChange={(e) => setNoiDung(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5" style={{ borderColor: "#bfe6cc", background: "#ecfbf1" }}>
          <span className="text-[15px] font-semibold text-slate-700">Tổng thu ({chon.length} học viên):</span>
          <span className="text-[24px] font-extrabold text-green-700">{fmtTien(tong)}</span>
          <span className="flex-1" />
          <Checkbox checked={inLuon} onChange={(e) => setInLuon(e.target.checked)}>In phiếu sau khi lập</Checkbox>
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-slate-300 bg-white px-5 font-semibold text-slate-700">Hủy</button>
          <button type="button" onClick={lap} disabled={saving || !chon.length}
            className="flex h-10 items-center gap-2 rounded-lg px-5 font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(180deg,#2fc46c,#148a3f)" }}>
            {saving ? <Spin size="small" /> : <FaFileInvoiceDollar />} Lập phiếu thu gộp
          </button>
        </div>
      </div>
    </Modal>
  );
}
