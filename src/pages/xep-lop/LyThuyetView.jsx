import { useEffect, useState } from "react";
import { AutoComplete, Empty, Input, Table, Tooltip, message } from "antd";
import {
  FaUsers, FaCircleCheck, FaTriangleExclamation, FaMagnifyingGlass, FaArrowLeft, FaArrowRight, FaFileLines, FaGraduationCap,
  FaRegCalendarDays, FaUserShield, FaPlay, FaLock, FaCheck, FaChalkboardUser, FaDoorOpen, FaFloppyDisk,
} from "react-icons/fa6";
import { tdLyThuyet, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate } from "../tiep-sinh/tiepSinhShared";
import { C, SHADOW, HEAD, tenLop } from "./xepLopShared";

const CARD = "overflow-hidden rounded-2xl border bg-white";
const cardStyle = { borderColor: C.border, boxShadow: SHADOW };
const thuong = (v) => String(v || "").trim().toLowerCase();

function Head({ icon, children, extra }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-2.5 text-[16px] font-bold text-white" style={{ background: HEAD }}>
      <span className="text-[18px]">{icon}</span> <span className="min-w-0 flex-1 truncate">{children}</span>
      {extra}
    </div>
  );
}

/** Bước 2 — Lý thuyết: cả lớp 1 giáo viên lý thuyết phụ trách (+ phòng học); mọi học viên của lớp thuộc giáo viên đó */
export default function LyThuyetView({ ct, goiY, onLamMoi, onQuayLai, onTiep, onXemChiTiet }) {
  const { lop, hoc_vien: hv } = ct;
  const khoa = !!lop.xac_thuc_at;
  const [gv, setGv] = useState(lop.gv_ly_thuyet || "");
  const [phong, setPhong] = useState(lop.phong_hoc || "");
  const [luu, setLuu] = useState(false);
  const [tim, setTim] = useState("");
  // tải lại lớp -> lấy giá trị đã lưu
  useEffect(() => { setGv(lop.gv_ly_thuyet || ""); setPhong(lop.phong_hoc || ""); }, [lop.gv_ly_thuyet, lop.phong_hoc]);

  const doi = gv.trim() !== (lop.gv_ly_thuyet || "") || phong.trim() !== (lop.phong_hoc || "");
  const luuLai = async () => {
    if (!gv.trim()) return message.warning("Chọn hoặc nhập giáo viên lý thuyết");
    setLuu(true);
    try {
      await tdLyThuyet(lop.id, { gv_ly_thuyet: gv.trim(), phong_hoc: phong.trim() });
      message.success(`Đã giao lớp cho giáo viên ${gv.trim()} — ${hv.length} học viên`);
      onLamMoi();
    } catch (e) {
      message.error(errMsg(e, "Lưu thất bại"));
    } finally {
      setLuu(false);
    }
  };

  const q = thuong(tim);
  const dsGv = (goiY?.gv_ly_thuyet || []).map((g) => g.ten).filter((t) => !q || thuong(t).includes(q));
  const dsPhong = (goiY?.phong_hoc || []).filter((p) => !q || thuong(p).includes(q));
  const rows = hv.filter((h) => !q || [h.ho_ten, h.ma_ho_so, h.cccd].some((v) => thuong(v).includes(q)));
  const opt = (ds, v) => ds.filter((x) => !v || thuong(x).includes(thuong(v))).slice(0, 50).map((x) => ({ value: x }));
  const xong = !!lop.gv_ly_thuyet;
  const btn = "flex h-[54px] items-center justify-center gap-2.5 rounded-2xl px-5 text-[16px] font-bold transition";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Cột trái */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaGraduationCap />}>Thông tin khóa học</Head>
            <div className="flex flex-col gap-2 p-4 text-[14px]" style={{ color: C.text }}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-[24px] font-extrabold" style={{ color: C.title }}>{tenLop(lop)}</span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold"
                  style={xong ? { background: "#DCF5E5", color: C.success } : { background: "#FFF3DC", color: "#D98A00" }}>
                  {khoa ? <FaLock /> : xong ? <FaPlay /> : <FaTriangleExclamation />} {khoa ? "Đã xác thực" : xong ? "Đã có GV lý thuyết" : "Chưa có GV lý thuyết"}
                </span>
              </div>
              <div className="flex items-center gap-2"><FaRegCalendarDays style={{ color: C.primary }} />Ngày khai giảng: <b style={{ color: C.title }}>{fmtDate(lop.ngay_khai_giang) || "—"}</b></div>
              <div className="flex items-center gap-2"><FaRegCalendarDays style={{ color: C.primary }} />Dự kiến kết thúc: <b style={{ color: C.title }}>{fmtDate(lop.ngay_ket_thuc) || "—"}</b></div>
              <div className="flex items-center gap-2"><FaUsers style={{ color: C.primary }} />Sĩ số lớp: <b style={{ color: C.title }}>{hv.length} học viên</b></div>
            </div>
          </div>

          <div className={CARD} style={cardStyle}>
            <div className="flex flex-col gap-2.5 p-4">
              <div className="flex items-center gap-2 text-[15px] font-bold" style={{ color: C.title }}><FaUserShield style={{ color: C.primary }} /> Quy tắc lý thuyết</div>
              {["Mỗi lớp 1 giáo viên lý thuyết phụ trách", "Toàn bộ học viên của lớp thuộc giáo viên đó", "Không chia nhóm"].map((t) => (
                <div key={t} className="flex items-center gap-2 text-[14px]" style={{ color: C.title }}><FaCircleCheck style={{ color: C.success }} /> {t}</div>
              ))}
              <Input allowClear placeholder="Tìm giáo viên, phòng học, học viên..." prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} className="!mt-1 !h-10"
                value={tim} onChange={(e) => setTim(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                {[
                  { t: "Giáo viên lý thuyết", ds: dsGv, chon: setGv, dang: gv, icon: <FaChalkboardUser style={{ color: C.purple }} /> },
                  { t: "Phòng học", ds: dsPhong, chon: setPhong, dang: phong, icon: <FaDoorOpen style={{ color: C.success }} /> },
                ].map((c) => (
                  <div key={c.t} className="min-w-0">
                    <div className="mb-1 text-[13px] font-bold" style={{ color: C.text }}>{c.t} ({c.ds.length})</div>
                    <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto rounded-xl p-1.5" style={{ background: C.bg2 }}>
                      {c.ds.length ? c.ds.slice(0, 60).map((x) => (
                        <Tooltip key={x} title={khoa ? "" : "Bấm để chọn"}>
                          <button type="button" disabled={khoa} onClick={() => c.chon(x)}
                            className="flex w-full items-center gap-1.5 truncate rounded-lg border bg-white px-2 py-1 text-left text-[13px] hover:bg-blue-50 disabled:cursor-default"
                            style={{ color: C.title, borderColor: thuong(c.dang) === thuong(x) ? C.primary : "transparent" }}>
                            {c.icon}<span className="truncate">{x}</span>
                          </button>
                        </Tooltip>
                      )) : (
                        <div className="flex items-center gap-1.5 px-2 py-3 text-[12px]" style={{ color: C.sub }}><FaCheck /> {q ? "Không khớp tìm kiếm" : "Chưa có — nhập tay ở bên phải"}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Giáo viên phụ trách + học viên của lớp */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD} style={cardStyle}>
            <Head icon={<FaChalkboardUser />}>Giáo viên lý thuyết phụ trách lớp</Head>
            <div className="flex flex-wrap items-end gap-3 p-4">
              <span className="flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full text-[26px]" style={{ background: "#EFE7FD", color: C.purple }}>
                <FaChalkboardUser />
              </span>
              <div className="min-w-[220px] flex-1">
                <div className="mb-1 text-[13px] font-semibold" style={{ color: C.text }}>Giáo viên lý thuyết</div>
                <AutoComplete value={gv} onChange={(v) => setGv(v || "")} disabled={khoa} allowClear className="w-full"
                  options={opt((goiY?.gv_ly_thuyet || []).map((g) => g.ten), gv)} placeholder="Chọn hoặc nhập tên giáo viên" />
              </div>
              <div className="min-w-[180px] flex-1">
                <div className="mb-1 text-[13px] font-semibold" style={{ color: C.text }}>Phòng học</div>
                <AutoComplete value={phong} onChange={(v) => setPhong(v || "")} disabled={khoa} allowClear className="w-full"
                  options={opt(goiY?.phong_hoc || [], phong)} placeholder="Chọn hoặc nhập phòng (không bắt buộc)" />
              </div>
              {!khoa && (
                <button type="button" onClick={luuLai} disabled={luu || !doi}
                  className="flex h-8 items-center gap-2 rounded-lg px-4 text-[14px] font-bold text-white disabled:opacity-50"
                  style={{ background: C.primary }}>
                  <FaFloppyDisk /> {luu ? "Đang lưu..." : "Lưu"}
                </button>
              )}
            </div>
            <div className="mx-4 mb-4 flex flex-wrap items-center gap-1.5 rounded-xl px-3 py-2 text-[14px]"
              style={{ background: xong ? "#E6F7EC" : "#FFF8E6", color: C.title }}>
              {xong ? (
                <><FaCircleCheck style={{ color: C.success }} /> Giáo viên <b>{lop.gv_ly_thuyet}</b> phụ trách lý thuyết toàn bộ <b>{hv.length}</b> học viên của lớp{lop.phong_hoc ? <> · phòng <b>{lop.phong_hoc}</b></> : ""}.</>
              ) : (
                <><FaTriangleExclamation style={{ color: "#E8A10C" }} /> Chọn giáo viên lý thuyết rồi bấm <b>Lưu</b> — toàn bộ học viên của lớp sẽ thuộc giáo viên đó.</>
              )}
            </div>
          </div>

          <div className={CARD} style={cardStyle}>
            <Head icon={<FaUsers />}>
              Học viên lớp lý thuyết <span className="font-medium">({hv.length} học viên{lop.gv_ly_thuyet ? ` · GV ${lop.gv_ly_thuyet}` : ""})</span>
            </Head>
            <div className="p-3">
              <Table rowKey="id" size="small" dataSource={rows} pagination={rows.length > 20 ? { pageSize: 20, size: "small", showSizeChanger: false } : false}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Lớp chưa có học viên" /> }}
                columns={[
                  { title: "STT", width: 52, align: "center", render: (_, __, i) => i + 1 },
                  { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
                  { title: "Họ và tên", dataIndex: "ho_ten" },
                  { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, align: "center", render: (v) => fmtDate(v) },
                  { title: "Hạng", dataIndex: "hang", width: 70, align: "center" },
                  { title: "GV lý thuyết", width: 180, render: () => (lop.gv_ly_thuyet ? <b style={{ color: C.purple }}>{lop.gv_ly_thuyet}</b> : <span style={{ color: C.sub }}>—</span>) },
                ]} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[auto_1fr_auto]">
        <button type="button" onClick={onQuayLai} className={`${btn} border-2 bg-white`} style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaArrowLeft /> Quay lại
        </button>
        <button type="button" onClick={onXemChiTiet} className={`${btn} justify-self-center border-2 bg-white`} style={{ borderColor: "#9cc3f5", color: C.sidebar }}>
          <FaFileLines /> Xem danh sách chi tiết
        </button>
        <button type="button" onClick={onTiep} className={`${btn} text-white hover:brightness-105`}
          style={{ background: `linear-gradient(110deg, ${C.sidebar}, ${C.primary})`, boxShadow: "0 6px 16px rgba(8,120,249,0.3)" }}>
          <FaCheck /> {xong ? "Hoàn tất lý thuyết, sang Thực hành" : "Sang bước 3: Thực hành"} <FaArrowRight />
        </button>
      </div>
    </div>
  );
}
