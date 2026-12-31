// Nghiệp vụ sau khi hồ sơ đã duyệt: chuyển học phí, chuyển hạng, chuyển phí khám sức khoẻ, bỏ học.
// Mọi thao tác đều ghi lịch sử ở cả 2 hồ sơ (xem "Chi tiết & lịch sử").
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Checkbox, Input, InputNumber, Modal, Radio, Select, Tooltip, message } from "antd";
import { SwapOutlined, SyncOutlined, HeartOutlined, StopOutlined, TagsOutlined } from "@ant-design/icons";
import {
  getDanhSachHoSo, getCauHinhTiepSinh, chuyenHocPhiHoSo, chuyenHangHoSo, chuyenPhiKhamHoSo, boHocHoSo, chietKhauHoSo, getLichSuChuyenHang, errMsg,
} from "../../apis/apiTiepSinh";
import { AnhMinhChungInput, XemMinhChung } from "./MinhChung";
import { LOAI_HINH_OPTIONS, KHAM_SK_TRUNG_TAM, tinhPhaiThu, giaHoSo, fmtTien, fmtDate, fmtDateTime } from "./tiepSinhShared";
import { ChietKhauModal } from "./ChietKhau";

const MONEY = {
  formatter: (v) => (v === undefined || v === null || v === "" ? "" : `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".")),
  parser: (v) => (v || "").replace(/[^\d]/g, ""),
};

/** Nghiệp vụ chỉ hiện khi hồ sơ đã duyệt (hoặc đã bỏ học — vẫn chuyển tiền được) */
export const coNghiepVu = (hs) => ["da_duyet", "da_in", "bo_hoc"].includes(hs?.trang_thai);

function useCfg() {
  const { data } = useQuery({ queryKey: ["tiep-sinh-cau-hinh"], queryFn: getCauHinhTiepSinh, staleTime: 60000 });
  return data?.data || {};
}

/** Chọn học viên nhận tiền (tìm theo tên / CCCD / mã hồ sơ) */
function ChonHocVien({ value, onChange, excludeId }) {
  const [q, setQ] = useState("");
  const [debQ, setDebQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, isFetching } = useQuery({
    queryKey: ["tiep-sinh-chon-hv", debQ],
    queryFn: () => getDanhSachHoSo({ search: debQ || undefined, page: 1, limit: 20 }),
    staleTime: 10000,
  });
  const options = (data?.data || [])
    .filter((r) => r.id !== excludeId && r.trang_thai !== "bo_hoc")
    .map((r) => ({
      value: r.id,
      label: (
        <span>
          <b>{r.ho_ten}</b> <span className="text-slate-500">· {r.ma_ho_so} · {r.cccd || "chưa có CCCD"} · {r.loai_hinh || r.hang || ""}</span>
        </span>
      ),
    }));
  return (
    <Select
      showSearch
      allowClear
      className="w-full"
      placeholder="Gõ tên, CCCD hoặc mã hồ sơ của học viên nhận"
      filterOption={false}
      onSearch={setQ}
      loading={isFetching}
      value={value}
      onChange={onChange}
      options={options}
      notFoundContent={isFetching ? "Đang tìm..." : "Không tìm thấy"}
    />
  );
}

const Field = ({ label, children }) => (
  <div className="mb-3">
    <div className="mb-1 text-[13px] font-medium text-slate-600">{label}</div>
    {children}
  </div>
);

function TomTat({ hs }) {
  return (
    <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <b>{hs.ho_ten}</b> · {hs.ma_ho_so} · {hs.cccd} · {hs.loai_hinh || hs.hang}
      {hs.ngay_sinh ? ` · ${fmtDate(hs.ngay_sinh)}` : ""}
    </div>
  );
}

// ─── 8. Chuyển toàn bộ học phí ─────────────────────────────
function ChuyenHocPhiModal({ hs, open, onClose, onDone }) {
  const cfg = useCfg();
  const [den, setDen] = useState();
  const [soTien, setSoTien] = useState(null);
  const [ghiChu, setGhiChu] = useState("");
  const [loading, setLoading] = useState(false);
  const hocPhi = (() => { const t = tinhPhaiThu(hs, cfg); return t?.hocPhiKt !== undefined ? t.hocPhiKt : t?.hocPhi ?? null; })();
  useEffect(() => {
    if (open) {
      setDen(undefined);
      setGhiChu("");
      setSoTien(hocPhi);
    }
  }, [open, hocPhi]);
  const ok = async () => {
    setLoading(true);
    try {
      const r = await chuyenHocPhiHoSo(hs.id, { den_id: den, so_tien: soTien, ghi_chu: ghiChu });
      message.success(`Đã chuyển ${fmtTien(r.data.so_tien)} học phí sang ${r.data.to?.ho_ten}`);
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} title="Chuyển toàn bộ học phí sang học viên khác" okText="Chuyển học phí"
      onOk={ok} okButtonProps={{ loading, disabled: !den || !soTien }} destroyOnHidden>
      <TomTat hs={hs} />
      <Field label="Học viên nhận">
        <ChonHocVien value={den} onChange={setDen} excludeId={hs.id} />
      </Field>
      <Field label="Số tiền chuyển (mặc định = học phí theo bảng giá)">
        <InputNumber {...MONEY} min={0} step={100000} className="!w-full" suffix="đ" value={soTien} onChange={setSoTien} />
      </Field>
      <Field label="Ghi chú">
        <Input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: nhường suất cho em trai" />
      </Field>
      <Alert type="info" showIcon message="Số tiền này được trừ vào phần phải thu của học viên nhận. Lịch sử được ghi ở cả 2 hồ sơ." />
    </Modal>
  );
}

// ─── 9. Chuyển hạng ─────────────────────────────
const KT_XU_LY = { khong: "Không phát sinh chi phí", thu_them: "Đã thu thêm", hoan: "Đã hoàn tiền" };

/** Lịch sử các lần chuyển hạng của HV (kèm ảnh minh chứng, trạng thái kế toán duyệt) */
function LichSuChuyenHang({ hs, open }) {
  const { data } = useQuery({ queryKey: ["tiep-sinh-ls-chuyen-hang", hs.id], queryFn: () => getLichSuChuyenHang(hs.id), enabled: open, staleTime: 0 });
  const ds = data?.data || [];
  if (!ds.length) return null;
  return (
    <div className="mb-3">
      <div className="mb-1 text-[13px] font-medium text-slate-600">Lịch sử chuyển hạng</div>
      <div className="max-h-[180px] overflow-y-auto rounded-lg border border-slate-200">
        {ds.map((x) => (
          <div key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 px-3 py-1.5 text-[12.5px] last:border-b-0">
            <span className="text-slate-500">{fmtDateTime(x.created_at)}</span>
            <span>{x.tu_loai_hinh} → <b className="text-violet-700">{x.den_loai_hinh}</b></span>
            <span className="text-slate-500">{x.nguoi_gui}</span>
            {x.trang_thai === "da_duyet"
              ? <span className="rounded bg-blue-50 px-1.5 text-blue-700">KT đã duyệt{x.kt_xu_ly && x.kt_xu_ly !== "khong" ? ` · ${KT_XU_LY[x.kt_xu_ly]} ${fmtTien(x.kt_so_tien)}` : ""}</span>
              : x.trang_thai === "thay_the"
                ? <span className="rounded bg-slate-100 px-1.5 text-slate-500">Đã thay bằng lần chuyển sau</span>
                : <span className="rounded bg-orange-50 px-1.5 text-orange-700">Chờ kế toán duyệt</span>}
            <span className="ml-auto"><XemMinhChung ycId={x.id} soAnh={x.so_anh} /></span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChuyenHangModal({ hs, open, onClose, onDone }) {
  const cfg = useCfg();
  const [moi, setMoi] = useState();
  const [ghiChu, setGhiChu] = useState("");
  const [anh, setAnh] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (open) {
      setMoi(undefined);
      setGhiChu("");
      setAnh([]);
    }
  }, [open]);
  // so sánh phải thu bên kế toán (ô tô: học phí theo mã) — giống cách BE tính thu thêm / hoàn
  const cu = tinhPhaiThu(hs, cfg)?.tongKt ?? null;
  const sau = moi ? tinhPhaiThu({ ...hs, loai_hinh: moi, tong_thu: null }, cfg)?.tongKt ?? null : null;
  const chenh = cu !== null && sau !== null ? sau - cu : null;
  const ok = async () => {
    setLoading(true);
    try {
      const r = await chuyenHangHoSo(hs.id, { loai_hinh: moi, ghi_chu: ghiChu, anh_minh_chung: anh });
      const kt = r?.data?.cho_ke_toan
        ? " · Đã gửi kế toán chờ thu thêm / hoàn tiền — HV chưa hiện ở danh sách Đào tạo cho tới khi kế toán duyệt"
        : " · Đã báo kế toán (không phát sinh chi phí)";
      message.success(`Đã chuyển hạng sang ${moi} — cần in lại hồ sơ theo hạng mới${kt}`, 7);
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} title="Chuyển hạng đào tạo" okText="Chuyển hạng" width={620}
      onOk={ok} okButtonProps={{ loading, disabled: !moi || !anh.length }} destroyOnHidden>
      <TomTat hs={hs} />
      <LichSuChuyenHang hs={hs} open={open} />
      <Field label="Chuyển sang">
        <Select className="w-full" placeholder="Chọn loại hình mới" value={moi} onChange={setMoi}
          options={LOAI_HINH_OPTIONS.filter((o) => o.value !== hs.loai_hinh)} />
      </Field>
      {moi && (
        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Phải thu cũ</div><b>{fmtTien(cu) || "—"}</b></div>
          <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Phải thu mới</div><b>{fmtTien(sau) || "—"}</b></div>
          <div className={`rounded-lg p-2 ${chenh < 0 ? "bg-green-50 text-green-700" : chenh > 0 ? "bg-orange-50 text-orange-700" : "bg-slate-50"}`}>
            <div>{chenh < 0 ? "Dư tiền (hoàn HV)" : chenh > 0 ? "Thu thêm" : "Chênh lệch"}</div>
            <b>{chenh === null ? "Chưa có giá" : fmtTien(Math.abs(chenh))}</b>
          </div>
        </div>
      )}
      <Field label="Ghi chú">
        <Input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: HV xin đổi sang học xe côn tay" />
      </Field>
      <Field label={<span>Ảnh minh chứng <span className="text-red-500">*</span> <span className="font-normal text-slate-400">(ảnh chụp màn hình tin nhắn, đơn xin chuyển hạng... để lưu tư liệu)</span></span>}>
        <AnhMinhChungInput value={anh} onChange={setAnh} active={open} />
      </Field>
      {moi && chenh !== null && (
        chenh === 0 ? (
          <Alert className="!mb-2" type="info" showIcon message="Không phát sinh chi phí — hệ thống gửi thông báo để kế toán bấm duyệt." />
        ) : (
          <Alert className="!mb-2" type="warning" showIcon
            message={`Chênh giá — gửi kế toán chờ ${chenh > 0 ? "thu thêm" : "hoàn trả"} ${fmtTien(Math.abs(chenh))}.`}
            description="Học viên chỉ hiện ở danh sách Phòng Đào tạo sau khi kế toán xử lý xong và bấm duyệt." />
        )
      )}
      {hs.trang_thai === "da_in" && (
        <Alert type="warning" showIcon message="Hồ sơ đã in — sau khi chuyển hạng, hồ sơ về trạng thái Đã duyệt để in lại bộ hồ sơ theo hạng mới." />
      )}
    </Modal>
  );
}

// ─── 10. Phí khám sức khoẻ ─────────────────────────────
function ChuyenPhiKhamModal({ hs, open, onClose, onDone }) {
  const cfg = useCfg();
  const [hinhThuc, setHinhThuc] = useState("chuyen");
  const [den, setDen] = useState();
  const [ghiChu, setGhiChu] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (open) {
      setHinhThuc("chuyen");
      setDen(undefined);
      setGhiChu("");
    }
  }, [open]);
  const ok = async () => {
    setLoading(true);
    try {
      await chuyenPhiKhamHoSo(hs.id, { hinh_thuc: hinhThuc, den_id: den, ghi_chu: ghiChu });
      message.success(hinhThuc === "hoan" ? "Đã ghi nhận hoàn phí khám" : "Đã chuyển phí khám sức khoẻ");
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} title="Chuyển / hoàn phí khám sức khoẻ" okText="Xác nhận"
      onOk={ok} okButtonProps={{ loading, disabled: hinhThuc === "chuyen" && !den }} destroyOnHidden>
      <TomTat hs={hs} />
      <Alert className="!mb-3" type="info" showIcon
        message={`Học viên đã tự khám sức khoẻ — phí khám ${fmtTien(Number(giaHoSo(cfg, hs).phi_kham_suc_khoe) || 0)} đã đóng sẽ được hoàn lại hoặc chuyển cho học viên khác. Hồ sơ này chuyển sang "Tự khám - tự nộp".`} />
      <Field label="Xử lý tiền dư">
        <Radio.Group value={hinhThuc} onChange={(e) => setHinhThuc(e.target.value)}
          options={[{ value: "chuyen", label: "Chuyển sang học viên khác" }, { value: "hoan", label: "Hoàn tiền cho học viên" }]} />
      </Field>
      {hinhThuc === "chuyen" && (
        <Field label="Học viên nhận">
          <ChonHocVien value={den} onChange={setDen} excludeId={hs.id} />
        </Field>
      )}
      <Field label="Ghi chú">
        <Input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
      </Field>
    </Modal>
  );
}

// ─── 11. Bỏ học ─────────────────────────────
function BoHocModal({ hs, open, onClose, onDone }) {
  const [lyDo, setLyDo] = useState("");
  const [vaoKhoa, setVaoKhoa] = useState(false);
  const [xuLy, setXuLy] = useState("giu");
  const [den, setDen] = useState(); // giữ lại -> HV nhận học phí (kế toán duyệt & xác nhận chuyển)
  const [loading, setLoading] = useState(false);
  const khoa = hs.khoa_da_vao;
  useEffect(() => {
    if (open) {
      setLyDo("");
      setVaoKhoa(!!khoa);
      setXuLy("giu");
      setDen(undefined);
    }
  }, [open, khoa]);
  const canChonHv = !vaoKhoa && xuLy === "giu";
  const ok = async () => {
    setLoading(true);
    try {
      await boHocHoSo(hs.id, { ly_do: lyDo, da_vao_khoa: vaoKhoa, xu_ly_tien: xuLy, den_id: canChonHv ? den : undefined });
      message.success(canChonHv ? "Đã chuyển học viên sang bỏ học — gửi kế toán (Nộp KT) để duyệt chuyển học phí" : "Đã chuyển học viên sang bỏ học");
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} title="Cho học viên bỏ học" okText="Xác nhận bỏ học"
      onOk={ok} okButtonProps={{ danger: true, loading, disabled: !lyDo.trim() || (canChonHv && !den) }} destroyOnHidden>
      <TomTat hs={hs} />
      <Field label="Lý do bỏ học">
        <Input.TextArea rows={2} value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
      </Field>
      <Checkbox className="!mb-3" checked={vaoKhoa} disabled={!!khoa} onChange={(e) => setVaoKhoa(e.target.checked)}>
        Học viên đã vào khoá {khoa ? <b>({khoa} — theo danh sách học viên)</b> : ""}
      </Checkbox>
      {vaoKhoa ? (
        <Alert type="warning" showIcon message="Đã vào khoá: không hoàn học phí — chỉ trả lại giấy khám sức khoẻ cho học viên." />
      ) : (
        <Field label="Chưa vào khoá — xử lý tiền đã đóng">
          <Radio.Group value={xuLy} onChange={(e) => setXuLy(e.target.value)}
            options={[{ value: "giu", label: "Giữ lại để chuyển cho HV khác" }, { value: "hoan", label: "Hoàn tiền cho học viên" }]} />
        </Field>
      )}
      {canChonHv && (
        <>
          <Field label="Chuyển học phí cho học viên">
            <ChonHocVien value={den} onChange={setDen} excludeId={hs.id} />
          </Field>
          <Alert type="info" showIcon message="Gửi kế toán (Nộp KT) để duyệt bỏ học — kế toán xác nhận thì học phí mới được chuyển sang học viên này. Học viên bỏ học không hiện ở danh sách vào khoá." />
        </>
      )}
    </Modal>
  );
}

const NUT = [
  { key: "chiet_khau", label: "Chiết khấu", icon: <TagsOutlined />, color: "#a21caf", bg: "#fdf0fd", border: "#f0c8f2" },
  { key: "hang", label: "Chuyển hạng", icon: <SyncOutlined />, color: "#7c3aed", bg: "#f3edff", border: "#d9c8fb" },
  { key: "kham", label: "Chuyển phí khám sức khỏe", icon: <HeartOutlined />, color: "#15803d", bg: "#e9f8ee", border: "#bfe8cc" },
  { key: "bo_hoc", label: "Bỏ học", icon: <StopOutlined />, color: "#ea580c", bg: "#fff1e6", border: "#fcd2b0" },
];

/** 4 nút nghiệp vụ + hộp thoại. Chỉ hiển thị với hồ sơ đã duyệt. */
export function NghiepVuButtons({ hs, className = "" }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(null);
  if (!coNghiepVu(hs)) return null;
  const daChuyenHocPhi = (hs.lich_su || []).some((l) => l.hanh_dong === "chuyen_hoc_phi_di");
  const boHoc = hs.trang_thai === "bo_hoc";
  const camLy = {
    hoc_phi: daChuyenHocPhi ? "Học phí đã được chuyển trước đó" : hs.khoa_da_vao ? `Đã vào khoá ${hs.khoa_da_vao}` : null,
    // Chuyển hạng: mở cho tới khi HV được xếp vào khoá (lớp) bên Đào tạo — kế toán đã thu vẫn chuyển được (gửi KT thu thêm / hoàn)
    hang: boHoc ? "Học viên đã bỏ học"
      : hs.lop_id || hs.khai_giang_at ? "Học viên đã được xếp vào khoá học bên Đào tạo — không chuyển hạng được"
      : null,
    // Kế toán đã thu vẫn chuyển được — chỉ khoá khi đã vào khoá học
    kham: hs.lop_id || hs.khai_giang_at ? "Học viên đã vào khoá học — không chuyển phí khám được" : hs.khoa_da_vao ? `Đã vào khoá ${hs.khoa_da_vao}` : hs.kham_suc_khoe !== KHAM_SK_TRUNG_TAM ? "Học viên không đóng phí khám tại trung tâm" : null,
    bo_hoc: boHoc ? "Học viên đã bỏ học" : null,
    chiet_khau: boHoc ? "Học viên đã bỏ học" : hs.khai_giang_at ? "Học viên đã vào khoá học (đã khai giảng)" : null,
  };
  const done = () => {
    setOpen(null);
    qc.invalidateQueries({ queryKey: ["tiep-sinh-ho-so"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-list"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-thong-ke"] });
    qc.invalidateQueries({ queryKey: ["kt-chuyen-hang"] });
    qc.invalidateQueries({ queryKey: ["tiep-sinh-ls-chuyen-hang"] });
  };
  const props = (k) => ({ hs, open: open === k, onClose: () => setOpen(null), onDone: done });
  return (
    <>
      <div className={`grid grid-cols-4 gap-2 ${className}`}>
        {NUT.map((n) => (
          <Tooltip key={n.key} title={camLy[n.key] || n.label}>
            <button type="button" disabled={!!camLy[n.key]} onClick={() => setOpen(n.key)}
              className="flex h-full min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1 text-center text-[12.5px] font-semibold leading-tight transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
              style={{ color: n.color, background: n.bg, borderColor: n.border }}>
              <span className="text-[19px]">{n.icon}</span>
              {n.label}
            </button>
          </Tooltip>
        ))}
      </div>
      <ChuyenHocPhiModal {...props("hoc_phi")} />
      <ChuyenHangModal {...props("hang")} />
      <ChuyenPhiKhamModal {...props("kham")} />
      <BoHocModal {...props("bo_hoc")} />
      <ChietKhauModal {...props("chiet_khau")} save={chietKhauHoSo} />
    </>
  );
}
