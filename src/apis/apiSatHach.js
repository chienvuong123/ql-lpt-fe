import axios from "axios";
import { baseURL } from "../constants/base";

// Import 1..n file XML của ngày thi; backend tự nhận diện file danh sách / lý thuyết / sa hình / đường trường
// ngayTheoKy: { [ma_ky_sh]: "YYYY-MM-DD" } — ngày thi người dùng đã xác nhận cho từng kỳ
export const importXmlSatHach = (files, ngayTheoKy, onProgress) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    if (ngayTheoKy) formData.append("ngay_theo_ky", JSON.stringify(ngayTheoKy));

    return axios.post(`${baseURL}/sat-hach/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 10 * 60 * 1000,
        onUploadProgress: (e) => {
            const percent = Math.round((e.loaded * 100) / (e.total || 1));
            onProgress?.(percent);
        },
    });
};

// Đọc thử file (không ghi DB): trả các kỳ trong file + ngày thi đề xuất để hỏi lại trước khi import
export const xemTruocImportSatHach = async (files, onProgress) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    const res = await axios.post(`${baseURL}/sat-hach/import/xem-truoc`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 10 * 60 * 1000,
        onUploadProgress: (e) => onProgress?.(Math.round((e.loaded * 100) / (e.total || 1))),
    });
    return res.data?.data || { ky: [], loi: [] };
};

// loai: "oto" | "moto" -> chỉ kỳ / thí sinh / thống kê của loại xe đó
export const getKySatHachList = async (loai) => {
    const response = await axios.get(`${baseURL}/sat-hach/ky`, { params: { loai: loai || undefined } });
    return response.data?.data || [];
};

export const getKetQuaKySatHach = async (maKySh, loai) => {
    const response = await axios.get(`${baseURL}/sat-hach/ky/${encodeURIComponent(maKySh)}`, { params: { loai: loai || undefined } });
    return response.data?.data || null;
};

export const getThongKeCacKySatHach = async (denKy, limit = 5, loai) => {
    const response = await axios.get(`${baseURL}/sat-hach/thong-ke-cac-ky`, {
        params: { den_ky: denKy || undefined, limit, loai: loai || undefined },
    });
    return response.data?.data || [];
};

export const getLichSuSatHach = async ({ soCmt, maDk, loai }) => {
    const response = await axios.get(`${baseURL}/sat-hach/lich-su`, {
        params: { so_cmt: soCmt || undefined, ma_dk: maDk || undefined, loai: loai || undefined },
    });
    return response.data?.data || [];
};

// id: CCCD của học viên (mã đăng ký nếu không có CCCD)
export const getAnhSatHachUrl = (maKySh, id) =>
    `${baseURL}/sat-hach/anh/${encodeURIComponent(maKySh)}/${encodeURIComponent(id)}`;

// Tìm học viên trong tất cả các kỳ (cả ô tô và mô tô)
export const timKiemThiSinhSatHach = async (q) => {
    const response = await axios.get(`${baseURL}/sat-hach/tim-kiem`, { params: { q } });
    return response.data?.data || { tong: 0, rows: [] };
};
