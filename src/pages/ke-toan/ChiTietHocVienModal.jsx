import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Empty, Modal, Spin, Table, Tooltip, message } from "antd";
import {
  FaUser, FaFileLines, FaCar, FaGraduationCap, FaCalendarDays, FaLayerGroup, FaUsers, FaIdCard, FaPhone, FaHouse,
  FaCoins, FaDatabase, FaPenToSquare, FaPrint, FaRotateLeft, FaXmark, FaWallet, FaCircleCheck, FaClock, FaHeartPulse,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { getKtChiTiet, getChiTietHoSo, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate, fmtTien, printHoSo, boDau, DAU_MOI_MAC_DINH, HoSoDetailModal } from "../tiep-sinh/tiepSinhShared";
import { useDsGiaoVien } from "../tiep-sinh/useDsGiaoVien";
import { AnhGv } from "../tiep-sinh/DauMoiGiaoVien";
import { HINH_THUC, tenKhoa } from "./phieuThu";
import HoanTacThuModal from "./HoanTacThuModal";

const NAVY = "#0a3a8c";
const BLUE = "#0b5ed7";
const CHUYEN_LABEL = {
  chuyen_hoc_phi_di: "Chuyển học phí đi",
  chuyen_hoc_phi_den: "Nhận học phí chuyển đến",
  chuyen_phi_kham_di: "Chuyển phí khám đi",
  chuyen_phi_kham_den: "Nhận phí khám chuyển đến",
  hoan_phi_kham: "Hoàn phí khám",
};
const LOAI_DM = { LK: "LK (Liên kết)", TT: "TT (Trung tâm)", CBNV: "CBNV" };

function Khung({ icon, title, children, className = "" }) {
  return (
    <div className={`overflow-hidden rounded-2xl border bg-white ${className}`} style={{ borderColor: "#cfe0fb" }}>
      <div className="flex items-center gap-2.5 px-4 py-2 text-[17px] font-bold" style={{ background: "#e6f0ff", color: NAVY }}>
        <span style={{ color: BLUE }}>{icon}</span>{title}
      </div>
      <div className="p-3.5">{children}</div>
    </div>
  );
}
const Tag = ({ children, mau = "blue" }) => {
  const m = { blue: ["#dbe9ff", NAVY], green: ["#dcfce7", "#15803d"], red: ["#fee2e2", "#b91c1c"], amber: ["#fef3c7", "#a16207"] }[mau];
  return <span className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[14px] font-bold" style={{ background: m[0], color: m[1] }}>{children}</span>;
};
function Dong({ icon, nhan, children, hep }) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-100 py-1.5 text-[14px] last:border-0">
      <span className="w-4 shrink-0 text-center" style={{ color: BLUE }}>{icon}</span>
      <span className={`${hep ? "w-[68px]" : "w-[118px]"} shrink-0 text-slate-600`}>{nhan}</span>
      <span className="min-w-0 flex-1 font-semibold text-slate-900">{children || <span className="font-normal text-slate-400">—</span>}</span>
    </div>
  );
}

/** Trạng thái đào tạo của học viên */
function trangThaiDaoTao(hs) {
  if (hs.trang_thai === "bo_hoc") return { label: "Bỏ học", mau: "red" };
  if (hs.khai_giang_at) return { label: "Đang đào tạo", mau: "green" };
  if (hs.lop_id) return { label: "Đã vào khóa", mau: "green" };
  return { label: "Chờ vào khóa", mau: "amber" };
}

/**
 * Chi tiết học viên – Thu học phí (Phòng Kế toán), theo mẫu:
 * thông tin học viên · thông tin đăng ký · giáo viên đầu mối · thông tin vào khóa · tổng công nợ · lịch sử thu · ghi chú.
 * onThu(hs): mở "Xác nhận thu phí" · Hoàn tác thu: bắt buộc lý do.
 */
