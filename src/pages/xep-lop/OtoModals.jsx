import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox, Empty, Form, Input, Modal, Select, Switch, Table, Tag, Tooltip, message } from "antd";
import { FaCarSide, FaMagnifyingGlass, FaPen, FaPlus, FaTrashCan } from "react-icons/fa6";
import dayjs from "dayjs";
import { getOtoGiaoVien, getOtoXe, otoLuuGiaoVien, otoXoaGiaoVien, errMsg } from "../../apis/apiTiepSinh";
import { boDau, fmtDate } from "../tiep-sinh/tiepSinhShared";
import { C, canXeB1 } from "./xepLopShared";

const chuanBs = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const hetHan = (d) => !!d && dayjs(d).isBefore(dayjs(), "day");

/** Danh sách xe tập lái (cache dùng chung) */
function useDsXe(enabled = true) {
  const { data } = useQuery({ queryKey: ["oto-xe"], queryFn: () => getOtoXe(), enabled, staleTime: 5 * 60000 });
  return useMemo(() => data?.data || [], [data]);
}

/** Options chọn xe: lọc theo hạng (mảng), hiện nhãn hiệu + cảnh báo hết hạn GPXTL */
function xeOptions(dsXe, hangs) {
  return dsXe
    .filter((x) => !hangs?.length || hangs.includes(String(x.hang || "").toUpperCase()))
    .map((x) => ({
      value: x.bien_so_xe,
      tim: boDau(`${x.bien_so_xe} ${chuanBs(x.bien_so_xe)} ${x.nhan_hieu || ""}`),
      label: (
        <span className="flex items-center gap-2">
          <b>{x.bien_so_xe}</b>
          <span className="text-[12px]" style={{ color: C.sub }}>{x.hang}{x.nhan_hieu ? ` · ${x.nhan_hieu}` : ""}</span>
          {hetHan(x.het_han_gpxtl) && <Tag color="red" className="!m-0 !ml-auto">GPXTL hết hạn {fmtDate(x.het_han_gpxtl)}</Tag>}
        </span>
      ),
    }));
}
const locXe = (q, o) => (o.tim || "").includes(boDau(q).replace(/[^a-z0-9 ]/g, "")) || (o.tim || "").includes(chuanBs(q).toLowerCase());

/** Hạng xe chính phù hợp với hạng lớp: B1 -> xe B1; B2 -> xe B2; C1 -> xe C1 */
const hangXeChinh = (hangLop) => [String(hangLop || "").toUpperCase()];

/**
 * Đổi xe cho nhóm GV đang xếp: xe chính (theo hạng lớp) + xe B1 đi kèm (hạng B2, C1).
 * onOk({ xe, xe_b1, luu_mac_dinh })
 */
export function DoiXeModal(props) {
  // mount lại mỗi lần mở -> lấy xe hiện tại làm giá trị ban đầu
  return props.open ? <DoiXeNoiDung {...props} /> : null;
}

