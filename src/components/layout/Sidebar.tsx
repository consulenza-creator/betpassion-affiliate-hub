import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  LayoutDashboard,
  Link2,
  Wallet,
  Image,
  Users,
  BarChart3,
  Settings,
  FileText,
  Network,
  Bell,
  LifeBuoy,
  Database,
  Percent,
} from "lucide-react";

// adminOnly: solo Super Admin. staffOnly: nascosta agli affiliati (sezioni non ancora pronte per loro).
// affiliateLabel: nome della voce per gli affiliati.
const NAV_ITEMS: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
  staffOnly?: boolean;
  affiliateLabel?: string;
}[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/links", label: "Link & Tracking", icon: Link2 },
  { to: "/commissions", label: "Commissioni", icon: Wallet },
  { to: "/marketing", label: "Marketing Center", icon: Image, staffOnly: true },
  { to: "/network", label: "Rete Affiliati", icon: Network, affiliateLabel: "La mia rete" },
  { to: "/reports", label: "Report & Analytics", icon: BarChart3, staffOnly: true },
  { to: "/payouts", label: "Pagamenti", icon: FileText, staffOnly: true },
  { to: "/team", label: "Crea Affiliato", icon: Users, adminOnly: true },
  { to: "/deals", label: "Accordi", icon: Percent, adminOnly: true },
  { to: "/data", label: "Dati & Import", icon: Database, adminOnly: true },
  { to: "/notifications", label: "Notifiche", icon: Bell, staffOnly: true },
  { to: "/support", label: "Assistenza", icon: LifeBuoy, staffOnly: true },
  { to: "/settings", label: "Impostazioni", icon: Settings },
];

export function Sidebar() {
  const { currentUser } = useAuth();
  const isStaff = currentUser?.role === "super_admin" || currentUser?.role === "affiliate_manager";
  const items = NAV_ITEMS.filter(
    (item) => (!item.adminOnly || currentUser?.role === "super_admin") && (isStaff || !item.staffOnly),
  ).map((item) => (isStaff || !item.affiliateLabel ? item : { ...item, label: item.affiliateLabel }));

  return (
    <aside className="w-[260px] shrink-0 bg-surface-sidebar border-r border-surface-border flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-surface-border">
        <span className="font-bold tracking-wide text-lg">
          <span className="text-bp-gray-light">BET</span>
          <span className="text-bp-green-light">PASSION</span>
        </span>
        <span className="ml-2 text-xs text-text-muted">Affiliate Hub</span>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              [
                "flex items-center gap-3 px-6 py-2.5 text-sm transition-colors",
                isActive
                  ? "sidebar-active-rail bg-surface-raised text-text-primary"
                  : "text-text-muted hover:text-text-primary hover:bg-surface-raised/60",
              ].join(" ")
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-surface-border text-xs text-text-muted">
        Betpassion Affiliate Hub · v0.1 prototipo
      </div>
    </aside>
  );
}
