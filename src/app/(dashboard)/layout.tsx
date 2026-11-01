"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/dashboard/Sidebar";
import TopBar from "@/components/dashboard/TopBar";
import { OrdersProvider } from "@/context/OrdersContext";
import { getAuthToken } from "@/lib/api";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const redirectToLogin = () => router.replace("/login");
    if (!getAuthToken()) {
      redirectToLogin();
      return;
    }
    window.addEventListener("closete:auth-expired", redirectToLogin);
    return () => window.removeEventListener("closete:auth-expired", redirectToLogin);
  }, [router]);

  useEffect(() => {
    setSidebarCollapsed(localStorage.getItem("closete_sidebar_collapsed") === "true");
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((current) => {
      const next = !current;
      localStorage.setItem("closete_sidebar_collapsed", String(next));
      return next;
    });
  };

  return (
    <OrdersProvider>
      <div className="min-h-screen bg-black text-white">
        {/* Sidebar — desktop fixed, mobile drawer */}
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
          collapsed={sidebarCollapsed}
          onCollapsedChange={toggleSidebar}
        />

        {/* Main content area */}
        <div className={`${sidebarCollapsed ? "md:ml-20" : "md:ml-56"} min-w-0 flex flex-col min-h-screen transition-[margin] duration-300`}>
          {/* TopBar — passes toggle handler for mobile hamburger */}
          <TopBar onMenuToggle={() => setMobileSidebarOpen(true)} />
          <main className="min-w-0 px-3 sm:px-4 lg:px-6 pt-3 pb-6 flex-1 bg-black">
            {children}
          </main>
        </div>
      </div>
    </OrdersProvider>
  );
}
