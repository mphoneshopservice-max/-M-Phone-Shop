/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Smartphone, 
  Warehouse, 
  ShieldCheck, 
  BarChart3, 
  Moon, 
  Sun,
  User,
  Settings,
  Bell,
  Monitor
} from 'lucide-react';
import { UserRole, BranchName, ThemeMode } from '../types';

interface HeaderProps {
  currentRole: UserRole;
  selectedBranch: BranchName;
  themeMode: ThemeMode;
  onOpenThemeSettings: () => void;
  onRoleChange: (role: UserRole) => void;
  onBranchChange: (branch: BranchName) => void;
  onGoHome: () => void;
  pendingRequestCount: number;
}

export default function Header({
  currentRole,
  selectedBranch,
  themeMode,
  onOpenThemeSettings,
  onRoleChange,
  onBranchChange,
  onGoHome,
  pendingRequestCount
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-slate-950 dark:bg-zinc-950 border-b-4 border-red-600 shadow-xl text-white transition-all duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          
          {/* Logo and App Title */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={onGoHome} id="header-logo-container">
            <div className="bg-red-600 p-1.5 rounded-lg flex items-center justify-center shadow-lg shadow-red-500/25 transition-transform hover:scale-105">
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-black tracking-tight italic text-white uppercase select-none">
                M PHONE <span className="text-red-500">SHOP</span>
              </span>
              <p className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 -mt-1 uppercase tracking-widest font-mono leading-none">
                CENTRAL INVENTORY
              </p>
            </div>
          </div>

          {/* Quick Switching simulation controls (Ideal for presentation & multi-role evaluation) */}
          {currentRole !== 'Branch' && (
            <div className="hidden lg:flex items-center space-x-1.5 bg-slate-900/70 p-1.5 rounded-xl border border-slate-800">
              <span className="text-[9px] font-black text-slate-500 px-2 uppercase font-mono">สลับสิทธิ์ทดสอบ:</span>
              
              <button
                id="switch-role-branch-1"
                onClick={() => {
                  onBranchChange('สาขา 1');
                  onRoleChange('Branch');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  (currentRole as any) === 'Branch' && selectedBranch === 'สาขา 1'
                    ? 'bg-red-600 text-white shadow-md shadow-red-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                สาขา 1
              </button>
              <button
                id="switch-role-branch-2"
                onClick={() => {
                  onBranchChange('สาขา 2');
                  onRoleChange('Branch');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  (currentRole as any) === 'Branch' && selectedBranch === 'สาขา 2'
                    ? 'bg-red-600 text-white shadow-md shadow-red-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                สาขา 2
              </button>
              <button
                id="switch-role-branch-3"
                onClick={() => {
                  onBranchChange('สาขา 3');
                  onRoleChange('Branch');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  (currentRole as any) === 'Branch' && selectedBranch === 'สาขา 3'
                    ? 'bg-red-600 text-white shadow-md shadow-red-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                สาขา 3
              </button>
              <button
                id="switch-role-warehouse"
                onClick={() => {
                  onRoleChange('Warehouse');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  currentRole === 'Warehouse'
                    ? 'bg-slate-100 text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                คลังส่วนกลาง
              </button>
              <button
                id="switch-role-executive"
                onClick={() => {
                  onRoleChange('Executive');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  currentRole === 'Executive'
                    ? 'bg-slate-100 text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                ผู้บริหาร
              </button>
              <button
                id="switch-role-admin"
                onClick={() => {
                  onRoleChange('Admin');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  currentRole === 'Admin'
                    ? 'bg-red-650 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Admin
              </button>
            </div>
          )}

          {/* Right Area Icons & Status */}
          <div className="flex items-center space-x-3">
            
            {/* Status indicator pill */}
            <div className="flex items-center space-x-1.5 px-3 py-1 bg-slate-900 border border-slate-800 rounded-full">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest font-mono">
                {currentRole === 'Branch' ? `${selectedBranch} (ลูกค้า)` : currentRole === 'Warehouse' ? 'คลังสินค้า' : currentRole === 'Executive' ? 'ผู้บริหารสูงสุด' : 'ผู้ควบคุม (Admin)'}
              </span>
            </div>

            {/* Warehouse Notification Badge icon for simulation */}
            {(currentRole === 'Admin' || currentRole === 'Warehouse') && (
              <div className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer" id="header-bell-button">
                <Bell className="w-5 h-5" />
                {pendingRequestCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white ring-2 ring-slate-955">
                    {pendingRequestCount}
                  </span>
                )}
              </div>
            )}

            {/* Theme Settings Selector Button */}
            <button
              id="theme-settings-toggle"
              onClick={onOpenThemeSettings}
              className="p-2 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-300 hover:bg-slate-900 transition-all flex items-center space-x-1.5 cursor-pointer"
              aria-label="ตั้งค่าแสดงผลระบบ (สว่าง / มืด / ตามระบบ)"
              title="ตั้งค่าแสดงผลและธีมหน้าจอ"
            >
              {themeMode === 'light' && <Sun className="w-4 h-4 text-amber-500" />}
              {themeMode === 'dark' && <Moon className="w-4 h-4 text-purple-400" />}
              {themeMode === 'system' && <Monitor className="w-4 h-4 text-blue-400" />}
              <span className="text-[10px] font-black font-mono tracking-wider uppercase hidden sm:inline-block">
                {themeMode === 'light' ? 'LIGHT' : themeMode === 'dark' ? 'DARK' : 'SYS'}
              </span>
            </button>

            {/* Simple Switch Actors mobile layout */}
            <button
              id="header-logout-to-role-select"
              onClick={onGoHome}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-red-500 border border-transparent hover:border-slate-800 hover:bg-slate-900 transition-all flex items-center space-x-1"
            >
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">เปลี่ยนสิทธิ์</span>
            </button>

          </div>
        </div>
      </div>
    </header>
  );
}
