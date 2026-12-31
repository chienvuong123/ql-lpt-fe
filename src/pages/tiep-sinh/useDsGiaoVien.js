import { useQuery } from "@tanstack/react-query";
import { getGiaoVien } from "../../apis/apiTiepSinh";

/** Toàn bộ DS giáo viên của trung tâm (đầu mối tuyển sinh chọn từ đây, kèm ngày sinh để tránh trùng tên) */
export function useDsGiaoVien() {
  const { data, isFetching } = useQuery({
    queryKey: ["tiep-sinh-ds-giao-vien"],
    queryFn: async () => {
      const ds = [];
      for (let page = 1; page <= 20; page++) {
        const r = await getGiaoVien({ page, limit: 500 });
        ds.push(...(r?.data?.data || r?.data || []));
        if (page >= (r?.data?.pagination?.totalPages || r?.pagination?.totalPages || 1)) break;
      }
      return ds.sort((a, b) => String(a.ten || a.ho_ten).localeCompare(String(b.ten || b.ho_ten), "vi") || String(a.ho_ten).localeCompare(String(b.ho_ten), "vi"));
    },
    staleTime: 60000,
  });
  return { ds: data || [], isFetching };
}

