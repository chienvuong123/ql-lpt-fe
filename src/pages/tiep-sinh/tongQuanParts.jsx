/* eslint-disable react-refresh/only-export-components */
import { Tooltip } from "antd";
import { FaMotorcycle, FaCarSide, FaCar, FaTruck, FaCheckCircle, FaClock, FaExclamationCircle, FaBan } from "react-icons/fa";
import { trangThaiHienThi, chiTietTrangThai } from "./tiepSinhShared";
import bannerMoto from "../../assets/banner-moto.webp";
import bannerOto from "../../assets/banner-oto.webp";

// Bảng màu chuẩn theo thiết kế Tổng quan tiếp sinh
export const MAU = {
  sidebar: "#03358D",
  dam: "#0F4BB3",
  chinh: "#1873EB",
  nen: "#E8F1FD",
  nenPhu: "#D8E8FC",
  trang: "#FFFFFF",
  vien: "#CFE0F5",
  chu: "#0F2557",
  chuPhu: "#526583",
  ok: "#16A34A",
  canhBao: "#F59E0B",
  loi: "#E11D48",
  tim: "#7C3AED",
};

// Màu từng hạng khớp 100% với donut chart, bar chart, badge bảng và thẻ Mô-tô/Ô-tô
export const NHOM_HANG = {
  A: {
    label: "A",
    ten: "Hạng A (xe côn tay, xe tay ga A.02)",
    luong: "moto",
    color: "#8B5CF6",
    cardIcon: "#0F6BD8",
    chipBg: "#EDE9FE",
    chipText: "#6D28D9",
    barFrom: "#7C3AED",
    barTo: "#A78BFA",
    tint: "#EAF2FF",
    icon: <FaMotorcycle />,
  },
  A1: {
    label: "A1",
    ten: "Hạng A1",
    luong: "moto",
    color: "#2563EB",
    cardIcon: "#1F82F2",
    chipBg: "#DBEAFE",
    chipText: "#1D4ED8",
    barFrom: "#1D6FEB",
    barTo: "#60A5FA",
    tint: "#E6F1FF",
    icon: <FaMotorcycle />,
  },
  B2: {
    label: "B",
    ten: "Hạng B số sàn (cơ khí)",
    luong: "oto",
    color: "#A855F7",
    cardIcon: "#8B2DF0",
    chipBg: "#F3E8FF",
    chipText: "#7E22CE",
    barFrom: "#7E22CE",
    barTo: "#C084FC",
    tint: "#F4EEFF",
    icon: <FaCarSide />,
  },
  B1: {
    label: "B01",
    ten: "Hạng B số tự động (B01)",
    luong: "oto",
    color: "#76B8EE",
    cardIcon: "#1D74ED",
    chipBg: "#E0F2FE",
    chipText: "#0369A1",
    barFrom: "#2563EB",
    barTo: "#7DD3FC",
    tint: "#EAF4FF",
    icon: <FaCar />,
  },
  C1: {
    label: "C1",
    ten: "Hạng C1 ô tô tải",
    luong: "oto",
    color: "#F59E0B",
    cardIcon: "#F59112",
    chipBg: "#FEF3C7",
    chipText: "#B45309",
    barFrom: "#EA580C",
    barTo: "#FBBF24",
    tint: "#FFF3E0",
    icon: <FaTruck />,
  },
};

export const LUONG = {
  moto: {
    ten: "Mô-tô",
    sub: "(A, A1)",
    nhom: ["A", "A1"],
    icon: <FaMotorcycle />,
    from: "#004EB8",
    mid: "#0E69E8",
    to: "#1E78F0",
    color: "#16A34A",
    banner: bannerMoto,
  },
  oto: {
    ten: "Ô-tô",
    sub: "(B, B01, C1)",
    nhom: ["B2", "B1", "C1"],
    icon: <FaCarSide />,
    from: "#5B21D6",
    mid: "#722ED1",
    to: "#8B3DF5",
    color: "#8B5CF6",
    banner: bannerOto,
  },
};

