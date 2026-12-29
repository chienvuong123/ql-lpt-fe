import React, { useEffect } from "react";
import { Button, Empty, Modal, Table, Tag } from "antd";
import { useQuery } from "@tanstack/react-query";
import { timKiemThiSinhSatHach } from "../../apis/apiSatHach";
import { formatDate, formatSbd, idThiSinh } from "./satHach.constants";
import { KetQuaTag } from "./SatHachTags";

/** Kết quả tìm học viên trong tất cả các kỳ sát hạch (ô tô + mô tô) */
const TimHocVienModal = ({ open, tuKhoa, onClose, onChon }) => {
    const { data, isFetching } = useQuery({
        queryKey: ["timKiemSatHach", tuKhoa],
        queryFn: () => timKiemThiSinhSatHach(tuKhoa),
        enabled: open && (tuKhoa || "").trim().length >= 2,
    });
    const rows = data?.rows || [];

    // Chỉ ra đúng 1 học viên → mở luôn lượt thi mới nhất của người đó, tự đóng modal
    useEffect(() => {
        if (!open || isFetching || !data?.rows?.length) return;
        const ids = new Set(data.rows.map(idThiSinh));
        if (ids.size === 1) onChon(data.rows[0]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, isFetching, data]);

    const columns = [
        { title: "STT", width: 50, align: "center", render: (_, __, i) => i + 1 },
        {
            title: "Họ và tên",
            dataIndex: "ho_ten",
            render: (v, r) => (
                <div>
                    <div className="font-semibold uppercase">{v}</div>
                    <div className="text-xs text-gray-500">
                        {formatDate(r.ngay_sinh)}
                        {r.so_cmt ? ` · ${r.so_cmt}` : ""}
                    </div>
                </div>
            ),
        },
        {
            title: "Loại",
            dataIndex: "loai",
            width: 80,
            align: "center",
            render: (v) => (v === "moto" ? <Tag color="purple">Mô tô</Tag> : <Tag color="blue">Ô tô</Tag>),
        },
        { title: "Hạng", dataIndex: "hang_gplx", width: 65, align: "center" },
        {
            title: "Kỳ sát hạch",
            width: 170,
            render: (_, r) => (
                <div>
                    <div className="font-medium">{r.ten_ky_sh || r.ma_ky_sh}</div>
                    <div className="text-xs text-gray-500">{formatDate(r.ngay_sh)}</div>
                </div>
            ),
        },
        { title: "SBD", dataIndex: "so_bao_danh", width: 60, align: "center", render: formatSbd },
        { title: "Kết quả", dataIndex: "ket_qua", width: 150, align: "center", render: (v) => <KetQuaTag value={v} /> },
        {
            title: "",
            width: 70,
            align: "center",
            render: (_, r) => (
                <Button size="small" type="link" onClick={() => onChon(r)}>
                    Xem
                </Button>
            ),
        },
    ];

    return (
        <Modal
            title={`Tìm học viên trong tất cả các kỳ (ô tô + mô tô) — "${tuKhoa}"`}
            open={open}
            onCancel={onClose}
            footer={null}
            width={960}
            destroyOnHidden
        >
            <div className="mb-2 text-[13px] text-gray-500">
                {isFetching
                    ? "Đang tìm..."
                    : `Tìm thấy ${data?.tong || 0} lượt thi${data?.tong > rows.length ? ` (hiển thị ${rows.length} lượt mới nhất)` : ""}. Có nhiều học viên khớp — bấm vào dòng để mở.`}
            </div>
            <Table
                rowKey={(r) => `${r.ma_ky_sh}-${r.id}`}
                size="small"
                loading={isFetching}
                columns={columns}
                dataSource={rows}
                pagination={rows.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
                onRow={(r) => ({ onClick: () => onChon(r), style: { cursor: "pointer" } })}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không tìm thấy học viên" /> }}
            />
        </Modal>
    );
};

export default TimHocVienModal;
