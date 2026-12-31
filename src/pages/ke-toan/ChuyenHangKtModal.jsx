// Kế toán duyệt chuyển hạng do Tiếp sinh gửi lên:
//  - không chênh giá: chỉ thông báo, bấm Duyệt;
//  - chênh giá: thu thêm (lập phiếu thu) / hoàn tiền (lập phiếu hoàn) rồi duyệt -> HV mới hiện ở danh sách Phòng Đào tạo.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Empty, Input, Modal, Radio, Segmented, Spin, Table, Tag, Tooltip, message } from "antd";
import LichSuHocVienModal, { BangLichSuXuLy } from "./LichSuXuLy";
import { FaArrowRight, FaCheck } from "react-icons/fa6";
import { getKtChuyenHang, ktDuyetChuyenHang, errMsg } from "../../apis/apiTiepSinh";
import { fmtDateTime, fmtTien } from "../tiep-sinh/tiepSinhShared";
import { XemMinhChung } from "../tiep-sinh/MinhChung";

const XU_LY = { khong: "Không phát sinh chi phí", thu_them: "Đã thu thêm", hoan: "Đã hoàn tiền" };

/** Việc kế toán cần làm với 1 yêu cầu */
function canLam(r) {
  if (!r.chan) return { loai: "khong", text: "Không phát sinh chi phí — chỉ cần duyệt", mau: "default" };
  if (!r.nop_kt_at && r.phai_thu === null) return { loai: "khong", text: "Chưa gửi kế toán — duyệt, thu theo giá mới khi gửi", mau: "blue" };
  if (r.thu_them > 0) return { loai: "thu_them", text: `Thu thêm ${fmtTien(r.thu_them)}`, mau: "orange" };
  if (r.hoan > 0) return { loai: "hoan", text: `Hoàn trả ${fmtTien(r.hoan)}`, mau: "green" };
  return { loai: "khong", text: "Đã khớp số tiền — chỉ cần duyệt", mau: "default" };
}