function DoiXeNoiDung({ open, gv, hangLop, xe, xeB1, anLuu = false, onClose, onOk }) {
  const dsXe = useDsXe(open);
  const [v, setV] = useState({ xe: xe || null, xe_b1: xeB1 || null, luu: false });
  const coB1 = canXeB1(hangLop);
  const ok = () => {
    if (!v.xe) return message.warning("Chọn xe tập lái");
    if (coB1 && !v.xe_b1) return message.warning("Chọn xe B1 (số tự động) đi kèm");
    onOk({ xe: v.xe, xe_b1: coB1 ? v.xe_b1 : null, luu_mac_dinh: v.luu });
  };
  return (
    <Modal open={open} onCancel={onClose} onOk={ok} okText="Áp dụng" title={<span className="flex items-center gap-2"><FaCarSide style={{ color: C.primary }} /> Đổi xe — GV {gv}</span>} destroyOnHidden width={520}>
      <div className="flex flex-col gap-3 py-1">
        <label className="flex flex-col gap-1">
          <span className="font-semibold" style={{ color: C.text }}>Xe tập lái ({hangLop})</span>
          <Select showSearch allowClear value={v.xe || undefined} onChange={(x) => setV((s) => ({ ...s, xe: x || null }))}
            options={xeOptions(dsXe, hangXeChinh(hangLop))} filterOption={locXe} placeholder={`Chọn xe hạng ${hangLop}`} />
        </label>
        {coB1 && (
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: C.text }}>Xe B1 — số tự động (BSTĐ) đi kèm</span>
            <Select showSearch allowClear value={v.xe_b1 || undefined} onChange={(x) => setV((s) => ({ ...s, xe_b1: x || null }))}
              options={xeOptions(dsXe, ["B1"])} filterOption={locXe} placeholder="Chọn xe B1" />
          </label>
        )}
        {!anLuu && (
          <Checkbox checked={v.luu} onChange={(e) => setV((s) => ({ ...s, luu: e.target.checked }))}>
            Lưu làm xe mặc định của giáo viên này (Setup GV – xe)
          </Checkbox>
        )}
      </div>
    </Modal>
  );
}