export const so = (n) => Number(n || 0).toLocaleString("vi-VN");
export const phanTram = (n, t) => (t ? `${((n / t) * 100).toFixed(1).replace(".", ",")}%` : "0,0%");

// Icon dấu tích xanh lớn có hiệu ứng nổi giống ảnh mẫu
export function GreenCheckIcon() {
  return (
    <svg viewBox="0 0 44 44" className="h-[38px] w-[38px] shrink-0" aria-hidden>
      <defs>
        <linearGradient id="tsCheckGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#129443" />
        </linearGradient>
        <filter id="tsCheckGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#16A34A" floodOpacity="0.32" />
        </filter>
      </defs>
      <circle cx="22" cy="22" r="19" fill="rgba(34,197,94,0.12)" />
      <path
        d="M11 23 L18.5 30.5 L34 14"
        fill="none"
        stroke="url(#tsCheckGrad)"
        strokeWidth="5.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#tsCheckGlow)"
      />
    </svg>
  );
}

// Nhãn trạng thái trong bảng — sắc nét theo đúng mẫu ảnh
const STATUS_STYLE = {
  duyet: { label: "Đã duyệt", color: "#15803D", bg: "#DCFCE7", border: "#BBF7D0", icon: <FaCheckCircle className="text-[11px]" /> },
  cho_duyet: { label: "Chờ duyệt", color: "#0369A1", bg: "#DBEAFE", border: "#BFDBFE", icon: <FaClock className="text-[11px]" /> },
  bo_sung: { label: "Cần bổ sung", color: "#B45309", bg: "#FEF3C7", border: "#FDE68A", icon: <FaExclamationCircle className="text-[11px]" /> },
  bo_hoc: { label: "Bỏ học", color: "#BE123C", bg: "#FFE4E6", border: "#FECDD3", icon: <FaBan className="text-[11px]" /> },
};

export function OverviewStatusPill({ row }) {
  const key = trangThaiHienThi(row);
  const meta = STATUS_STYLE[key] || STATUS_STYLE.cho_duyet;
  const ct = chiTietTrangThai(row);
  const pill = (
    <span
      className="ts-status-pill border"
      style={{ color: meta.color, background: meta.bg, borderColor: meta.border }}
    >
      {meta.icon}
      {meta.label}
    </span>
  );
  return ct ? <Tooltip title={ct}>{pill}</Tooltip> : pill;
}

