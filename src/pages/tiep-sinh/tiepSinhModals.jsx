import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, DatePicker, Empty, Form, Input, Modal, QRCode, Spin, Tabs, Upload, message } from "antd";
import { SyncOutlined, SettingOutlined, DownloadOutlined, InboxOutlined } from "@ant-design/icons";
import { FaDesktop } from "react-icons/fa";
import dayjs from "dayjs";
import {
  getCauHinhTiepSinh, luuCauHinhTiepSinh, dongBoGoogleSheetTiepSinh, importExcelTiepSinh, errMsg,
} from "../../apis/apiTiepSinh";
import { BLUE, BLUE_DARK } from "./tiepSinhShared";

// ─── Modal cấu hình / đồng bộ / QR ─────────────────────────────
export function CauHinhModal({ open, onClose }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["tiep-sinh-cau-hinh"], queryFn: getCauHinhTiepSinh, enabled: open });
  useEffect(() => {
    if (open && data?.data) form.setFieldsValue(data.data);
  }, [open, data, form]);
  const save = async () => {
    setSaving(true);
    try {
      await luuCauHinhTiepSinh(form.getFieldsValue());
      qc.invalidateQueries({ queryKey: ["tiep-sinh-cau-hinh"] });
      message.success("Đã lưu cấu hình");
      onClose();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open={open} onCancel={onClose} onOk={save} okText="Lưu" confirmLoading={saving} title="Cấu hình tiếp nhận hồ sơ" destroyOnHidden width={640}>
      <Form form={form} layout="vertical">
        {/* Mô tô và ô tô: mỗi bên 1 Google Form + 1 Google Sheet nhận câu trả lời (forceRender: lưu đủ cả 2 tab) */}
        <Tabs
          items={[["", "Form mô tô"], ["_oto", "Form ô tô"]].map(([sau, ten]) => ({
            key: sau || "moto",
            label: ten,
            forceRender: true,
            children: <NguonForm sau={sau} />,
          }))}
        />
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
          Bảng giá học phí, phí khám sức khoẻ và giảm trừ GPLX do <b>Phòng Kế toán</b> cài đặt (màn Kế toán → <b>Cài đặt giá</b>).
        </div>
      </Form>
    </Modal>
  );
}

/** Các ô cấu hình 1 nguồn Google Form / Sheet ("" = mô tô, "_oto" = ô tô) */
function NguonForm({ sau }) {
  const loai = sau ? "ô tô" : "mô tô";
  return (
    <>
      <Form.Item name={`google_form_url${sau}`} label={`Link biểu mẫu Google Form cho học viên ${loai} tự khai`} extra="Dùng để tạo mã QR dán tại phòng tiếp sinh và mở trên máy tính khai hồ sơ.">
        <Input placeholder="https://forms.gle/..." />
      </Form.Item>
      <Form.Item name={`spreadsheet_id${sau}`} label="Google Sheet nhận câu trả lời (link hoặc ID)"
        extra="Chia sẻ Sheet “Bất kỳ ai có đường liên kết — Người xem”, hoặc chia sẻ cho tài khoản Google máy chủ đang dùng, hoặc dùng Apps Script bên dưới.">
        <Input placeholder="https://docs.google.com/spreadsheets/d/..../edit#gid=0" />
      </Form.Item>
      <Form.Item name={`gid${sau}`} label="gid của tab (để trống = tab đầu tiên)">
        <Input placeholder="0" />
      </Form.Item>
      <Form.Item name={`apps_script_url${sau}`} label="Link Apps Script của Sheet (Web app /exec)" extra="Đọc Sheet bằng chính tài khoản Google tạo script — không cần cấp quyền cho máy chủ. Ưu tiên dùng khi có.">
        <Input placeholder="https://script.google.com/macros/s/..../exec" />
      </Form.Item>
      <Form.Item name={`apps_script_key${sau}`} label="Mã bí mật Apps Script (giống KEY trong script)">
        <Input.Password placeholder="KEY" />
      </Form.Item>
    </>
  );
}

function KetQuaDongBo({ r }) {
  if (!r) return null;
  return (
    <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        <div>Tổng dòng: <b>{r.tong_dong}</b></div>
        <div className="text-green-600">Thêm mới: <b>{r.them_moi}</b></div>
        <div className="text-blue-600">Bổ sung: <b>{r.bo_sung}</b></div>
        <div className="text-slate-500">Bỏ qua: <b>{r.bo_qua_trung + r.bo_qua_cu}</b></div>
      </div>
      {r.trung_cccd > 0 && (
        <div className="mt-2 text-amber-600">⚠ {r.trung_cccd} hồ sơ mới trùng CCCD với hồ sơ đã có — vẫn nhập, có biểu tượng cảnh báo trong danh sách để kiểm tra</div>
      )}
      {r.nguon?.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {r.nguon.map((n) => (
            <div key={n.luong} className={n.ok ? "text-slate-600" : "text-red-500"}>
              <b>Form {n.ten.toLowerCase()}:</b> {n.ok ? `${n.tong_dong} dòng · thêm ${n.them_moi} · bổ sung ${n.bo_sung}` : n.loi}
            </div>
          ))}
        </div>
      )}
      {r.loi?.length > 0 && <div className="mt-2 text-red-500">{r.loi.slice(0, 5).join("; ")}</div>}
    </div>
  );
}