/** Thêm / sửa 1 giáo viên trong Setup GV – xe */
function SuaGvModal({ open, gv, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const dsXe = useDsXe(open);
  useEffect(() => {
    if (open) form.setFieldsValue(gv ? { ...gv } : { giao_vien: "", xe_chinh: undefined, xe_b1: undefined, dang_day: true, ghi_chu: "" });
  }, [open, gv, form]);
  const luu = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await otoLuuGiaoVien({ ...v, id: gv?.id });
      message.success(gv ? "Đã cập nhật giáo viên" : "Đã thêm giáo viên");
      onSaved?.();
    } catch (e) {
      message.error(errMsg(e, "Lưu thất bại"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} onOk={luu} confirmLoading={saving} okText="Lưu" title={gv ? `Sửa giáo viên — ${gv.giao_vien}` : "Thêm giáo viên"} destroyOnHidden width={520}>
      <Form form={form} layout="vertical" className="pt-1">
        <Form.Item name="giao_vien" label="Họ tên giáo viên" rules={[{ required: true, message: "Nhập tên giáo viên" }]}>
          <Input placeholder="VD: Nguyễn Văn Dũng" />
        </Form.Item>
        <Form.Item name="xe_chinh" label="Xe tập lái chính (B2 / C1)" extra="Dùng cho lớp B2, C1">
          <Select showSearch allowClear options={xeOptions(dsXe, ["B2", "C1", "B", "C"])} filterOption={locXe} placeholder="Chọn xe" />
        </Form.Item>
        <Form.Item name="xe_b1" label="Xe B1 — số tự động (BSTĐ)" extra="Đi kèm lớp B2, C1; là xe chính của lớp B1">
          <Select showSearch allowClear options={xeOptions(dsXe, ["B1"])} filterOption={locXe} placeholder="Chọn xe B1" />
        </Form.Item>
        <Form.Item name="ghi_chu" label="Ghi chú">
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="dang_day" label="Đang dạy" valuePropName="checked" className="!mb-0">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** Setup giáo viên – xe: xe tự gắn theo GV khi xếp lớp ô tô */
export function GiaoVienXeModal({ open, onClose }) {
  const qc = useQueryClient();
  const [tim, setTim] = useState("");
  const [sua, setSua] = useState({ open: false, gv: null });
  const { data, isFetching } = useQuery({ queryKey: ["oto-gv", "tat-ca"], queryFn: () => getOtoGiaoVien({ tat_ca: 1 }), enabled: open, staleTime: 0 });
  const ds = useMemo(() => {
    const t = boDau(tim);
    const tc = chuanBs(tim);
    return (data?.data || []).filter((g) => !t || boDau(g.giao_vien).includes(t) || (tc && (chuanBs(g.xe_chinh).includes(tc) || chuanBs(g.xe_b1).includes(tc))));
  }, [data, tim]);
  const lamMoi = () => qc.invalidateQueries({ queryKey: ["oto-gv"] });
  const doiDangDay = async (g, dd) => {
    try {
      await otoLuuGiaoVien({ ...g, dang_day: dd });
      lamMoi();
    } catch (e) {
      message.error(errMsg(e, "Không cập nhật được"));
    }
  };
  const xoa = (g) => Modal.confirm({
    title: `Xoá giáo viên ${g.giao_vien} khỏi Setup GV – xe?`,
    content: "Các lớp đã xếp trước đó không bị ảnh hưởng.",
    okText: "Xoá", okButtonProps: { danger: true },
    onOk: async () => {
      try {
        await otoXoaGiaoVien(g.id);
        message.success("Đã xoá");
        lamMoi();
      } catch (e) {
        message.error(errMsg(e, "Xoá thất bại"));
      }
    },
  });
  const xeCell = (bs, hang, hh) => (bs ? (
    <span className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
      <b style={{ color: C.title }}>{bs}</b>
      {hang ? <Tag className="!m-0">{hang}</Tag> : <Tooltip title="Không có trong Danh sách xe"><Tag color="orange" className="!m-0">?</Tag></Tooltip>}
      {hetHan(hh) && <Tag color="red" className="!m-0">hết hạn {fmtDate(hh)}</Tag>}
    </span>
  ) : <span style={{ color: C.sub }}>—</span>);

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={980} destroyOnHidden
      title={<span className="flex items-center gap-2 text-[18px]"><FaCarSide style={{ color: C.primary }} /> Setup giáo viên – xe tập lái</span>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input allowClear prefix={<FaMagnifyingGlass style={{ color: C.sub }} />} placeholder="Tìm giáo viên, biển số..." value={tim}
          onChange={(e) => setTim(e.target.value)} className="!w-[320px]" />
        <span className="text-[13px]" style={{ color: C.sub }}>
          Chọn GV ở màn Vào khóa ô tô thì xe tự gắn theo đây. Lần đầu lấy theo lần phân công gần nhất.
        </span>
        <button type="button" onClick={() => setSua({ open: true, gv: null })}
          className="ml-auto flex h-9 items-center gap-2 rounded-lg px-3 text-[14px] font-bold text-white" style={{ background: C.primary }}>
          <FaPlus /> Thêm giáo viên
        </button>
      </div>
      <Table rowKey="id" size="small" dataSource={ds} loading={isFetching} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: (t) => `${t} giáo viên` }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có giáo viên" /> }}
        columns={[
          { title: "STT", width: 52, align: "center", render: (_, __, i) => i + 1 },
          { title: "Giáo viên", dataIndex: "giao_vien", render: (v, g) => <span className={g.dang_day ? "font-semibold" : "text-slate-400 line-through"}>{v}</span> },
          { title: "Xe chính (B2 / C1)", width: 220, render: (_, g) => xeCell(g.xe_chinh, g.hang_xe_chinh, g.het_han_xe_chinh) },
          { title: "Xe B1 (số tự động)", width: 220, render: (_, g) => xeCell(g.xe_b1, g.hang_xe_b1, g.het_han_xe_b1) },
          { title: "Đang dạy", width: 90, align: "center", render: (_, g) => <Switch size="small" checked={g.dang_day} onChange={(dd) => doiDangDay(g, dd)} /> },
          {
            title: "", width: 70, align: "center",
            render: (_, g) => (
              <span className="flex items-center justify-center gap-3">
                <button type="button" aria-label="Sửa" onClick={() => setSua({ open: true, gv: g })} style={{ color: C.primary }}><FaPen /></button>
                <button type="button" aria-label="Xoá" onClick={() => xoa(g)} style={{ color: C.danger }}><FaTrashCan /></button>
              </span>
            ),
          },
        ]} />
      <SuaGvModal open={sua.open} gv={sua.gv} onClose={() => setSua({ open: false, gv: null })}
        onSaved={() => { setSua({ open: false, gv: null }); lamMoi(); }} />
    </Modal>
  );
}
