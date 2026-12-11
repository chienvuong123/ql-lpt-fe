// Ảnh minh chứng cho nghiệp vụ (chuyển hạng...): dán ảnh chụp màn hình (Ctrl+V), kéo thả hoặc chọn file.
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState } from "react";
import { Image, Spin, message } from "antd";
import { FaPaste, FaPlus, FaXmark, FaImages } from "react-icons/fa6";
import { getAnhChuyenHang, errMsg } from "../../apis/apiTiepSinh";

const CANH_DAI = 2000; // ảnh chụp màn hình vẫn đọc rõ chữ

/** File ảnh -> data URL JPEG (thu nhỏ cạnh dài tối đa 2000px) */
export function nenAnh(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const k = Math.min(1, CANH_DAI / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; // PNG nền trong suốt -> nền trắng
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh"));
    };
    img.src = url;
  });
}

/**
 * Ô ảnh minh chứng: value = mảng data URL. Đang mở (active) thì Ctrl+V ở bất kỳ đâu cũng dán vào.
 */
export function AnhMinhChungInput({ value = [], onChange, max = 5, active = true }) {
  const inputRef = useRef(null);
  const [keoTha, setKeoTha] = useState(false);
  const valRef = useRef(value);
  useEffect(() => {
    valRef.current = value;
  }, [value]);

  const them = async (files) => {
    const anh = [...(files || [])].filter((f) => /^image\//.test(f.type));
    if (!anh.length) return message.warning("Chỉ nhận file ảnh");
    const con = max - valRef.current.length;
    if (con <= 0) return message.warning(`Tối đa ${max} ảnh minh chứng`);
    try {
      const moi = await Promise.all(anh.slice(0, con).map(nenAnh));
      onChange([...valRef.current, ...moi]);
    } catch (e) {
      message.error(e.message);
    }
  };

  // Dán ảnh chụp màn hình
  useEffect(() => {
    if (!active) return undefined;
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.items || [])].filter((i) => i.kind === "file" && /^image\//.test(i.type)).map((i) => i.getAsFile());
      if (!files.length) return;
      e.preventDefault();
      them(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- them đọc giá trị mới qua ref
  }, [active]);

  return (
    <div>
      <div
        role="button" tabIndex={0}
        onClick={() => inputRef.current?.click()} onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setKeoTha(true); }} onDragLeave={() => setKeoTha(false)}
        onDrop={(e) => { e.preventDefault(); setKeoTha(false); them(e.dataTransfer.files); }}
        className={`flex cursor-pointer items-center justify-center gap-3 rounded-lg border-2 border-dashed px-3 py-3 text-[13px] transition ${keoTha ? "border-violet-500 bg-violet-50" : "border-slate-300 bg-slate-50 hover:border-violet-400"}`}>
        <FaPaste className="text-[20px] text-violet-600" />
        <span className="text-slate-600">
          <b className="text-slate-800">Dán ảnh chụp màn hình (Ctrl+V)</b>, kéo thả hoặc bấm để chọn ảnh · tối đa {max} ảnh
        </span>
      </div>
      <input ref={inputRef} aria-label="Chọn ảnh minh chứng" type="file" accept="image/*" multiple hidden
        onChange={(e) => { them(e.target.files); e.target.value = ""; }} />
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Image.PreviewGroup>
            {value.map((src, i) => (
              <div key={src.slice(-40) + i} className="relative">
                <Image src={src} width={92} height={70} className="rounded-md border object-cover" />
                <button type="button" aria-label="Bỏ ảnh" onClick={() => onChange(value.filter((_, j) => j !== i))}
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[11px] text-white shadow">
                  <FaXmark />
                </button>
              </div>
            ))}
          </Image.PreviewGroup>
          {value.length < max && (
            <button type="button" onClick={() => inputRef.current?.click()} aria-label="Thêm ảnh"
              className="flex h-[70px] w-[92px] items-center justify-center rounded-md border-2 border-dashed border-slate-300 text-slate-400 hover:border-violet-400 hover:text-violet-500">
              <FaPlus />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Nút "Xem N ảnh" — tải ảnh minh chứng của 1 lần chuyển hạng rồi mở xem */
export function XemMinhChung({ ycId, soAnh }) {
  const [anh, setAnh] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mo, setMo] = useState(false);
  if (!soAnh) return <span className="text-[12px] text-slate-400">Không có ảnh</span>;
  const xem = async () => {
    if (anh) return setMo(true);
    setLoading(true);
    try {
      const r = await getAnhChuyenHang(ycId);
      setAnh(r?.data || []);
      setMo(true);
    } catch (e) {
      message.error(errMsg(e, "Không tải được ảnh minh chứng"));
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); xem(); }}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[12.5px] font-semibold text-violet-700 hover:bg-violet-100">
        {loading ? <Spin size="small" /> : <FaImages />} Xem {soAnh} ảnh
      </button>
      {anh && (
        <div className="hidden">
          <Image.PreviewGroup preview={{ open: mo, onOpenChange: setMo }}>
            {anh.map((src, i) => <Image key={i} src={src} />)}
          </Image.PreviewGroup>
        </div>
      )}
    </>
  );
}
