import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Empty, Input, Modal, Table, message } from "antd";
import { FaMagnifyingGlass, FaRightLeft, FaUserPlus } from "react-icons/fa6";
import { getTdUngVien, tdDieuChinhHv, errMsg } from "../../apis/apiTiepSinh";
import { fmtDate } from "../tiep-sinh/tiepSinhShared";
import { C } from "./xepLopShared";

/**
 * Thay học viên (hvCu có giá trị) hoặc thêm học viên vào lớp.
 * Ứng viên: học viên đủ điều kiện, chưa vào lớp nào, cùng hạng với lớp.
 */
export default function ThayHocVienModal({ open, lopId, hang, hvCu, conCho, onClose, onSaved }) {
  const thay = !!hvCu;
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [chon, setChon] = useState([]);
  const [busy, setBusy] = useState(false);
  const { data, isFetching } = useQuery({
    queryKey: ["td-ung-vien", lopId, q], queryFn: () => getTdUngVien(lopId, q || undefined), enabled: open, staleTime: 0,
  });
  const ds = data?.data || [];

  const luu = async () => {
    if (!chon.length) return message.warning(thay ? "Chọn học viên thay thế" : "Chọn học viên cần thêm");
    if (!thay && conCho != null && chon.length > conCho) return message.warning(`Lớp chỉ còn ${conCho} chỗ trống`);
    setBusy(true);
    try {
      await tdDieuChinhHv(lopId, thay ? { kieu: "thay", cu: hvCu.id, moi: chon[0] } : { kieu: "them", ids: chon });
      message.success(thay ? "Đã thay học viên" : `Đã thêm ${chon.length} học viên`);
      onSaved?.();
    } catch (e) {
      message.error(errMsg(e, "Không cập nhật được"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} onOk={luu} confirmLoading={busy} destroyOnHidden width={860}
      okText={thay ? "Thay học viên" : `Thêm ${chon.length || ""} học viên`} cancelText="Huỷ"
      title={
        <span className="flex items-center gap-2" style={{ color: C.title }}>
          {thay ? <FaRightLeft style={{ color: C.primary }} /> : <FaUserPlus style={{ color: C.primary }} />}
          {thay ? `Thay học viên ${hvCu.ho_ten}` : `Thêm học viên vào lớp (hạng ${hang})`}
        </span>
      }>
      {thay && (
        <div className="mb-3 rounded-lg px-3 py-2 text-[13px]" style={{ background: C.bg2, color: C.text }}>
          <b style={{ color: C.title }}>{hvCu.ho_ten}</b> ({hvCu.ma_ho_so}) sẽ trả về danh sách chờ xếp lớp; học viên được chọn vào thay đúng nhóm giáo viên – xe của người này.
        </div>
      )}
      <Input allowClear placeholder="Tìm theo tên, CCCD, mã hồ sơ, SĐT... (Enter)" prefix={<FaMagnifyingGlass style={{ color: C.sub }} />}
        value={search} onChange={(e) => { setSearch(e.target.value); if (!e.target.value) setQ(""); }} onPressEnter={() => setQ(search.trim())} className="!mb-2 !h-10" />
      <Table rowKey="id" size="small" dataSource={ds} loading={isFetching} pagination={{ pageSize: 8, showSizeChanger: false }} scroll={{ x: 760 }}
        rowSelection={{ type: thay ? "radio" : "checkbox", selectedRowKeys: chon, onChange: (k) => setChon(k) }}
        onRow={(h) => ({ onClick: () => setChon((c) => (thay ? [h.id] : c.includes(h.id) ? c.filter((x) => x !== h.id) : [...c, h.id])), className: "cursor-pointer" })}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`Không có học viên hạng ${hang} nào đang chờ xếp lớp`} /> }}
        columns={[
          { title: "Mã hồ sơ", dataIndex: "ma_ho_so", width: 150 },
          { title: "Họ và tên", dataIndex: "ho_ten", width: 170, render: (v) => <b style={{ color: C.title }}>{v}</b> },
          { title: "Ngày sinh", dataIndex: "ngay_sinh", width: 100, align: "center", render: (v) => fmtDate(v) },
          { title: "CCCD", dataIndex: "cccd", width: 125 },
          { title: "SĐT", dataIndex: "dien_thoai", width: 110 },
          { title: "Hạng", dataIndex: "hang", width: 60, align: "center" },
        ]} />
    </Modal>
  );
}
