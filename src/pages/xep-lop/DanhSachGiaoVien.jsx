import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Empty, Input, Modal, Progress, Select, Table, Tooltip, Upload, message } from "antd";
import {
  FaChalkboardUser, FaRegCalendarDays, FaUsers, FaCarSide, FaCircleQuestion, FaTriangleExclamation, FaCircleXmark, FaMagnifyingGlass,
  FaFileImport, FaFileCode, FaArrowsRotate, FaIdCard, FaPhone, FaHouse, FaUserGraduate, FaAward, FaUser, FaUserPlus, FaPen,
} from "react-icons/fa6";
import dayjs from "dayjs";
import { getGiaoVien, anhGiaoVienUrl, nhapXmlGiaoVien, errMsg } from "../../apis/apiTiepSinh";
import { WEEKDAYS, fmtDate, useNow } from "../tiep-sinh/tiepSinhShared";
import { C, SHADOW, HEAD, TABLE_HEAD } from "./xepLopShared";
import GiaoVienModal from "./GiaoVienModal";

const LOAI = {
  oto: { label: "GV ô tô", color: C.primary },
  moto: { label: "GV mô tô", color: "#E8730C" },
  ly_thuyet: { label: "GV lý thuyết", color: C.purple },
  khac: { label: "Chưa phân loại", color: C.sub },
};
// "Loại: GV thực hành ô tô - NDĐT: Lý thuyết và Thực hành" -> "Lý thuyết và Thực hành"
const noiDungDt = (v) => (String(v || "").split("NDĐT:")[1] || "").trim() || "—";

function hanGplx(v, sapNgay = 90) {
  if (!v) return { text: "—", bg: "transparent", color: C.sub };
  const con = dayjs(v).diff(dayjs().startOf("day"), "day");
  if (con < 0) return { text: `${fmtDate(v)} · hết hạn`, bg: "#FDE4E4", color: C.danger };
  if (con < sapNgay) return { text: `${fmtDate(v)} · còn ${con} ngày`, bg: "#FFF1DC", color: "#D97706" };
  return { text: fmtDate(v), bg: "transparent", color: C.title };
}

function StatCard({ icon, label, value, color, bg, on, onClick, sub }) {
  return (
    <button type="button" onClick={onClick}
      className="relative flex h-[88px] items-center gap-4 overflow-hidden rounded-2xl border-2 px-4 text-left transition hover:-translate-y-0.5"
      style={{ background: bg, boxShadow: SHADOW, borderColor: on ? color : "#fff" }}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[24px]" style={{ color, boxShadow: `0 4px 12px ${color}33` }}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-bold" style={{ color: C.title }}>{label}</span>
        <span className="block text-[28px] font-extrabold leading-tight tabular-nums" style={{ color }}>{Number(value || 0).toLocaleString("vi-VN")}</span>
        {sub && <span className="block truncate text-[12px]" style={{ color: C.text }}>{sub}</span>}
      </span>
      <span className="pointer-events-none absolute -bottom-2 right-2 text-[58px]" style={{ color, opacity: 0.12 }}>{icon}</span>
    </button>
  );
}

function Dong({ icon, label, children }) {
  return (
    <>
      <span className="pt-0.5" style={{ color: C.primary }}>{icon}</span>
      <span style={{ color: C.text }}>{label}</span>
      <b className="min-w-0 break-words" style={{ color: C.title }}>{children || <i className="font-normal" style={{ color: C.sub }}>Chưa có</i>}</b>
    </>
  );
}

