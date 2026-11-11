"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  MessageSquarePlus,
  Compass,
  BookOpen,
  ShieldCheck,
  LayoutDashboard,
  Link2,
  Menu,
  X,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface HeaderProps {
  activePanel: string;
  setActivePanel: (panel: string) => void;
  pendingQuestionsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activePanel,
  setActivePanel,
  pendingQuestionsCount,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isSigningIn, isTrainer, signInWithGoogle, logOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const effectivePanel = pathname === "/mapper" ? "mapper" : activePanel;

  const handleNavClick = (panelId: string) => {
    setMobileMenuOpen(false);
    if (panelId === "mapper") {
      if (pathname !== "/mapper") {
        router.push("/mapper");
      }
      return;
    }
    if (pathname !== "/") {
      router.push(
        panelId === "home" ? "/" : `/?panel=${encodeURIComponent(panelId)}`
      );
      return;
    }
    setActivePanel(panelId);
  };

  const navItems = [
    { id: "home", label: "Home", icon: Compass },
    { id: "ask", label: "Ask a Question", icon: MessageSquarePlus },
    { id: "topics", label: "Explore Topics", icon: Compass },
    { id: "learn", label: "Learning Corner", icon: BookOpen },
    { id: "mapper", label: "Mapper", icon: Link2 },
  ];

  return (
    <header className="sticky top-0 z-40 bg-brand-background/90 backdrop-blur-md border-b border-brand-line/70">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-3 flex items-center justify-between gap-2">
        {/* Brand */}
        <div
          onClick={() => handleNavClick("home")}
          className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group select-none min-w-0"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-brand-primary text-white flex items-center justify-center font-black text-base sm:text-lg shadow-sm group-hover:scale-105 transition-transform flex-shrink-0">
            DT
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-brand-ink text-base sm:text-lg tracking-tight leading-none group-hover:text-brand-primary transition-colors truncate">
              Dear Trainer
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold text-brand-muted tracking-wider mt-1 uppercase truncate">
              GCEM · Soft Skills Help Desk
            </div>
          </div>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 whitespace-nowrap">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = effectivePanel === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                  isActive
                    ? "bg-brand-secondary text-brand-primary shadow-sm"
                    : "text-brand-muted hover:text-brand-ink hover:bg-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}

          {/* Trainer Dashboard Switcher (Authorized Trainers Only) */}
          {isTrainer && (
            <>
              <div className="h-4 w-px bg-brand-line mx-1" />
              <button
                onClick={() => handleNavClick("admin")}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 border ${
                  effectivePanel === "admin"
                    ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                    : "border-brand-line text-brand-primary bg-white hover:bg-brand-secondary/40"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-brand-accent" />
                <span>Trainer View</span>
                {pendingQuestionsCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-brand-accent text-slate-900 font-extrabold">
                    {pendingQuestionsCount}
                  </span>
                )}
              </button>
            </>
          )}

          {/* Student Dashboard Switcher (Logged-in Non-Trainers) */}
          {user && !isTrainer && (
            <>
              <div className="h-4 w-px bg-brand-line mx-1" />
              <button
                onClick={() => handleNavClick("student-dashboard")}
                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 border ${
                  effectivePanel === "student-dashboard"
                    ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                    : "border-brand-line text-brand-ink bg-white hover:bg-brand-secondary/40"
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-brand-accent" />
                <span>My Dashboard</span>
              </button>
            </>
          )}

          <div className="h-4 w-px bg-brand-line mx-1" />

          {/* Firebase Auth Button / Avatar */}
          {user ? (
            <div className="flex items-center gap-2 pl-1 bg-white border border-brand-line rounded-full py-1 pr-2.5 shadow-sm">
              {user.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-6 h-6 rounded-full border border-brand-line object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-brand-primary text-white text-[11px] font-bold flex items-center justify-center">
                  {(user.displayName || user.email || "U")[0].toUpperCase()}
                </div>
              )}
              <span className="text-xs font-bold text-brand-ink max-w-[100px] truncate">
                {user.displayName?.split(" ")[0] || user.email?.split("@")[0]}
              </span>
              <button
                type="button"
                onClick={() => logOut()}
                title="Sign out of Firebase"
                className="text-brand-muted hover:text-brand-danger ml-0.5"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => signInWithGoogle()}
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-brand-line bg-white hover:bg-brand-surfaceSoft text-brand-ink flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.9c2.28-2.1 3.64-5.2 3.64-9.15z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.9-3.05c-1.08.72-2.45 1.16-4.03 1.16-3.1 0-5.73-2.1-6.67-4.93H1.27v3.13C3.25 21.3 7.34 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.33 14.27c-.24-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.6H1.27C.46 8.22 0 10.05 0 12s.46 3.78 1.27 5.4l4.06-3.13z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.7 1.27 6.6l4.06 3.13c.94-2.83 3.57-4.98 6.67-4.98z"
                />
              </svg>
              <span>{isSigningIn ? "Signing in..." : "Sign In"}</span>
            </button>
          )}
        </nav>

        {/* Mobile / Tablet Action Buttons */}
        <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {user ? (
            <button
              onClick={() => logOut()}
              title="Sign out"
              className="p-2 rounded-lg bg-white border border-brand-line text-brand-muted hover:text-brand-danger transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <button
              disabled={isSigningIn}
              onClick={() => signInWithGoogle()}
              className="px-2.5 py-2 rounded-lg bg-white border border-brand-line text-xs font-bold text-brand-ink flex items-center gap-1 disabled:opacity-50"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{isSigningIn ? "..." : "Login"}</span>
            </button>
          )}

          {/* Mobile Student Dashboard Button */}
          {user && !isTrainer && (
            <button
              onClick={() => handleNavClick("student-dashboard")}
              className={`p-2 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                effectivePanel === "student-dashboard"
                  ? "bg-brand-primary text-white border-brand-primary"
                  : "bg-white border-brand-line text-brand-ink"
              }`}
              title="My Dashboard"
            >
              <LayoutDashboard className="w-4 h-4 text-brand-accent" />
            </button>
          )}

          {isTrainer && (
            <button
              onClick={() => handleNavClick("admin")}
              className={`p-2 rounded-lg border relative transition-colors ${
                effectivePanel === "admin"
                  ? "bg-brand-primary text-white border-brand-primary"
                  : "bg-white border-brand-line text-brand-primary"
              }`}
              title="Trainer Dashboard"
            >
              <ShieldCheck className="w-4 h-4 text-brand-accent" />
              {pendingQuestionsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-brand-accent text-slate-900 text-[9px] font-black flex items-center justify-center shadow-sm">
                  {pendingQuestionsCount}
                </span>
              )}
            </button>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-white border border-brand-line text-brand-ink"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-brand-line bg-white px-4 py-4 space-y-2 shadow-lg animate-fadeIn">
          {user && (
            <div className="p-3 bg-brand-surfaceSoft rounded-xl flex items-center justify-between text-xs font-bold">
              <span className="text-brand-ink truncate">Signed in: {user.displayName || user.email}</span>
              <button onClick={() => logOut()} className="text-brand-danger">Sign out</button>
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = effectivePanel === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2.5 ${
                  isActive
                    ? "bg-brand-secondary text-brand-primary"
                    : "text-brand-muted hover:bg-brand-surfaceSoft"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
          {/* Mobile Student Dashboard Drawer Button */}
          {user && !isTrainer && (
            <div className="pt-2">
              <button
                onClick={() => handleNavClick("student-dashboard")}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-between ${
                  effectivePanel === "student-dashboard"
                    ? "bg-brand-primary text-white"
                    : "bg-brand-secondary text-brand-primary"
                }`}
              >
                <div className="flex items-center gap-2">
                  <LayoutDashboard className="w-4 h-4 text-brand-accent" />
                  <span>My Student Dashboard</span>
                </div>
              </button>
            </div>
          )}

          {isTrainer && (
            <div className="pt-2">
              <button
                onClick={() => handleNavClick("admin")}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-between bg-brand-primary text-white"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-accent" />
                  <span>Trainer Dashboard</span>
                </div>
                {pendingQuestionsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-brand-accent text-slate-900 font-extrabold">
                    {pendingQuestionsCount} Pending
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