export function DongBoModal({ open, onClose, onDone }) {
  const [tuNgay, setTuNgay] = useState(dayjs());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (open) setResult(null);
  }, [open]);
  const sync = async () => {
    setLoading(true);
    try {
      const res = await dongBoGoogleSheetTiepSinh({ tu_ngay: tuNgay?.format("YYYY-MM-DD") });
      setResult(res.data);
      message.success(`Đồng bộ xong: thêm ${res.data.them_moi} hồ sơ`);
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  const upload = async (file) => {
    setLoading(true);
    try {
      const res = await importExcelTiepSinh(file, tuNgay?.format("YYYY-MM-DD"));
      setResult(res.data);
      message.success(`Import xong: thêm ${res.data.them_moi} hồ sơ`);
      onDone();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setLoading(false);
    }
    return false;
  };
  return (
    <Modal open={open} onCancel={onClose} footer={null} title="Đồng bộ hồ sơ học viên tự khai" destroyOnHidden width={560}>
      <div className="mb-3 flex items-center gap-2 text-sm">
        <span>Lấy hồ sơ khai từ ngày</span>
        <DatePicker value={tuNgay} onChange={setTuNgay} format="DD/MM/YYYY" allowClear={false} />
      </div>
      <Tabs
        items={[
          {
            key: "sheet",
            label: "Từ Google Sheet",
            children: (
              <div>
                <p className="text-sm text-slate-500">Đọc trực tiếp Google Sheet mô tô và ô tô đã cấu hình. Hồ sơ trùng CCCD chỉ được điền thêm các trường còn trống.</p>
                <Button type="primary" icon={<SyncOutlined spin={loading} />} loading={loading} onClick={sync} style={{ background: BLUE }}>
                  Đồng bộ ngay
                </Button>
              </div>
            ),
          },
          {
            key: "excel",
            label: "Từ file Excel",
            children: (
              <Upload.Dragger accept=".xlsx,.xls" showUploadList={false} beforeUpload={upload} disabled={loading}>
                <p className="text-3xl" style={{ color: BLUE }}><InboxOutlined /></p>
                <p>Kéo thả hoặc bấm chọn file Excel tải về từ Google Sheet / Google Form</p>
              </Upload.Dragger>
            ),
          },
        ]}
      />
      <KetQuaDongBo r={result} />
    </Modal>
  );
}

function QrForm({ url, oto }) {
  const id = `qr-khai-ho-so${oto ? "-oto" : ""}`;
  return (
    <div id={id} className="flex flex-col items-center gap-3 text-center">
      <div className="text-lg font-bold" style={{ color: BLUE_DARK }}>QUÉT MÃ ĐỂ KHAI HỒ SƠ HỌC LÁI XE {oto ? "Ô TÔ" : "MÔ TÔ"}</div>
      <QRCode value={url} size={260} color={BLUE_DARK} bordered={false} />
      <div className="break-all text-xs text-slate-400">{url}</div>
      <div className="flex gap-2">
        <Button icon={<FaDesktop />} onClick={() => window.open(url, "_blank", "noopener")}>Mở trên máy này</Button>
        <Button icon={<DownloadOutlined />} onClick={() => {
          const canvas = document.querySelector(`#${id} canvas`);
          if (!canvas) return;
          const a = document.createElement("a");
          a.href = canvas.toDataURL("image/png");
          a.download = `QR-khai-ho-so-${oto ? "o-to" : "mo-to"}.png`;
          a.click();
        }}>Tải ảnh QR</Button>
      </div>
    </div>
  );
}

export function QrKhaiModal({ open, onClose, onConfig }) {
  const { data, isLoading } = useQuery({ queryKey: ["tiep-sinh-cau-hinh"], queryFn: getCauHinhTiepSinh, enabled: open });
  const forms = [
    { key: "moto", label: "Mô tô", url: data?.data?.google_form_url, oto: false },
    { key: "oto", label: "Ô tô", url: data?.data?.google_form_url_oto, oto: true },
  ].filter((f) => f.url);
  return (
    <Modal open={open} onCancel={onClose} footer={null} title="Mã QR biểu mẫu khai hồ sơ" destroyOnHidden width={440}>
      {isLoading ? (
        <div className="py-10 text-center"><Spin /></div>
      ) : !forms.length ? (
        <Empty description="Chưa cấu hình link Google Form">
          <Button onClick={onConfig} icon={<SettingOutlined />}>Cấu hình</Button>
        </Empty>
      ) : forms.length === 1 ? (
        <QrForm url={forms[0].url} oto={forms[0].oto} />
      ) : (
        <Tabs centered items={forms.map((f) => ({ key: f.key, label: f.label, children: <QrForm url={f.url} oto={f.oto} /> }))} />
      )}
    </Modal>
  );
}
