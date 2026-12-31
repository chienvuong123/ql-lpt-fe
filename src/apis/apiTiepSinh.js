import axios from "axios";
import { baseURL } from "../constants/base";

const api = axios.create({ baseURL: `${baseURL}/tiep-sinh` });

// Gửi tên người thao tác để lưu lịch sử hồ sơ
api.interceptors.request.use((config) => {
  const name = sessionStorage.getItem("name") || sessionStorage.getItem("username");
  if (name) config.headers["X-User-Name"] = encodeURIComponent(name);
  // Token đăng nhập: máy chủ dùng để kiểm tra quyền admin (vd. thêm CTV)
  const token = sessionStorage.getItem("userToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const unwrap = (p) => p.then((r) => r.data);

export const getThongKeTiepSinh = (params) => unwrap(api.get("/thong-ke", { params }));
export const getDemCanXuLy = () => unwrap(api.get("/dem-can-xu-ly"));
export const getDanhSachHoSo = (params) => unwrap(api.get("/ho-so", { params }));
export const getChiTietHoSo = (id) => unwrap(api.get(`/ho-so/${id}`));
export const taoHoSo = (body) => unwrap(api.post("/ho-so", body));
export const capNhatHoSo = (id, body) => unwrap(api.put(`/ho-so/${id}`, body));
export const xoaHoSo = (id) => unwrap(api.delete(`/ho-so/${id}`));
export const capNhatAnhHoSo = (id, anh) => unwrap(api.put(`/ho-so/${id}/anh`, { anh }));
export const anHangDoiHoSo = (id, an = true) => unwrap(api.post(`/ho-so/${id}/an-hang-doi`, { an }));
/** body.xac_nhan = true: duyệt có điều kiện khi hồ sơ còn thiếu/sai (vào mục "Cần bổ sung") */
export const duyetHoSo = (id, body = {}) => unwrap(api.post(`/ho-so/${id}/duyet`, body));
export const traBoSungHoSo = (id, ly_do) => unwrap(api.post(`/ho-so/${id}/tra-bo-sung`, { ly_do }));
export const moLaiHoSo = (id) => unwrap(api.post(`/ho-so/${id}/mo-lai`));
export const ghiNhanInHoSo = (id) => unwrap(api.post(`/ho-so/${id}/in`));
// Đầu mối tuyển sinh chuẩn (gợi ý)
/** Hồ sơ đã xoá trong ky ngày gần nhất */
export const getDaXoaTiepSinh = (params) => unwrap(api.get("/da-xoa", { params }));
export const getDauMoiTiepSinh = () => unwrap(api.get("/dau-moi"));
export const xoaDauMoiTiepSinh = (ten) => unwrap(api.post("/dau-moi/xoa", { ten }));
// Nghiệp vụ sau duyệt
export const chuyenHocPhiHoSo = (id, body) => unwrap(api.post(`/ho-so/${id}/chuyen-hoc-phi`, body));
export const chuyenHangHoSo = (id, body) => unwrap(api.post(`/ho-so/${id}/chuyen-hang`, body));
export const getLichSuChuyenHang = (id) => unwrap(api.get(`/ho-so/${id}/chuyen-hang`));
export const getAnhChuyenHang = (ycId) => unwrap(api.get(`/chuyen-hang/${ycId}/anh`));
export const chuyenPhiKhamHoSo = (id, body) => unwrap(api.post(`/ho-so/${id}/chuyen-phi-kham`, body));
export const boHocHoSo = (id, body) => unwrap(api.post(`/ho-so/${id}/bo-hoc`, body));
export const chietKhauHoSo = (id, body) => unwrap(api.put(`/ho-so/${id}/chiet-khau`, body));
export const getCauHinhTiepSinh =() => unwrap(api.get("/cau-hinh"));
export const luuCauHinhTiepSinh = (body) => unwrap(api.put("/cau-hinh", body));
export const dongBoGoogleSheetTiepSinh = (body) => unwrap(api.post("/dong-bo-google-sheet", body));
/** OCR ảnh CCCD (tối đa 2 ảnh) -> { data, text, do_tin_cay } */
export const ocrAnhCccd = (files) => {
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  return unwrap(api.post("/ocr-cccd", fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 300000 }));
};

export const importExcelTiepSinh = (file, tu_ngay) => {
  const fd = new FormData();
  fd.append("file", file);
  if (tu_ngay) fd.append("tu_ngay", tu_ngay);
  return unwrap(api.post("/import-excel", fd, { headers: { "Content-Type": "multipart/form-data" } }));
};

export const errMsg = (err, fallback = "Có lỗi xảy ra") =>
  err?.response?.data?.message || err?.message || fallback;

// Nộp kế toán: hồ sơ đã duyệt (đã thu tiền) chưa gửi -> gửi theo đợt
export const getNopKeToanTiepSinh = (params) => unwrap(api.get("/nop-ke-toan", { params }));
export const nopKeToanTiepSinh = (body) => unwrap(api.post("/nop-ke-toan", body));

// Phòng kế toán: thu phí hồ sơ tiếp sinh đã nộp KT
export const getKtThongKe = (params) => unwrap(api.get("/ke-toan/thong-ke", { params }));
export const getKtDemCanXuLy = () => unwrap(api.get("/ke-toan/dem-can-xu-ly"));
export const getKtDanhSach = (params) => unwrap(api.get("/ke-toan/ho-so", { params }));
/** Hoàn tác 1 lần thu (thu nhầm học viên) — bắt buộc lý do */
export const ktHoanTacThu = (id, body) => unwrap(api.post(`/ke-toan/ho-so/${id}/hoan-tac`, body));
export const getKtPhieuHoanTac = (id) => unwrap(api.get(`/ke-toan/ho-so/${id}/hoan-tac`));
export const getKtSoPhieu = () => unwrap(api.get("/ke-toan/so-phieu"));
export const getKtChiTiet = (id) => unwrap(api.get(`/ke-toan/ho-so/${id}`));
export const ktThuPhi = (id, body) => unwrap(api.post(`/ke-toan/ho-so/${id}/thu-phi`, body));
export const ktThuGop = (body) => unwrap(api.post(`/ke-toan/thu-gop`, body));
export const getKtLichSuXuLy = (params) => unwrap(api.get(`/ke-toan/lich-su-xu-ly`, { params }));
export const ktChietKhau = (id, body) => unwrap(api.put(`/ke-toan/ho-so/${id}/chiet-khau`, body));
// Đợt gửi từ tiếp sinh: kế toán duyệt thu theo đợt (duyệt xong -> khoá dữ liệu hồ sơ)
export const getKtDot = (params) => unwrap(api.get("/ke-toan/dot", { params }));
export const getKtChiTietDot = (id, params) => unwrap(api.get(`/ke-toan/dot/${id}`, { params }));
/** Phiếu thu đã thu của mọi đợt theo bên gửi ({ nguon, loai }) */
export const getKtPhieuThuDot = (params) => unwrap(api.get("/ke-toan/dot-phieu-thu", { params }));
export const ktDuyetDot = (id, ids, khoan) => unwrap(api.post(`/ke-toan/dot/${id}/duyet`, { ids, khoan }));
export const ktDuyetBoHoc = (id, ids, ghi_chu) => unwrap(api.post(`/ke-toan/dot/${id}/duyet-bo-hoc`, { ids, ghi_chu }));
// Chuyển hạng: tiếp sinh báo lên, kế toán duyệt (thu thêm / hoàn tiền)
export const getKtChuyenHang = (params) => unwrap(api.get("/ke-toan/chuyen-hang", { params }));
export const ktDuyetChuyenHang = (id, body) => unwrap(api.post(`/ke-toan/chuyen-hang/${id}/duyet`, body));
// Đào tạo — xếp lớp học viên (chỉ HV kế toán đã thu đủ tiền)
export const getXlDuDieuKien = (params) => unwrap(api.get("/xep-lop/du-dieu-kien", { params }));
export const getXlLop = (params) => unwrap(api.get("/xep-lop/lop", { params }));
export const getXlChiTietLop = (id) => unwrap(api.get(`/xep-lop/lop/${id}`));
export const xlTaoLop = (body) => unwrap(api.post("/xep-lop/lop", body));
export const xlSuaLop = (id, body) => unwrap(api.put(`/xep-lop/lop/${id}`, body));
export const xlXoaLop = (id) => unwrap(api.delete(`/xep-lop/lop/${id}`));
export const xlThemVaoLop = (id, ids) => unwrap(api.post(`/xep-lop/lop/${id}/them`, { ids }));
// Vào khóa ô tô: setup GV – xe, xếp lớp theo nhóm GV
export const getOtoXe = (hang) => unwrap(api.get("/xep-lop/oto/xe", { params: { hang } }));
export const getOtoGiaoVien = (params) => unwrap(api.get("/xep-lop/oto/giao-vien", { params }));
export const otoLuuGiaoVien = (body) => unwrap(api.put("/xep-lop/oto/giao-vien", body));
export const otoXoaGiaoVien = (id) => unwrap(api.delete(`/xep-lop/oto/giao-vien/${id}`));
/** nhom = [{ giao_vien, xe, xe_b1, ids }] */
export const otoThemVaoLop = (id, nhom) => unwrap(api.post(`/xep-lop/oto/lop/${id}/them`, { nhom }));
export const getOtoKiemTra = (id) => unwrap(api.get(`/xep-lop/oto/lop/${id}/kiem-tra`));
export const otoPhanCong = (id, body) => unwrap(api.post(`/xep-lop/oto/lop/${id}/phan-cong`, body));
export const otoSuaXeNhom = (id, nhomId, body) => unwrap(api.put(`/xep-lop/oto/lop/${id}/nhom/${nhomId}`, body));
export const getXlTraCuu = (ma) => unwrap(api.get("/xep-lop/tra-cuu", { params: { ma } }));
export const getXlDauMoi = () => unwrap(api.get("/xep-lop/dau-moi"));
export const xlLuuDauMoi = (body) => unwrap(api.put("/xep-lop/dau-moi", body));
export const getXlChiTietDauMoi = (ten) => unwrap(api.get("/xep-lop/dau-moi/chi-tiet", { params: { ten } }));
export const xlDoiDauMoi = (ids, dau_moi) => unwrap(api.post("/xep-lop/dau-moi/doi", { ids, dau_moi }));
export const xlSuaHocVienCtv = (id, body) => unwrap(api.put(`/xep-lop/dau-moi/hoc-vien/${id}`, body));
export const xlXoaHocVienCtv = (ids) => unwrap(api.post("/xep-lop/dau-moi/xoa-hoc-vien", { ids }));
export const xlBoCtv = (ten) => unwrap(api.post("/xep-lop/dau-moi/bo-ctv", { ten }));
export const xlQuetQr = (id, ma, extra = {}) => unwrap(api.post(`/xep-lop/lop/${id}/quet`, { ma, ...extra }));
export const xlBoKhoiLop = (id, ids) => unwrap(api.post(`/xep-lop/lop/${id}/bo`, { ids }));
// Popup "Danh sách học viên trong lớp"
export const getLhvDanhSach = (lopId) => unwrap(api.get(`/xep-lop/lop/${lopId}/hoc-vien`));
export const getLhvChiTiet = (id) => unwrap(api.get(`/xep-lop/hoc-vien/${id}`));
export const lhvSua = (id, body) => unwrap(api.put(`/xep-lop/hoc-vien/${id}`, body));
export const lhvDaoTao = (lopId, ids, trang_thai) => unwrap(api.post(`/xep-lop/lop/${lopId}/dao-tao`, { ids, trang_thai }));
export const lhvChuyenLop = (lopId, ids, lop_moi) => unwrap(api.post(`/xep-lop/lop/${lopId}/chuyen-lop`, { ids, lop_moi }));
// Danh sách giáo viên (nhập file XML DSGV của Sở)
// Bảng giá theo thời gian áp dụng (Phòng Kế toán)
export const getBangGia = (params) => unwrap(api.get("/ke-toan/bang-gia", { params })); // params.dau_moi = tên CTV -> bảng giá riêng của CTV
export const getLichSuBangGia = (params) => unwrap(api.get("/ke-toan/bang-gia/lich-su", { params }));
export const themBangGia = (body) => unwrap(api.post("/ke-toan/bang-gia", body));
export const suaBangGia = (id, body) => unwrap(api.put(`/ke-toan/bang-gia/${id}`, body));
export const xoaBangGia = (id) => unwrap(api.delete(`/ke-toan/bang-gia/${id}`));
export const getGiaoVien = (params) => unwrap(api.get("/giao-vien", { params }));
/** Thêm / sửa giáo viên trên phần mềm (ngoài file XML của Sở) */
export const getMaLpTiepTheo = () => unwrap(api.get("/giao-vien/ma-lp-tiep-theo"));
export const themGiaoVien = (body) => unwrap(api.post("/giao-vien", body));
export const suaGiaoVien = (id, body) => unwrap(api.put(`/giao-vien/${id}`, body));
export const anhGiaoVienUrl = (id, v) => `${baseURL}/tiep-sinh/giao-vien/${id}/anh${v ? `?v=${encodeURIComponent(v)}` : ""}`;
export const nhapXmlGiaoVien = (file, onProgress) => {
  const fd = new FormData();
  fd.append("file", file);
  return unwrap(api.post("/giao-vien/nhap-xml", fd, {
    headers: { "Content-Type": "multipart/form-data" }, timeout: 600000,
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
  }));
};
export const anhHocVienUrl = (id, w, v) => `${baseURL}/tiep-sinh/xep-lop/hoc-vien/${id}/anh?${new URLSearchParams({ ...(w ? { w } : {}), ...(v ? { v } : {}) })}`;
/** Xuất Excel lớp (có ảnh HV); thu_muc = kèm thư mục ảnh -> file .zip. Trả { blob, filename } */
export const lhvXuatExcel = async (lopId, body) => {
  try {
    const r = await api.post(`/xep-lop/lop/${lopId}/xuat-excel`, body, { responseType: "blob", timeout: 300000 });
    const m = /filename="?([^";]+)"?/.exec(r.headers["content-disposition"] || "");
    return { blob: r.data, filename: m ? decodeURIComponent(m[1]) : "danh-sach-lop.xlsx" };
  } catch (e) {
    // lỗi trả về dạng blob -> đọc lại JSON để hiện thông báo
    if (e?.response?.data instanceof Blob) {
      try {
        e.response.data = JSON.parse(await e.response.data.text());
      } catch { /* giữ nguyên */ }
    }
    throw e;
  }
};
export const xlVaoKhoa = (id) => unwrap(api.post(`/xep-lop/lop/${id}/vao-khoa`));
// Đào tạo — khai giảng khoá học
export const getKgLop = (params) => unwrap(api.get("/khai-giang/lop", { params }));
export const kgTaoLop = (body) => unwrap(api.post("/khai-giang/lop", body));
export const kgSuaLop = (id, body) => unwrap(api.put(`/khai-giang/lop/${id}`, body));
export const kgKhaiGiang = (id) => unwrap(api.post(`/khai-giang/lop/${id}/khai-giang`));
// Đào tạo — tiến độ đào tạo của lớp
export const getTdLop = (id) => unwrap(api.get(`/tien-do/lop/${id}`));
export const getTdGoiY = (hang) => unwrap(api.get("/tien-do/goi-y", { params: { hang } }));
export const tdLuuThongTin = (id, body) => unwrap(api.put(`/tien-do/lop/${id}`, body));
export const tdTaoNhom = (id, body) => unwrap(api.post(`/tien-do/lop/${id}/nhom`, body));
export const tdSuaNhom = (id, nhomId, body) => unwrap(api.put(`/tien-do/lop/${id}/nhom/${nhomId}`, body));
/** Lý thuyết: 1 giáo viên phụ trách cả lớp { gv_ly_thuyet, phong_hoc } */
export const tdLyThuyet = (id, body) => unwrap(api.put(`/tien-do/lop/${id}/ly-thuyet`, body));
export const tdXoaNhom = (id, nhomId) => unwrap(api.delete(`/tien-do/lop/${id}/nhom/${nhomId}`));
export const tdGanNhom = (id, ids, nhomId) => unwrap(api.post(`/tien-do/lop/${id}/gan-nhom`, { ids, nhom_id: nhomId || null }));
export const tdTuDongGhep = (id) => unwrap(api.post(`/tien-do/lop/${id}/tu-dong-ghep`));
export const getTdUngVien = (id, search) => unwrap(api.get(`/tien-do/lop/${id}/ung-vien`, { params: { search } }));
/** body: { kieu: "thay", cu, moi } | { kieu: "them", ids } | { kieu: "bo", ids } */
export const tdDieuChinhHv = (id, body) => unwrap(api.post(`/tien-do/lop/${id}/hoc-vien`, body));
/** Đào tạo gửi kế toán sau khi nhập DS hàng loạt (đợt mã DT...) */
export const xlGuiKeToan = (body) => unwrap(api.post("/xep-lop/gui-ke-toan", body));
export const tdXacThuc = (id, huy = false) => unwrap(api.post(`/tien-do/lop/${id}/xac-thuc`, { huy }));
export const tdDuyetDs = (id, huy = false) => unwrap(api.post(`/tien-do/lop/${id}/duyet-ds`, { huy }));
export const tdLopLyThuyet = (id, body) => unwrap(api.put(`/tien-do/lop/${id}/lop-ly-thuyet`, body));
export const tdGvcn = (id, gvcn) => unwrap(api.put(`/tien-do/lop/${id}/gvcn`, { gvcn }));

// Bộ biểu mẫu in theo thư mục (mỗi luồng Mô-tô / Ô-tô 1 thư mục) — tải lên / bỏ: chỉ admin
/** params: { luong: "moto" | "oto" } hoặc { ho_so: id } */
export const getBieuMau = (params) => unwrap(api.get("/bieu-mau", { params }));
/** Tải thư mục biểu mẫu lên máy chủ: { luong, ten_thu_muc, files: [{ ten, data (base64) }] } */
export const taiLenThuMucBieuMau = (body) => unwrap(api.post("/bieu-mau/tai-len", body));
export const boThuMucBieuMau = (luong) => unwrap(api.delete("/bieu-mau", { params: { luong } }));
