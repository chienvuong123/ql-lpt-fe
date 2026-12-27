import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AutoComplete, Button, Input, Modal, Spin, Tag, Tooltip, message } from "antd";
import { FaFolderOpen, FaMagnifyingGlass } from "react-icons/fa6";
import { getCaiDatBieuMau, quetThuMucBieuMau, luuCaiDatBieuMau, errMsg } from "../../apis/apiTiepSinh";

const NGUON = {
  rieng: { color: "blue", text: "File đã chọn" },
  thu_muc: { color: "cyan", text: "Thư mục đã cài" },
  mac_dinh: { color: "default", text: "Thư mục mặc định" },
  goc: { color: "default", text: "Mẫu gốc" },
};

/**
 * Cài đặt nơi lấy biểu mẫu in: 1 thư mục trên máy chủ + chọn file cho từng mẫu (tên file trong thư mục hoặc đường dẫn đầy đủ).
 * Sửa file Word ở đó -> lần in sau dùng nội dung mới.
 */
export default function CaiDatBieuMauModal({ open, onClose, onSaved }) {
  const qc = useQueryClient();
  const { data, isFetching, refetch } = useQuery({ queryKey: ["bieu-mau-cai-dat"], queryFn: getCaiDatBieuMau, enabled: open, staleTime: 0 });
  const cd = data?.data;
  const [thuMuc, setThuMuc] = useState("");
  const [chon, setChon] = useState({});
  const [dsFile, setDsFile] = useState([]);
  const [quet, setQuet] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!cd) return;
    setThuMuc(cd.thu_muc || "");
    setChon(Object.fromEntries(cd.mau.map((m) => [m.ma, m.chon || ""])));
    setDsFile(cd.ds_file || []);
  }, [cd]);

  const quetThuMuc = async () => {
    if (!thuMuc.trim()) return message.warning("Nhập đường dẫn thư mục");
    setQuet(true);
    try {
      const r = await quetThuMucBieuMau(thuMuc.trim());
      const ds = r?.data?.ds_file || [];
      setDsFile(ds);
      message.success(ds.length ? `Tìm thấy ${ds.length} file Word` : "Thư mục không có file Word (.docx)");
    } catch (e) {
      message.error(errMsg(e, "Không quét được thư mục"));
    } finally {
      setQuet(false);
    }
  };

  const luu = async () => {
    setSaving(true);
    try {
      await luuCaiDatBieuMau({ thu_muc: thuMuc.trim(), file: chon });
      message.success("Đã lưu — lần in sau lấy biểu mẫu theo đường dẫn mới");
      qc.invalidateQueries({ queryKey: ["bieu-mau-cai-dat"] });
      await refetch();
      onSaved?.();
    } catch (e) {
      message.error(errMsg(e, "Lưu cài đặt thất bại"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} width={860} destroyOnHidden
      title={<span className="flex items-center gap-2"><FaFolderOpen className="text-amber-500" /> Cài đặt biểu mẫu in</span>}
      footer={[
        <Button key="huy" onClick={onClose}>Đóng</Button>,
        <Button key="luu" type="primary" loading={saving} onClick={luu}>Lưu cài đặt</Button>,
      ]}>
      <Spin spinning={isFetching && !cd}>
        <Alert type="info" showIcon className="!mb-3 text-[13px]"
          message={<>
            Đường dẫn là thư mục / file trên <b>máy chủ chạy phần mềm</b>. Sửa file Word ở đó rồi lưu, lần in sau dùng nội dung mới (không cần cài lại).
            Giữ nguyên chữ đầu các dòng tự điền (vd “Họ và tên học viên:”, “Tôi là:”, “BÊN B:”) để phần mềm điền dữ liệu.
          </>} />
        <div className="mb-1 text-[13px] font-semibold text-slate-700">Thư mục biểu mẫu</div>
        <div className="flex gap-2">
          <Input value={thuMuc} onChange={(e) => setThuMuc(e.target.value)} onPressEnter={quetThuMuc} allowClear
            placeholder={`vd C:\\Users\\Admin\\Desktop\\Biểu mẫu hồ sơ — để trống: dùng ${cd?.thu_muc_mac_dinh || "thư mục mặc định"}`} />
          <Button icon={<FaMagnifyingGlass />} loading={quet} onClick={quetThuMuc}>Quét thư mục</Button>
        </div>
        {cd?.loi_thu_muc && <div className="mt-1 text-[12.5px] text-red-500">{cd.loi_thu_muc}</div>}

        <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
          <div className="grid grid-cols-[230px_1fr_150px] bg-slate-50 px-3 py-2 text-[12.5px] font-semibold text-slate-600">
            <span>Biểu mẫu</span><span>File sử dụng</span><span>Đang lấy từ</span>
          </div>
          {(cd?.mau || []).map((m) => (
            <div key={m.ma} className="grid grid-cols-[230px_1fr_150px] items-center gap-2 border-t border-slate-100 px-3 py-2">
              <span className="text-[13.5px] font-medium">{m.ten}</span>
              <AutoComplete value={chon[m.ma] || ""} onChange={(v) => setChon((c) => ({ ...c, [m.ma]: v }))} allowClear
                options={dsFile.map((f) => ({ value: f }))}
                filterOption={(inp, o) => o.value.toLowerCase().includes(String(inp).toLowerCase())}
                placeholder={`Mặc định: ${m.file_goc}`} />
              <Tooltip title={m.duong_dan}>
                <span className="flex flex-wrap items-center gap-1">
                  <Tag color={NGUON[m.nguon]?.color} className="!m-0">{NGUON[m.nguon]?.text || m.nguon}</Tag>
                  {m.khac_goc && <Tag color="orange" className="!m-0">Đã sửa</Tag>}
                </span>
              </Tooltip>
            </div>
          ))}
        </div>
        <div className="mt-2 text-[12px] text-slate-500">
          Chọn file trong danh sách sau khi quét thư mục, hoặc gõ đường dẫn đầy đủ tới 1 file .docx. Để trống: dùng file cùng tên mẫu trong thư mục (không có thì dùng mẫu gốc).
        </div>
      </Spin>
    </Modal>
  );
}