// Khung card chuẩn bo tròn mềm, nền trắng sáng nổi trên nền xanh nhạt
export function Card({ title, icon, iconColor = MAU.chinh, extra, children, className = "", bodyClassName = "px-3.5 pb-2.5" }) {
  return (
    <div
      className={`flex min-h-0 flex-col rounded-2xl border bg-white shadow-[0_3px_14px_rgba(15,75,179,0.06)] ${className}`}
      style={{ borderColor: "#D2E2F5" }}
    >
      {title && (
        <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pb-1.5 pt-2.5">
          <div className="flex min-w-0 items-center gap-2 text-[14.5px] font-bold leading-tight" style={{ color: MAU.chu }}>
            <span className="flex shrink-0 items-center text-[16px]" style={{ color: iconColor }}>{icon}</span>
            <span className="truncate">{title}</span>
          </div>
          {extra && <div className="shrink-0">{extra}</div>}
        </div>
      )}
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

// Thẻ KPI tổng quan (không vòng tròn nền cho icon phụ, đúng mẫu ảnh)
export function KpiCard({ icon, value, label, extra, color, from, mid, to, border, active, onClick, dark }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick?.()}
      className="flex min-h-[76px] cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition duration-150 hover:-translate-y-0.5"
      style={{
        background: mid
          ? `linear-gradient(135deg, ${from} 0%, ${mid} 55%, ${to} 100%)`
          : `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
        borderColor: dark ? "#1C6AE3" : border || `${color}45`,
        boxShadow: active
          ? `0 0 0 2px ${dark ? "#60A5FA" : color}, 0 8px 20px ${dark ? "rgba(15,82,199,0.34)" : `${color}2b`}`
          : dark
            ? "0 6px 18px rgba(15,82,199,0.30)"
            : `0 4px 12px ${color}18`,
      }}
    >
      <span
        className="flex shrink-0 items-center justify-center text-[34px] leading-none"
        style={{ color: dark ? "#FFFFFF" : color }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className="text-[26px] font-extrabold leading-none tracking-[-0.02em] tabular-nums"
          style={{ color: dark ? "#FFFFFF" : MAU.chu }}
        >
          {value}
        </div>
        <div
          className="mt-1.5 truncate text-[12.5px] font-medium"
          style={{ color: dark ? "rgba(255,255,255,0.92)" : "#334155" }}
        >
          {label}
        </div>
      </div>
      {extra != null && (
        <div
          className="shrink-0 text-right text-[13px] font-bold leading-tight tabular-nums"
          style={{ color: dark ? "#FFFFFF" : color }}
        >
          {extra}
        </div>
      )}
    </div>
  );
}

// Khối Mô-tô / Ô-tô: thanh tiêu đề gradient có watermark xe + thẻ từng hạng cân đối
export function LuongPanel({ k, theoHang, tongAll, kyLabel, active, nhomChon, onLuong, onNhom }) {
  const l = LUONG[k];
  const tong = l.nhom.reduce((t, h) => t + (theoHang?.[h]?.tong || 0), 0);
  return (
    <div
      className="overflow-hidden rounded-2xl border bg-white shadow-[0_4px_16px_rgba(11,77,171,0.08)]"
      style={{
        borderColor: active ? l.mid : MAU.vien,
        ...(active ? { boxShadow: `0 0 0 2px ${l.mid}, 0 8px 22px ${l.mid}33` } : {}),
      }}
    >
      <Tooltip title={active ? "Bỏ lọc — xem tất cả" : `Chỉ xem hồ sơ ${l.ten}`}>
        <button
          type="button"
          onClick={() => onLuong(k)}
          className="ts-luong-header relative flex h-[48px] w-full items-center gap-2.5 overflow-hidden px-4 text-left transition hover:brightness-105"
          style={{
            background: `linear-gradient(90deg, ${l.from} 0%, ${l.mid} 55%, ${l.to} 100%)`,
            color: "#FFFFFF",
          }}
        >
          <img
            src={l.banner}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
          />
          <span
            className="pointer-events-none absolute inset-0"
            aria-hidden
            style={{
              background:
                "linear-gradient(90deg, rgba(0,0,0,0.06) 0%, transparent 32%, transparent 72%, rgba(0,0,0,0.08) 100%)",
            }}
          />
          <span className="relative text-[28px] leading-none" style={{ color: "#FFFFFF" }}>{l.icon}</span>
          <span className="relative text-[19px] font-extrabold tracking-[-0.01em]" style={{ color: "#FFFFFF" }}>{l.ten}</span>
          <span className="relative text-[13.5px] font-medium" style={{ color: "rgba(255,255,255,0.92)" }}>{l.sub}</span>
          <span className="relative ml-auto whitespace-nowrap text-[13.5px] font-medium" style={{ color: "rgba(255,255,255,0.96)" }}>
            <b className="text-[20px] font-extrabold tabular-nums" style={{ color: "#FFFFFF" }}>{so(tong)}</b> hồ sơ ({phanTram(tong, tongAll)})
          </span>
        </button>
      </Tooltip>
      <div className={`grid gap-2 bg-[#F4F8FE] p-2 ${l.nhom.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {l.nhom.map((h) => {
          const n = NHOM_HANG[h];
          const x = theoHang?.[h] || {};
          const chon = nhomChon === h;
          return (
            <Tooltip key={h} title={`${n.ten} — ${x.moi || 0} hồ sơ mới ${kyLabel}. Bấm để lọc danh sách`}>
              <button
                type="button"
                onClick={() => onNhom(h)}
                className="flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition hover:-translate-y-[1px] hover:shadow-sm"
                style={{
                  background: chon
                    ? n.chipBg
                    : `linear-gradient(135deg, #FFFFFF 35%, ${n.tint} 100%)`,
                  borderColor: chon ? n.color : "#DCE7F5",
                  boxShadow: chon ? `inset 0 -2px 0 ${n.color}` : undefined,
                }}
              >
                <span className="shrink-0 text-[30px] leading-none" style={{ color: n.cardIcon }}>{n.icon}</span>
                <span className="min-w-0 flex-1 text-center leading-tight">
                  <span className="block text-[14px] font-bold" style={{ color: MAU.chu }}>{n.label}</span>
                  <span className="block text-[20px] font-extrabold tabular-nums" style={{ color: MAU.chu }}>{so(x.tong)}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-[12px] font-bold text-[#0F8A49]">
                  ▲ +{so(x.moi)}
                </span>
              </button>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

// Nhãn số cuối đường biểu đồ (tự giãn theo trục Y để không chồng chéo nhau)
export function computeLastBadgeOffsets(lastPoint, maxVal, plotHeight = 148) {
  if (!lastPoint) return { tong: 0, oto: 0, moto: 0 };
  const domainMax = Math.max(4, Math.ceil(maxVal * 1.15));
  const toY = (v) => 12 + (1 - Math.min(domainMax, Math.max(0, v)) / domainMax) * plotHeight;
  const items = [
    { key: "tong", rawY: toY(Number(lastPoint.tong || 0)) },
    { key: "oto", rawY: toY(Number(lastPoint.oto || 0)) },
    { key: "moto", rawY: toY(Number(lastPoint.moto || 0)) },
  ].sort((a, b) => a.rawY - b.rawY);

  const minGap = 22;
  const topBound = 12;
  const bottomBound = plotHeight + 2;
  const placedY = items.map((it) => it.rawY);

  for (let i = 1; i < placedY.length; i++) {
    if (placedY[i] - placedY[i - 1] < minGap) placedY[i] = placedY[i - 1] + minGap;
  }
  if (placedY[placedY.length - 1] > bottomBound) {
    placedY[placedY.length - 1] = bottomBound;
    for (let i = placedY.length - 2; i >= 0; i--) {
      if (placedY[i + 1] - placedY[i] < minGap) placedY[i] = placedY[i + 1] - minGap;
    }
  }
  if (placedY[0] < topBound) {
    placedY[0] = topBound;
    for (let i = 1; i < placedY.length; i++) {
      if (placedY[i] - placedY[i - 1] < minGap) placedY[i] = placedY[i - 1] + minGap;
    }
  }

  const offsets = {};
  items.forEach((it, idx) => {
    offsets[it.key] = placedY[idx] - it.rawY;
  });
  return offsets;
}

export function LastBadge({ x, y, value, index, last, color, dyPx = 0 }) {
  if (index !== last || x == null || y == null) return null;
  const txt = so(value);
  const w = Math.max(30, txt.length * 7.2 + 12);
  const cy = Math.max(11, y + dyPx);
  return (
    <g>
      <rect x={x + 6} y={cy - 10} width={w} height={20} rx={6} fill={color} />
      <text x={x + 6 + w / 2} y={cy + 3.8} textAnchor="middle" fill="#fff" fontSize={10.5} fontWeight={700}>
        {txt}
      </text>
    </g>
  );
}

// Nhãn % bên trong miếng Donut chart
export function renderDonutLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }) {
  if (!percent || percent < 0.055) return null;
  const RAD = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.54;
  const x = cx + r * Math.cos(-midAngle * RAD);
  const y = cy + r * Math.sin(-midAngle * RAD);
  return (
    <text
      x={x}
      y={y}
      fill="#fff"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={9.5}
      fontWeight={700}
    >
      {`${(percent * 100).toFixed(1).replace(".", ",")}%`}
    </text>
  );
}
