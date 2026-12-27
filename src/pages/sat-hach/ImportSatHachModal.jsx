import React, { useState } from "react";
import { Alert, DatePicker, Modal, Progress, Table, Tag, Typography, Upload, message } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { importXmlSatHach, xemTruocImportSatHach } from "../../apis/apiSatHach";

const { Text } = Typography;

const LOAI_FILE = {
    danh_sach: { label: "Danh sách thi", color: "blue" },
    ly_thuyet: { label: "Lý thuyết", color: "geekblue" },
    mo_phong: { label: "Mô phỏng", color: "purple" },
    sa_hinh: { label: "Sa hình / Thực hành", color: "green" },
    duong_truong: { label: "Đường trường", color: "orange" },
};

const NGUON_NGAY = {
    file_tong: "Lấy từ file tổng (danh sách thi)",
    da_luu: "Ngày đã lưu của kỳ",
    ten_file: "Lấy từ tên file — chưa có file tổng",
};

const fmt = (d) => (d ? dayjs(d).format("DD/MM/YYYY") : "");

/**
 * Bước 1: chọn file → đọc thử (không ghi DB).
 * Bước 2: hỏi lại ngày thi của từng kỳ (mặc định ngày trong file tổng), cho sửa rồi mới import.
 */
const ImportSatHachModal = ({ oto = false, open, onClose, onImported }) => {
    const tenLoai = oto ? "ô tô" : "mô tô";
    const [fileList, setFileList] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [percent, setPercent] = useState(0);
    const [xemTruoc, setXemTruoc] = useState(null); // { ky, loi }
    const [ngayKy, setNgayKy] = useState({}); // ma_ky_sh -> dayjs
    const [result, setResult] = useState(null);

    const reset = () => {
        setFileList([]);
        setResult(null);
        setXemTruoc(null);
        setNgayKy({});
        setPercent(0);
    };

    const handleClose = () => {
        if (uploading) return;
        reset();
        onClose();
    };

    const files = () => fileList.map((f) => f.originFileObj || f);

    const handleXemTruoc = async () => {
        if (fileList.length === 0) {
            message.warning("Vui lòng chọn file XML!");
            return;
        }
        setUploading(true);
        setPercent(0);
        try {
            const data = await xemTruocImportSatHach(files(), setPercent);
            if (!data.ky?.length) {
                message.error(data.loi?.[0]?.loi || "Không đọc được kỳ sát hạch nào trong file");
                return;
            }
            setXemTruoc(data);
            setNgayKy(Object.fromEntries(data.ky.map((k) => [k.ma_ky_sh, k.ngay_de_xuat ? dayjs(k.ngay_de_xuat) : null])));
        } catch (err) {
            message.error(err?.response?.data?.message || err.message || "Không đọc được file");
        } finally {
            setUploading(false);
        }
    };

    const thieuNgay = xemTruoc?.ky?.some((k) => !ngayKy[k.ma_ky_sh]);

    const doImport = async () => {
        setUploading(true);
        setPercent(0);
        try {
            const ngayTheoKy = Object.fromEntries(Object.entries(ngayKy).map(([k, v]) => [k, v.format("YYYY-MM-DD")]));
            const res = await importXmlSatHach(files(), ngayTheoKy, setPercent);
            const data = res?.data?.data;
            setResult(data);
            setFileList([]);
            const loi = data?.files?.filter((f) => f.loi).length || 0;
            if (loi) message.warning(`Import xong, ${loi} file bị lỗi`);
            else message.success("Import dữ liệu sát hạch thành công!");
            onImported?.(data);
        } catch (err) {
            message.error(err?.response?.data?.message || err.message || "Import thất bại");
        } finally {
            setUploading(false);
        }
    };

    const handleXacNhan = () => {
        if (thieuNgay) {
            message.warning("Chọn ngày thi cho tất cả các kỳ");
            return;
        }
        Modal.confirm({
            title: "Chắc chắn lấy ngày thi này?",
            content: (
                <div className="mt-1 space-y-1">
                    {xemTruoc.ky.map((k) => (
                        <div key={k.ma_ky_sh}>
                            Kỳ <b>{k.ten_ky_sh || k.ma_ky_sh}</b>: ngày thi <b>{ngayKy[k.ma_ky_sh].format("DD/MM/YYYY")}</b>
                        </div>
                    ))}
                </div>
            ),
            okText: "Chắc chắn, import",
            cancelText: "Xem lại",
            onOk: doImport,
        });
    };

    const ketQuaColumns = [
        { title: "File", dataIndex: "ten_file", ellipsis: true },
        {
            title: "Nhận diện",
            dataIndex: "loai",
            width: 170,
            render: (loai) =>
                (loai || []).map((l) => (
                    <Tag key={l} color={LOAI_FILE[l]?.color}>{LOAI_FILE[l]?.label || l}</Tag>
                )),
        },
        {
            title: "Kết quả",
            width: 200,
            render: (_, r) =>
                r.loi ? (
                    <Text type="danger">{r.loi}</Text>
                ) : (
                    <Text>
                        {r.so_thi_sinh} thí sinh ({r.inserted} mới, {r.updated} cập nhật)
                    </Text>
                ),
        },
    ];

    const kyColumns = [
        {
            title: "Kỳ sát hạch",
            render: (_, k) => (
                <div>
                    <div className="font-medium">{k.ten_ky_sh || k.ma_ky_sh}</div>
                    {k.ten_ky_sh && <div className="text-xs text-gray-500">{k.ma_ky_sh}</div>}
                    <div className="text-xs text-gray-500">
                        {k.so_thi_sinh} thí sinh{k.so_moto ? ` · ${k.so_moto} mô tô` : ""}
                        {k.so_moto < k.so_thi_sinh ? ` · ${k.so_thi_sinh - k.so_moto} ô tô` : ""}
                    </div>
                    {(oto ? k.so_moto === k.so_thi_sinh : k.so_moto === 0) && k.so_thi_sinh > 0 && (
                        <div className="text-xs text-orange-600">
                            Kỳ này không có thí sinh {tenLoai} — sẽ hiện ở trang Sát hạch {oto ? "mô tô" : "ô tô"}
                        </div>
                    )}
                </div>
            ),
        },
        {
            title: "File",
            width: 220,
            render: (_, k) =>
                k.files.map((f) => (
                    <div key={f.ten_file} className="text-xs">
                        <span className="text-gray-600">{f.ten_file}</span>{" "}
                        {f.loai.map((l) => (
                            <Tag key={l} color={LOAI_FILE[l]?.color} className="!mr-1 !text-[11px]">{LOAI_FILE[l]?.label || l}</Tag>
                        ))}
                    </div>
                )),
        },
        {
            title: "Ngày thi",
            width: 220,
            render: (_, k) => {
                const v = ngayKy[k.ma_ky_sh];
                const doiNgayDaLuu = k.ngay_da_luu && v && v.format("YYYY-MM-DD") !== k.ngay_da_luu;
                return (
                    <div>
                        <DatePicker
                            value={v}
                            onChange={(d) => setNgayKy((s) => ({ ...s, [k.ma_ky_sh]: d }))}
                            format="DD/MM/YYYY"
                            status={v ? undefined : "error"}
                            placeholder="Chọn ngày thi"
                        />
                        <div className="mt-0.5 text-xs text-gray-500">
                            {k.nguon_ngay ? NGUON_NGAY[k.nguon_ngay] : "Không tìm thấy ngày trong file — hãy chọn"}
                        </div>
                        {doiNgayDaLuu && (
                            <div className="text-xs text-orange-600">Đổi ngày đã lưu ({fmt(k.ngay_da_luu)})</div>
                        )}
                    </div>
                );
            },
        },
    ];

    const buoc = result ? "ket_qua" : xemTruoc ? "xac_nhan" : "chon";

    return (
        <Modal
            title={`Import dữ liệu ngày thi sát hạch ${tenLoai}`}
            open={open}
            onCancel={handleClose}
            onOk={buoc === "ket_qua" ? handleClose : buoc === "xac_nhan" ? handleXacNhan : handleXemTruoc}
            okText={buoc === "ket_qua" ? "Đóng" : buoc === "xac_nhan" ? "Import" : "Tiếp tục"}
            okButtonProps={{ disabled: buoc === "xac_nhan" && thieuNgay }}
            cancelText={buoc === "xac_nhan" ? "Chọn lại file" : "Hủy"}
            cancelButtonProps={{
                style: buoc === "ket_qua" ? { display: "none" } : undefined,
                onClick: buoc === "xac_nhan" && !uploading ? () => setXemTruoc(null) : handleClose,
            }}
            confirmLoading={uploading}
            width={buoc === "xac_nhan" ? 820 : 720}
            destroyOnHidden
        >
            {buoc === "ket_qua" && (
                <Table rowKey="ten_file" size="small" pagination={false} columns={ketQuaColumns} dataSource={result.files} />
            )}

            {buoc === "xac_nhan" && (
                <>
                    <Alert
                        type="warning"
                        showIcon
                        className="mb-3"
                        title="Kiểm tra lại ngày thi trước khi import"
                        description="Ngày thi mặc định lấy theo file tổng (danh sách thi). Có thể sửa ngày rồi bấm Import."
                    />
                    <Table rowKey="ma_ky_sh" size="small" pagination={false} columns={kyColumns} dataSource={xemTruoc.ky} />
                    {xemTruoc.loi?.length > 0 && (
                        <Alert
                            type="error"
                            className="mt-3"
                            title="Một số file không đọc được (sẽ bị bỏ qua)"
                            description={xemTruoc.loi.map((l) => (
                                <div key={l.ten_file}>{l.ten_file}: {l.loi}</div>
                            ))}
                        />
                    )}
                </>
            )}

            {buoc === "chon" && (
                <>
                    <Alert
                        type="info"
                        showIcon
                        className="mb-3"
                        title="Chọn cùng lúc các file XML của ngày thi"
                        description={
                            <span>
                                File danh sách thi (<Text code>SAT_HACH</Text>), file lý thuyết, sa hình / thực hành, đường trường
                                (<Text code>DULIEU_SATHACH</Text>). Hệ thống tự nhận diện từng loại; bước sau sẽ hỏi lại ngày thi
                                (lấy theo file tổng) trước khi lưu.
                            </span>
                        }
                    />
                    <Upload.Dragger
                        multiple
                        accept=".xml"
                        fileList={fileList}
                        beforeUpload={() => false}
                        onChange={({ fileList: list }) => setFileList(list)}
                        disabled={uploading}
                    >
                        <p className="ant-upload-drag-icon">
                            <InboxOutlined />
                        </p>
                        <p className="ant-upload-text">Kéo thả hoặc bấm để chọn file XML</p>
                        <p className="ant-upload-hint">Tối đa 10 file, mỗi file ≤ 100MB</p>
                    </Upload.Dragger>
                </>
            )}

            {uploading && (
                <div className="mt-3">
                    <Progress percent={percent} status="active" />
                    {percent === 100 && <Text type="secondary">Đang đọc / lưu dữ liệu...</Text>}
                </div>
            )}
        </Modal>
    );
};

export default ImportSatHachModal;