/** Nhập file XML DSGV của Sở: tải lên -> cập nhật theo Mã GV */
function NhapXmlModal({ open, onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [kq, setKq] = useState(null);
  const dong = () => { if (busy) return; setFile(null); setPct(0); setKq(null); onClose(); };
  const nhap = async () => {
    if (!file) return message.warning("Chọn file XML danh sách giáo viên");
    setBusy(true);
    setPct(0);
    try {
      const r = await nhapXmlGiaoVien(file, setPct);
      setKq(r.data);
      onDone?.();
    } catch (e) {
      message.error(errMsg(e, "Nhập file thất bại"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onCancel={dong} width={560} destroyOnHidden maskClosable={!busy} closable={!busy}
      title={<span className="flex items-center gap-2" style={{ color: C.title }}><FaFileImport style={{ color: C.primary }} /> Nhập danh sách giáo viên (XML)</span>}
      okText={kq ? "Đóng" : busy ? "Đang nhập..." : "Nhập dữ liệu"} cancelButtonProps={{ style: kq ? { display: "none" } : undefined, disabled: busy }}
      onOk={kq ? dong : nhap} confirmLoading={busy}>
      {kq ? (
        <div className="flex flex-col gap-2 py-2 text-[14px]" style={{ color: C.text }}>
          <div className="rounded-xl px-4 py-3 text-[15px] font-bold" style={{ background: "#DCF5E5", color: C.success }}>Đã nhập {kq.tong} giáo viên từ {kq.ma_giao_dich || "file"}</div>
          <div>Thêm mới: <b style={{ color: C.title }}>{kq.them_moi}</b> · Cập nhật: <b style={{ color: C.title }}>{kq.cap_nhat}</b></div>
          {kq.tong_khai_bao && kq.tong_khai_bao !== kq.tong && <div style={{ color: "#D97706" }}>File khai báo {kq.tong_khai_bao} bản ghi nhưng đọc được {kq.tong}.</div>}
          {kq.khong_co_trong_file > 0 && <div style={{ color: "#D97706" }}>{kq.khong_co_trong_file} giáo viên đang có trong hệ thống nhưng không có trong file này (vẫn giữ nguyên).</div>}
        </div>
      ) : (
        <div className="flex flex-col gap-3 py-2">
          <Upload.Dragger accept=".xml" maxCount={1} showUploadList={false} disabled={busy}
            beforeUpload={(f) => { setFile(f); return false; }}>
            <div className="flex flex-col items-center gap-2 py-3">
              <FaFileCode className="text-[40px]" style={{ color: C.primary }} />
              <div className="text-[15px] font-bold" style={{ color: C.title }}>{file ? file.name : "Kéo thả hoặc bấm chọn file XML"}</div>
              <div className="text-[12px]" style={{ color: C.sub }}>
                {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : "File DSGV_<mã Sở>_<mã CSĐT>_<thời gian>.xml tải từ hệ thống của Sở"}
              </div>
            </div>
          </Upload.Dragger>
          {busy && (
            <div>
              <Progress percent={pct} status="active" strokeColor={C.primary} />
              <div className="text-[12px]" style={{ color: C.sub }}>{pct < 100 ? "Đang tải file lên..." : "Đang xử lý dữ liệu và ảnh chân dung..."}</div>
            </div>
          )}
          <div className="text-[12px]" style={{ color: C.text }}>Giáo viên được cập nhật theo <b>Mã GV</b>: đã có thì cập nhật thông tin + ảnh, chưa có thì thêm mới. Giáo viên không có trong file vẫn được giữ.</div>
        </div>
      )}
    </Modal>
  );
}

export default function DanhSachGiaoVien() {
  const qc = useQueryClient();
  const now = useNow();
  const [searchText, setSearchText] = useState("");
  const [loc, setLoc] = useState({ search: "", loai: undefined, hang: undefined, gplx: undefined });
  const [page, setPage] = useState({ page: 1, limit: 20 });
  const [nhapOpen, setNhapOpen] = useState(false);
  const [xem, setXem] = useState(null);
  const [suaGv, setSuaGv] = useState({ open: false, gv: null }); // thêm (gv null) / sửa

  const { data: res, isLoading, isFetching } = useQuery({
    queryKey: ["giao-vien", loc, page], queryFn: () => getGiaoVien({ ...loc, search: loc.search || undefined, ...page }), placeholderData: keepPreviousData, staleTime: 0,
  });
  const dd = res?.data;
  const tk = dd?.thong_ke || {};
  const ln = dd?.lan_nhap_cuoi;
  const v = ln?.created_at; // phiên bản ảnh -> tải lại ảnh sau mỗi lần nhập
  const doiLoc = (k, val) => { setLoc((s) => ({ ...s, [k]: val })); setPage((p) => ({ ...p, page: 1 })); };
  const lamMoi = () => qc.invalidateQueries({ queryKey: ["giao-vien"] });

  const columns = [
    { title: "STT", width: 56, align: "center", render: (_, __, i) => (page.page - 1) * page.limit + i + 1 },
    {
      title: "Ảnh", dataIndex: "id", width: 64, align: "center",
      render: (id, g) => (g.co_anh
        ? <img src={anhGiaoVienUrl(id, v)} alt="" loading="lazy" className="mx-auto h-11 w-9 rounded-md border object-cover" style={{ borderColor: C.border }} />
        : <span className="mx-auto flex h-11 w-9 items-center justify-center rounded-md" style={{ background: C.bg, color: C.sub }}><FaUser /></span>),
    },
    { title: "Mã GV", dataIndex: "ma_gv", width: 100 },
    { title: "Họ và tên", dataIndex: "ho_ten", width: 190, render: (t) => <b style={{ color: C.sidebar }}>{t}</b> },
    { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, align: "center", render: (t) => fmtDate(t) },
    { title: "Giới tính", dataIndex: "gioi_tinh", width: 80, align: "center" },
    { title: "CCCD", dataIndex: "cccd", width: 130 },
    { title: "Điện thoại", dataIndex: "dien_thoai", width: 115, render: (t) => t || <span style={{ color: C.sub }}>—</span> },
    { title: "Hạng GPLX", dataIndex: "hang_gplx", width: 110, render: (t) => t || "—" },
    {
      title: "Hạn GPLX", dataIndex: "ngay_hh_gplx", width: 170,
      render: (t) => { const h = hanGplx(t, tk.sap_het_ngay); return <span className="whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-semibold" style={{ background: h.bg, color: h.color }}>{h.text}</span>; },
    },
    {
      title: "Hạng được ĐT", dataIndex: "hang_duoc_dao_tao", width: 110, align: "center",
      render: (t) => (t ? <span className="rounded-md px-2 py-0.5 text-[13px] font-extrabold" style={{ background: C.soft, color: C.sidebar }}>{t}</span> : "—"),
    },
    { title: "Nội dung ĐT", dataIndex: "loai_hinh_dao_tao", width: 170, render: (t) => noiDungDt(t) },
    { title: "Số GCN", dataIndex: "so_qd_gcn", width: 115 },
    { title: "Trình độ CM", dataIndex: "trinh_do_chuyen_mon", width: 110, render: (t) => t || <span style={{ color: C.sub }}>—</span> },
  ];

  return (
    <div className="relative -m-4 flex min-h-[calc(100vh-64px)] flex-col gap-3.5 px-4 pb-5 pt-3 sm:px-5"
      style={{ background: `linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      {/* Tiêu đề */}
      <div className="flex min-h-[64px] flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full bg-white text-[26px]" style={{ boxShadow: SHADOW, color: C.sidebar }}>
            <FaChalkboardUser />
          </span>
          <div>
            <div className="text-[26px] font-extrabold leading-tight" style={{ color: C.title }}>Danh sách giáo viên</div>
            <div className="text-[15px]" style={{ color: C.text }}>
              Giáo viên của cơ sở đào tạo theo dữ liệu Sở
              {ln && <> · Cập nhật từ <b>{ln.ma_giao_dich || ln.ten_file}</b> ({fmtDate(ln.ngay_gui) || "—"}), nhập lúc {dayjs(ln.created_at).format("HH:mm DD/MM/YYYY")}</>}
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setSuaGv({ open: true, gv: null })}
          className="flex h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 text-[15px] font-bold transition hover:bg-blue-50"
          style={{ borderColor: C.primary, color: C.primary }}>
          <FaUserPlus /> Thêm GV lý thuyết
        </button>
        <button type="button" onClick={() => setNhapOpen(true)}
          className="flex h-11 items-center gap-2 rounded-xl px-4 text-[15px] font-bold text-white transition hover:brightness-110"
          style={{ background: `linear-gradient(180deg, ${C.light}, ${C.primary})`, boxShadow: `0 6px 16px ${C.primary}55` }}>
          <FaFileImport /> Nhập file XML
        </button>
        <div className="flex items-center gap-3">
          <span className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[20px]" style={{ boxShadow: SHADOW, color: C.primary }}><FaRegCalendarDays /></span>
          <div className="leading-tight" style={{ color: C.title }}>
            <div className="text-[14px]">{WEEKDAYS[now.day()]}, {now.format("DD/MM/YYYY")}</div>
            <div className="text-[22px] font-extrabold tabular-nums">{now.format("HH:mm:ss")}</div>
          </div>
        </div>
      </div>

      {/* Thống kê — bấm để lọc */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={<FaUsers />} label="Tổng giáo viên" value={tk.tong} color={C.primary} bg="linear-gradient(110deg,#DCEBFF,#F2F8FF)"
          on={!loc.loai && !loc.gplx} onClick={() => { setLoc((s) => ({ ...s, loai: undefined, gplx: undefined })); setPage((p) => ({ ...p, page: 1 })); }} />
        <StatCard icon={<FaCarSide />} label="Giáo viên ô tô" value={tk.oto} color={C.success} bg="linear-gradient(110deg,#DDF6E7,#F2FBF5)"
          on={loc.loai === "oto"} onClick={() => doiLoc("loai", loc.loai === "oto" ? undefined : "oto")} />
        <StatCard icon={<FaCircleQuestion />} label="Chưa phân loại" value={tk.khac} color={C.purple} bg="linear-gradient(110deg,#EDE3FF,#F7F2FF)" sub="Sở chưa ghi loại hình ĐT"
          on={loc.loai === "khac"} onClick={() => doiLoc("loai", loc.loai === "khac" ? undefined : "khac")} />
        <StatCard icon={<FaTriangleExclamation />} label="GPLX sắp hết hạn" value={tk.gplx_sap_het} color="#E8730C" bg="linear-gradient(110deg,#FFEBD6,#FFF6EC)" sub={`Trong ${tk.sap_het_ngay || 90} ngày tới`}
          on={loc.gplx === "sap_het"} onClick={() => doiLoc("gplx", loc.gplx === "sap_het" ? undefined : "sap_het")} />
        <StatCard icon={<FaCircleXmark />} label="GPLX đã hết hạn" value={tk.gplx_het_han} color={C.danger} bg="linear-gradient(110deg,#FDE4E4,#FFF3F3)"
          on={loc.gplx === "het_han"} onClick={() => doiLoc("gplx", loc.gplx === "het_han" ? undefined : "het_han")} />
      </div>

      {/* Bảng */}
      <div className="overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.border, boxShadow: SHADOW }}>
        <div className="flex items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
          <FaChalkboardUser /> Danh sách giáo viên ({(dd?.pagination?.total ?? 0).toLocaleString("vi-VN")})
        </div>
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input allowClear placeholder="Tìm theo tên, mã GV, CCCD, SĐT, số GCN... (Enter)" prefix={<FaMagnifyingGlass style={{ color: C.sub }} />}
              className="!h-10 min-w-[260px] flex-1" value={searchText}
              onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) doiLoc("search", ""); }} onPressEnter={() => doiLoc("search", searchText.trim())} />
            <Select allowClear placeholder="Loại giáo viên" value={loc.loai} onChange={(x) => doiLoc("loai", x)} className="!h-10 w-[170px]"
              options={Object.entries(LOAI).map(([k, o]) => ({ value: k, label: o.label }))} />
            <Select allowClear placeholder="Hạng được đào tạo" value={loc.hang} onChange={(x) => doiLoc("hang", x)} className="!h-10 w-[170px]"
              options={(dd?.hang || []).map((h) => ({ value: h, label: `Hạng ${h}` }))} />
            <Select allowClear placeholder="Hạn GPLX" value={loc.gplx} onChange={(x) => doiLoc("gplx", x)} className="!h-10 w-[160px]"
              options={[{ value: "sap_het", label: "Sắp hết hạn" }, { value: "het_han", label: "Đã hết hạn" }]} />
            <Tooltip title="Làm mới">
              <button type="button" onClick={lamMoi} aria-label="Làm mới" className="flex h-10 w-11 items-center justify-center rounded-lg border bg-white text-[16px]" style={{ borderColor: C.border, color: C.primary }}>
                <FaArrowsRotate className={isFetching ? "animate-spin" : ""} />
              </button>
            </Tooltip>
          </div>
          <Table rowKey="id" size="middle" columns={columns} dataSource={dd?.data || []} loading={isLoading} scroll={{ x: 1600 }}
            onRow={(g) => ({ onClick: () => setXem(g), className: "cursor-pointer" })}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tk.tong ? "Không có giáo viên khớp bộ lọc" : "Chưa có dữ liệu — bấm \"Nhập file XML\""} /> }}
            components={{ header: { cell: (p) => <th {...p} style={{ ...p.style, background: TABLE_HEAD, color: "#fff", fontWeight: 600 }} /> } }}
            pagination={{
              current: page.page, pageSize: page.limit, total: dd?.pagination?.total || 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200],
              showTotal: (t, [a, b]) => `Hiển thị ${a} - ${b} trong tổng số ${t} giáo viên`,
              onChange: (p, l) => setPage({ page: l !== page.limit ? 1 : p, limit: l }),
            }} />
        </div>
      </div>

      <NhapXmlModal open={nhapOpen} onClose={() => setNhapOpen(false)} onDone={lamMoi} />

      <GiaoVienModal open={suaGv.open} gv={suaGv.gv} onClose={() => setSuaGv({ open: false, gv: null })}
        onSaved={() => { setSuaGv({ open: false, gv: null }); setXem(null); lamMoi(); }} />

      <Modal open={!!xem} onCancel={() => setXem(null)} width={720} destroyOnHidden
        footer={xem ? [
          <button key="s" type="button" onClick={() => setSuaGv({ open: true, gv: xem })}
            className="inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-bold text-white" style={{ background: C.primary }}>
            <FaPen /> Sửa thông tin
          </button>,
        ] : null}
        title={xem ? <span style={{ color: C.title }}>{xem.ho_ten} <span className="font-normal" style={{ color: C.sub }}>· Mã GV {xem.ma_gv}</span></span> : ""}>
        {xem && (
          <div className="flex flex-col gap-4 py-2 sm:flex-row">
            <div className="shrink-0">
              {xem.co_anh
                ? <img src={anhGiaoVienUrl(xem.id, v)} alt={xem.ho_ten} className="h-[200px] w-[150px] rounded-xl border object-cover" style={{ borderColor: C.border }} />
                : <div className="flex h-[200px] w-[150px] items-center justify-center rounded-xl text-[48px]" style={{ background: C.bg, color: C.sub }}><FaUser /></div>}
              <div className="mt-2 text-center text-[13px] font-bold" style={{ color: LOAI[xem.loai]?.color }}>{LOAI[xem.loai]?.label}</div>
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-[18px_140px_minmax(0,1fr)] items-start gap-x-2 gap-y-1.5 text-[14px]">
              <Dong icon={<FaUser />} label="Ngày sinh / GT:">{[fmtDate(xem.ngay_sinh), xem.gioi_tinh].filter(Boolean).join(" · ")}</Dong>
              <Dong icon={<FaIdCard />} label="CCCD:">{xem.cccd}</Dong>
              <Dong icon={<FaPhone />} label="Điện thoại:">{xem.dien_thoai}</Dong>
              <Dong icon={<FaHouse />} label="Nơi cư trú:">{xem.noi_cu_tru}</Dong>
              <Dong icon={<FaIdCard />} label="Hạng GPLX:">{xem.hang_gplx}</Dong>
              <Dong icon={<FaRegCalendarDays />} label="Cấp / hết hạn GPLX:">
                {xem.ngay_cap_gplx || xem.ngay_hh_gplx ? <>{fmtDate(xem.ngay_cap_gplx) || "—"} → <span style={{ color: hanGplx(xem.ngay_hh_gplx, tk.sap_het_ngay).color }}>{hanGplx(xem.ngay_hh_gplx, tk.sap_het_ngay).text}</span></> : null}
              </Dong>
              <Dong icon={<FaCarSide />} label="Hạng được ĐT:">{xem.hang_duoc_dao_tao}</Dong>
              <Dong icon={<FaChalkboardUser />} label="Loại hình ĐT:">{xem.loai_hinh_dao_tao}</Dong>
              <Dong icon={<FaAward />} label="Số GCN / ngày:">{[xem.so_qd_gcn, fmtDate(xem.ngay_qd_gcn)].filter(Boolean).join(" · ")}</Dong>
              <Dong icon={<FaUserGraduate />} label="Trình độ CM:">{xem.trinh_do_chuyen_mon}</Dong>
              <Dong icon={<FaUserGraduate />} label="Trình độ SP:">{xem.trinh_do_su_pham}</Dong>
              <Dong icon={<FaUsers />} label="Tuyển dụng:">{xem.hinh_thuc_tuyen_dung}</Dong>
              <Dong icon={<FaRegCalendarDays />} label="Thâm niên lái xe:">{xem.tham_nien && xem.tham_nien !== "0" ? `${xem.tham_nien} năm` : null}</Dong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