export default function ChiTietHocVienModal({ id, open, onClose, onThu, onChanged }) {
  const qc = useQueryClient();
  const [inLoading, setInLoading] = useState(false);
  const [xemGoc, setXemGoc] = useState(false);
  const [hoanTac, setHoanTac] = useState(0);
  const { data, isLoading } = useQuery({ queryKey: ["kt-hoc-vien", id], queryFn: () => getKtChiTiet(id), enabled: open && !!id, staleTime: 0 });
  const hs = data?.data?.id === id ? data.data : null;
  const { ds: dsGv } = useDsGiaoVien();
  const gv = useMemo(() => {
    if (!hs) return null;
    if (hs.dau_moi_gv_id) return dsGv.find((g) => g.id === hs.dau_moi_gv_id) || null;
    if (!hs.dau_moi || hs.dau_moi === DAU_MOI_MAC_DINH) return null;
    const k = dsGv.filter((g) => boDau(g.ho_ten) === boDau(hs.dau_moi));
    return k.length === 1 ? k[0] : null;
  }, [hs, dsGv]);

  // Lịch sử thu = phiếu thu + chuyển học phí / phí khám giữa học viên
  const lichSu = hs
    ? [
        ...(hs.phieu_thu || []).map((p) => ({
          key: `p${p.id}`, ngay: p.created_at, so_phieu: p.so_phieu, hinh_thuc: HINH_THUC[p.hinh_thuc] || p.hinh_thuc, so_tien: p.so_tien,
          noi_dung: `Học phí ${tenKhoa(hs)}${p.nguoi_nop ? ` — người nộp: ${p.nguoi_nop}` : ""}${p.ghi_chu ? ` — ${p.ghi_chu}` : ""}`,
          nguoi: p.nguoi_thu, phieu: true,
        })),
        ...(hs.chuyen_tien || []).map((l) => ({
          key: `l${l.id}`, ngay: l.created_at, so_phieu: "—", hinh_thuc: CHUYEN_LABEL[l.hanh_dong] || l.hanh_dong, so_tien: l.so_tien,
          am: /_di$/.test(l.hanh_dong), noi_dung: `${l.noi_dung}${l.doi_tac_ten ? ` (${l.doi_tac_ten})` : ""}`, nguoi: l.nguoi,
        })),
      ].sort((a, b) => String(b.ngay).localeCompare(String(a.ngay)))
    : [];

  const inHoSo = async () => {
    setInLoading(true);
    try {
      const r = await getChiTietHoSo(id);
      printHoSo(r.data);
    } catch (e) {
      message.error(errMsg(e, "Không in được hồ sơ"));
    } finally {
      setInLoading(false);
    }
  };
  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["kt-hoc-vien", id] });
    qc.invalidateQueries({ queryKey: ["kt-hoan-tac", id] });
    onChanged?.();
  };

  const tt = hs ? trangThaiDaoTao(hs) : null;
  const tongPhaiThu = hs?.phai_thu ?? null;
  const thuDuoc = hs && hs.trang_thai_thu !== "da_thu" && hs.trang_thai !== "bo_hoc" && !!hs.con_lai;
  const tuoi = hs?.ngay_sinh ? dayjs().diff(dayjs(hs.ngay_sinh), "year") : null;
  const hangChu = hs?.loai_hinh ? hs.loai_hinh.replace(/^Hạng\s*/i, "").replace(/\s*-\s*/, " – ") : hs?.hang;
  const khoaVao = !!(hs?.lop_id || hs?.khai_giang_at);
  // Mở từ Phòng Kế toán (có onThu) mới được thu tiền / hoàn tác; mở từ màn Đào tạo chỉ xem
  const keToan = !!onThu;

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width="min(1280px, 96vw)" style={{ top: 20 }} destroyOnHidden
      styles={{ container: { padding: 0, overflow: "hidden", borderRadius: 18 }, content: { padding: 0 }, body: { padding: 0, maxHeight: "calc(100vh - 40px)", display: "flex", flexDirection: "column" } }}>
      <div className="flex items-center gap-3 px-6 py-3 text-white" style={{ background: `linear-gradient(100deg, ${NAVY}, ${BLUE} 60%, #2f86ff)` }}>
        <FaWallet className="text-[24px]" />
        <span className="text-[22px] font-bold">Chi tiết học viên – Thu học phí</span>
        <span className="mx-2 h-6 w-px bg-white/40" />
        <span className="flex-1 text-[16px] text-white/90">Phòng Kế toán</span>
        <button type="button" onClick={onClose} aria-label="Đóng" className="text-[22px] text-white"><FaXmark /></button>
      </div>

      {/* Thân cuộn bên trong (cao hơn màn hình vẫn xem được hết); thanh nút dính đáy */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F5F9FF] p-4">
        {isLoading || !hs ? (
          <div className="py-24 text-center"><Spin /></div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="grid gap-3.5 lg:grid-cols-[1.15fr_1fr_0.95fr]">
              {/* Thông tin học viên */}
              <Khung icon={<FaUser />} title="Thông tin học viên">
                <div className="flex gap-3.5">
                  {hs.anh_chan_dung ? (
                    <img src={hs.anh_chan_dung} alt={hs.ho_ten} className="h-[150px] w-[112px] shrink-0 rounded-xl object-cover object-top shadow" />
                  ) : (
                    <span className="flex h-[150px] w-[112px] shrink-0 items-center justify-center rounded-xl bg-blue-50 text-5xl text-blue-200"><FaUser /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[20px] font-bold leading-tight" style={{ color: NAVY }}>{hs.ho_ten}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Tag>{hs.ma_ho_so}</Tag>
                      <Tag mau={tt.mau}><FaCircleCheck /> {tt.label}</Tag>
                    </div>
                    <div className="mt-1.5">
                      <Dong hep icon={<FaCalendarDays />} nhan="Ngày sinh:">{fmtDate(hs.ngay_sinh)}{tuoi !== null && <span className="font-normal text-slate-500"> ({tuoi} tuổi)</span>}</Dong>
                      <Dong hep icon={<FaIdCard />} nhan="CCCD:">{hs.cccd && <span className="whitespace-nowrap">{hs.cccd}</span>}</Dong>
                      <Dong hep icon={<FaPhone />} nhan="SĐT:">{hs.dien_thoai && <span className="whitespace-nowrap">{hs.dien_thoai}</span>}</Dong>
                      <Dong hep icon={<FaHouse />} nhan="Địa chỉ:">{hs.dia_chi}</Dong>
                    </div>
                  </div>
                </div>
                <div className="mt-2 border-t border-slate-100 pt-1">
                  <Dong icon={<FaCar />} nhan="GPLX đã có:">
                    {hs.gplx_hang || hs.gplx_so
                      ? <span className="flex flex-wrap items-center gap-2"><Tag mau="green">{hs.gplx_hang || "?"}{hs.gplx_so ? ` – ${hs.gplx_so}` : ""}</Tag>{hs.gplx_ngay_cap && <span className="text-[13.5px] font-normal">Cấp: {fmtDate(hs.gplx_ngay_cap)}</span>}</span>
                      : "Chưa có"}
                  </Dong>
                  <Dong icon={<FaUsers />} nhan="Loại hình:"><Tag>{LOAI_DM[hs.loai_dau_moi] || LOAI_DM.TT}</Tag></Dong>
                </div>
              </Khung>

              {/* Thông tin đăng ký */}
              <Khung icon={<FaFileLines />} title="Thông tin đăng ký">
                <Dong icon={<FaCar />} nhan="Hạng đăng ký:">{hangChu && <Tag>{hangChu}</Tag>}</Dong>
                <Dong icon={<FaGraduationCap />} nhan="Khóa học:">{tenKhoa(hs)}</Dong>
                <Dong icon={<FaCalendarDays />} nhan="Ngày đăng ký:">{fmtDate(hs.thoi_gian_khai || hs.duyet_at)}</Dong>
                <Dong icon={<FaHeartPulse />} nhan="Hình thức ĐK:">{hs.kham_suc_khoe || "—"}</Dong>
                <Dong icon={<FaLayerGroup />} nhan="Loại hình:"><Tag>{LOAI_DM[hs.loai_dau_moi] || LOAI_DM.TT}</Tag></Dong>
                <Dong icon={<FaUsers />} nhan="CTV:">{hs.ctv}</Dong>
                <Dong icon={<FaClock />} nhan="Gửi kế toán:">{hs.nop_kt_at ? dayjs(hs.nop_kt_at).format("HH:mm DD/MM/YYYY") : "Tiếp sinh chưa gửi"}</Dong>
              </Khung>

              <div className="flex flex-col gap-3.5">
                {/* Giáo viên đầu mối */}
                <Khung icon={<FaUser />} title="Giáo viên đầu mối">
                  {hs.dau_moi && hs.dau_moi !== DAU_MOI_MAC_DINH ? (
                    <div className="flex gap-3">
                      {gv ? <AnhGv gv={gv} size={96} /> : <span className="flex h-[96px] w-[96px] shrink-0 items-center justify-center rounded-lg border bg-slate-50 text-3xl text-slate-300"><FaUser /></span>}
                      <div className="min-w-0 flex-1">
                        <div className="text-[18px] font-bold" style={{ color: NAVY }}>{gv?.ho_ten || hs.dau_moi}</div>
                        <Dong hep icon={<FaCalendarDays />} nhan="Ngày sinh:">{fmtDate(gv?.ngay_sinh)}</Dong>
                        <Dong hep icon={<FaPhone />} nhan="SĐT:">{gv?.dien_thoai && <span className="whitespace-nowrap">{gv.dien_thoai}</span>}</Dong>
                        <div className="mt-1"><Tag>{LOAI_DM[hs.loai_dau_moi] || "LK (Liên kết)"}</Tag></div>
                      </div>
                    </div>
                  ) : <div className="py-3 text-center text-slate-500">TT — học viên tự đăng ký tại trung tâm</div>}
                </Khung>
                {/* Thông tin vào khóa */}
                <Khung icon={<FaGraduationCap />} title="Thông tin vào khóa">
                  <div className="flex items-center gap-3 py-1">
                    <span className="w-[90px] text-slate-600">Trạng thái:</span>
                    <Tag mau={khoaVao ? "green" : "amber"}><FaCircleCheck /> {khoaVao ? "Đã vào khóa" : "Chưa vào khóa"}</Tag>
                  </div>
                </Khung>
              </div>
            </div>

            {/* Tổng công nợ */}
            <div className="grid items-center gap-3 rounded-2xl border px-5 py-3 md:grid-cols-[auto_1fr_1fr_1fr]" style={{ borderColor: "#bfe6cc", background: "#ecfbf1" }}>
              <span className="flex items-center gap-3 pr-4 text-[22px] font-bold md:border-r" style={{ color: "#14532d", borderColor: "#bfe6cc" }}>
                <FaCoins className="text-[30px] text-green-600" /> Tổng công nợ
              </span>
              <div className="text-center md:border-r" style={{ borderColor: "#bfe6cc" }}>
                <div className="text-[15px] font-semibold text-slate-700">Tổng phải thu:</div>
                <div className="text-[26px] font-extrabold text-slate-900">{tongPhaiThu === null ? "—" : fmtTien(tongPhaiThu)}</div>
              </div>
              <div className="text-center md:border-r" style={{ borderColor: "#bfe6cc" }}>
                <div className="text-[15px] font-semibold text-slate-700">Đã thu:</div>
                <div className="text-[26px] font-extrabold text-slate-900">{fmtTien(hs.da_thu || 0)}</div>
              </div>
              <div className="text-center">
                <div className="text-[15px] font-semibold text-red-700">Còn phải thu:</div>
                <span className="inline-block rounded-xl bg-red-100 px-4 text-[26px] font-extrabold text-red-600">
                  {hs.con_lai === null || hs.con_lai === undefined ? "—" : fmtTien(Math.max(0, hs.con_lai))}
                </span>
              </div>
            </div>

            {/* Lịch sử thu học phí */}
            <Khung icon={<FaDatabase />} title="Lịch sử thu học phí">
              <Table size="small" rowKey="key" pagination={lichSu.length > 6 ? { pageSize: 6, size: "small" } : false} bordered dataSource={lichSu} scroll={{ x: 980 }}
                components={{ header: { cell: (p) => <th {...p} style={{ ...p.style, background: "#eaf2ff", color: NAVY, fontWeight: 700, textAlign: "center" }} /> } }}
                locale={{ emptyText: <span className="italic text-slate-500">Chưa phát sinh thu</span> }}
                columns={[
                  { title: "#", width: 46, align: "center", render: (_, __, i) => i + 1 },
                  { title: "Ngày thu", dataIndex: "ngay", width: 140, align: "center", render: (v) => (v ? dayjs(v).format("HH:mm DD/MM/YYYY") : "—") },
                  { title: "Số phiếu thu", dataIndex: "so_phieu", width: 130, align: "center" },
                  { title: "Nội dung thu", dataIndex: "noi_dung", ellipsis: { showTitle: true } },
                  { title: "Số tiền", dataIndex: "so_tien", width: 130, align: "right",
                    render: (v, r) => (v === null || v === undefined ? "—" : <b className={r.am ? "text-red-600" : "text-green-700"}>{r.am ? "−" : ""}{fmtTien(v)}</b>) },
                  { title: "Hình thức", dataIndex: "hinh_thuc", width: 150 },
                  { title: "Người thu", dataIndex: "nguoi", width: 150, ellipsis: true, render: (v) => v || "—" },
                  { title: "Thao tác", width: 90, align: "center",
                    render: (_, r) => (keToan && r.phieu && !khoaVao ? (
                      <Tooltip title="Hoàn tác lần thu này (bắt buộc ghi lý do)">
                        <button type="button" onClick={() => setHoanTac((n) => n + 1)} className="text-[15px] text-red-600 hover:text-red-700" aria-label="Hoàn tác"><FaRotateLeft /></button>
                      </Tooltip>
                    ) : "—") },
                ]} />
            </Khung>

            {/* Ghi chú */}
            <Khung icon={<FaPenToSquare />} title="Ghi chú">
              <div className="relative min-h-[52px] rounded-xl border border-slate-200 px-3 py-2 pb-5 text-[14.5px] text-slate-800">
                {hs.ghi_chu_hs || <span className="italic text-slate-400">Không có ghi chú</span>}
                <span className="absolute bottom-1 right-2 text-[12px] text-slate-400">{(hs.ghi_chu_hs || "").length}/1000</span>
              </div>
            </Khung>
          </div>
        )}

      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-t bg-white px-4 py-3" style={{ borderColor: "#dbe7f8" }}>
          <button type="button" onClick={inHoSo} disabled={!hs || inLoading}
            className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-6 text-[16px] font-semibold disabled:opacity-50" style={{ borderColor: BLUE, color: BLUE }}>
            {inLoading ? <Spin size="small" /> : <FaPrint />} In hồ sơ
          </button>
          <button type="button" onClick={() => setXemGoc(true)} disabled={!hs}
            className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-6 text-[16px] font-semibold disabled:opacity-50" style={{ borderColor: BLUE, color: BLUE }}>
            <FaFileLines /> Xem hồ sơ gốc
          </button>
          <span className="flex-1" />
          {keToan && <button type="button" onClick={() => setHoanTac((n) => n + 1)} disabled={!hs?.phieu_thu?.length || khoaVao}
            className="flex h-11 items-center gap-2 rounded-xl border-2 border-red-500 bg-white px-6 text-[16px] font-bold text-red-600 disabled:opacity-45">
            <FaRotateLeft /> Hoàn tác thu
          </button>}
          <button type="button" onClick={onClose}
            className="flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-7 text-[16px] font-semibold text-slate-700">
            <FaXmark /> Đóng
          </button>
          {keToan && <button type="button" disabled={!thuDuoc} onClick={() => { onThu?.(hs); }}
            className="flex h-11 items-center gap-2 rounded-xl px-7 text-[16px] font-bold text-white transition hover:brightness-105 disabled:opacity-50"
            style={{ background: "linear-gradient(180deg, #2fc46c, #148a3f)" }}>
            <FaWallet /> Xác nhận thu học phí
          </button>}
      </div>

      {hs && (
        <HoanTacThuModal key={`ht${hoanTac}`} open={hoanTac > 0} hs={hs}
          onClose={() => setHoanTac(0)} onDone={() => { setHoanTac(0); lamMoi(); }} />
      )}
      <HoSoDetailModal id={hs?.id} open={xemGoc} onClose={() => setXemGoc(false)} />
    </Modal>
  );
}