function DuyetModal({ r, onClose, onDone }) {
  const [hinhThuc, setHinhThuc] = useState("tien_mat");
  const [ghiChu, setGhiChu] = useState("");
  const [saving, setSaving] = useState(false);
  const viec = canLam(r);
  const ok = async () => {
    setSaving(true);
    try {
      await ktDuyetChuyenHang(r.id, { hinh_thuc: hinhThuc, ghi_chu: ghiChu });
      message.success(viec.loai === "thu_them" ? `Đã thu thêm ${fmtTien(r.thu_them)} và duyệt chuyển hạng`
        : viec.loai === "hoan" ? `Đã ghi nhận hoàn ${fmtTien(r.hoan)} và duyệt chuyển hạng` : "Đã duyệt chuyển hạng");
      onDone();
    } catch (e) {
      message.error(errMsg(e, "Duyệt thất bại"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open onCancel={onClose} onOk={ok} confirmLoading={saving} destroyOnHidden width={520}
      title={`Duyệt chuyển hạng — ${r.ho_ten}`}
      okText={viec.loai === "thu_them" ? `Thu ${fmtTien(r.thu_them)} & duyệt` : viec.loai === "hoan" ? `Đã hoàn ${fmtTien(r.hoan)} & duyệt` : "Duyệt"}>
      <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
        <b>{r.ho_ten}</b> · {r.ma_ho_so} · {r.cccd}
        <div className="mt-1 flex items-center gap-2"><span>{r.tu_loai_hinh}</span><FaArrowRight className="text-slate-400" /><b className="text-violet-700">{r.den_loai_hinh}</b></div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-slate-500">
          Tiếp sinh gửi: {r.nguoi_gui || "—"} · {fmtDateTime(r.created_at)}{r.ghi_chu ? ` · ${r.ghi_chu}` : ""}
          <XemMinhChung ycId={r.id} soAnh={r.so_anh} />
        </div>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Phải thu mới</div><b>{fmtTien(r.phai_thu) || "—"}</b></div>
        <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Đã thu</div><b>{fmtTien(r.da_thu) || "0 đ"}</b></div>
        <div className={`rounded-lg p-2 ${viec.loai === "thu_them" ? "bg-orange-50 text-orange-700" : viec.loai === "hoan" ? "bg-green-50 text-green-700" : "bg-slate-50"}`}>
          <div>{viec.loai === "thu_them" ? "Thu thêm" : viec.loai === "hoan" ? "Hoàn trả" : "Chênh lệch"}</div>
          <b>{fmtTien(viec.loai === "thu_them" ? r.thu_them : viec.loai === "hoan" ? r.hoan : 0) || "0 đ"}</b>
        </div>
      </div>
      {viec.loai !== "khong" && (
        <div className="mb-3">
          <div className="mb-1 text-[13px] font-medium text-slate-600">{viec.loai === "thu_them" ? "Hình thức thu" : "Hình thức hoàn"}</div>
          <Radio.Group value={hinhThuc} onChange={(e) => setHinhThuc(e.target.value)}
            options={[{ value: "tien_mat", label: "Tiền mặt" }, { value: "chuyen_khoan", label: "Chuyển khoản" }]} />
        </div>
      )}
      <div className="mb-1 text-[13px] font-medium text-slate-600">Ghi chú</div>
      <Input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
      <div className="mt-3 text-[12.5px] text-slate-500">
        {viec.loai === "thu_them" ? "Lập phiếu thu số tiền thu thêm (in lại được ở chi tiết học viên). "
          : viec.loai === "hoan" ? "Ghi phiếu hoàn (số âm) trừ vào số đã thu. " : ""}
        Duyệt xong, học viên hiện ở danh sách Phòng Đào tạo để xếp lớp.
      </div>
    </Modal>
  );
}

export default function ChuyenHangKtModal({ open, onClose, loai }) {
  const qc = useQueryClient();
  const [tt, setTt] = useState("cho_duyet");
  const [man, setMan] = useState("duyet"); // duyet: duyệt chuyển hạng · lich_su: lịch sử chuyển/bỏ học
  const [hvId, setHvId] = useState(null);
  const [duyet, setDuyet] = useState(null);
  const { data, isFetching } = useQuery({
    queryKey: ["kt-chuyen-hang", tt, loai], queryFn: () => getKtChuyenHang({ trang_thai: tt, loai }), enabled: open, staleTime: 0,
  });
  const kq = data?.data || {};
  const rows = kq.data || [];
  const xong = () => {
    setDuyet(null);
    qc.invalidateQueries({ queryKey: ["kt-chuyen-hang"] });
    qc.invalidateQueries({ queryKey: ["kt-danh-sach"] });
    qc.invalidateQueries({ queryKey: ["kt-thong-ke"] });
    qc.invalidateQueries({ queryKey: ["kt-hoc-vien"] });
  };
  const columns = [
    { title: "Thời gian gửi", dataIndex: "created_at", width: 140, render: (v) => fmtDateTime(v) },
    { title: "Học viên", width: 210, render: (_, r) => <div><button type="button" title="Xem lịch sử xử lý" onClick={() => setHvId(r.ho_so_id)} className="text-left font-bold text-[#0b5ed7] hover:underline">{r.ho_ten}</button><div className="text-[12px] text-slate-500">{r.ma_ho_so} · {r.cccd}</div></div> },
    {
      title: "Chuyển hạng", width: 260,
      render: (_, r) => <span className="inline-flex flex-wrap items-center gap-1.5">{r.tu_loai_hinh} <FaArrowRight className="text-slate-400" /> <b className="text-violet-700">{r.den_loai_hinh}</b></span>,
    },
    { title: "Phải thu cũ → mới", width: 180, align: "right", render: (_, r) => <span className="whitespace-nowrap">{fmtTien(r.phai_thu_cu) || "—"} → <b>{fmtTien(r.phai_thu)}</b></span> },
    { title: "Đã thu", dataIndex: "da_thu", width: 110, align: "right", render: (v) => fmtTien(v) || "0 đ" },
    {
      title: tt === "da_duyet" ? "Kế toán xử lý" : "Cần làm", width: 210,
      render: (_, r) => {
        if (r.trang_thai === "da_duyet") {
          return (
            <Tooltip title={`${r.kt_nguoi || ""} · ${fmtDateTime(r.kt_at)}${r.kt_ghi_chu ? ` · ${r.kt_ghi_chu}` : ""}`}>
              <Tag color="blue">{XU_LY[r.kt_xu_ly] || "Đã duyệt"}{r.kt_so_tien ? ` ${fmtTien(r.kt_so_tien)}` : ""}</Tag>
            </Tooltip>
          );
        }
        if (r.trang_thai === "thay_the") return <Tag>Đã thay bằng lần chuyển sau</Tag>;
        const v = canLam(r);
        return <Tag color={v.mau}>{v.text}</Tag>;
      },
    },
    { title: "Người gửi", dataIndex: "nguoi_gui", width: 140, ellipsis: true, render: (v, r) => <Tooltip title={r.ghi_chu}>{v || "—"}</Tooltip> },
    { title: "Minh chứng", width: 110, align: "center", render: (_, r) => <XemMinhChung ycId={r.id} soAnh={r.so_anh} /> },
    {
      title: "", width: 96, align: "center", fixed: "right",
      render: (_, r) => r.trang_thai === "cho_duyet" && (
        <button type="button" onClick={() => setDuyet(r)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-[13px] font-semibold text-white hover:bg-violet-700">
          <FaCheck /> Duyệt
        </button>
      ),
    },
  ];
  return (
    <Modal open={open} onCancel={onClose} footer={null} width="min(1400px, 96vw)" centered destroyOnHidden
      afterOpenChange={(o) => !o && setMan("duyet")}
      title={<span>Chuyển/Bỏ học {kq.cho_duyet ? <Tag color="purple" className="!ml-2">{kq.cho_duyet} chuyển hạng chờ duyệt</Tag> : null}</span>}>
      <Segmented className="!mb-3" value={man} onChange={setMan}
        options={[{ value: "duyet", label: `Duyệt chuyển hạng${kq.cho_duyet ? ` (${kq.cho_duyet})` : ""}` }, { value: "lich_su", label: "Lịch sử chuyển / bỏ học (ô tô + mô tô)" }]} />
      {man === "lich_su" ? <BangLichSuXuLy loai={loai} /> : (<>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented value={tt} onChange={setTt} options={[{ value: "cho_duyet", label: "Chờ duyệt" }, { value: "da_duyet", label: "Đã duyệt" }, { value: "tat_ca", label: "Tất cả" }]} />
        <span className="text-[13px] text-slate-500">
          Chênh giá: thu thêm / hoàn tiền rồi duyệt — học viên mới hiện ở danh sách Phòng Đào tạo. Cùng giá: chỉ cần bấm duyệt.
        </span>
      </div>
      <Spin spinning={isFetching}>
        <Table rowKey="id" size="small" dataSource={rows} columns={columns} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 1460 }}
          rowClassName={(r) => (r.trang_thai === "cho_duyet" && r.chan ? "[&>td]:!bg-orange-50/60" : "")}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tt === "cho_duyet" ? "Không có yêu cầu chuyển hạng nào chờ duyệt" : "Chưa có dữ liệu"} /> }} />
      </Spin>
      </>)}
      <LichSuHocVienModal hoSoId={hvId} open={!!hvId} onClose={() => setHvId(null)} />
      {duyet && <DuyetModal r={duyet} onClose={() => setDuyet(null)} onDone={xong} />}
    </Modal>
  );
}
