/* eslint-disable */
'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useSearchParams, useRouter } from 'next/navigation'
import { Home, ClipboardList, FileCheck, Table, BarChart3, Settings, LogOut, Menu, X } from 'lucide-react'
import styles from './StudentSidebar.module.css'

interface StudentSidebarProps {
  studentName?: string
  className?: string
}

export default function StudentSidebar({ studentName, className }: StudentSidebarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentTab = searchParams.get('tab') || 'dashboard'
  const [isOpen, setIsOpen] = useState(false)

  const navItems = [
    { label: 'หน้าหลัก', id: 'dashboard', icon: <Home size={20} /> },
    { label: 'เช็คชื่อ', id: 'attendance', icon: <ClipboardList size={20} /> },
    { label: 'เช็คงาน', id: 'tasks', icon: <FileCheck size={20} /> },
    { label: 'ตารางคะแนน', id: 'grids', icon: <Table size={20} /> },
    { label: 'กราฟสรุปผล', id: 'analytics', icon: <BarChart3 size={20} /> },
    { label: 'ตั้งค่า', id: 'settings', icon: <Settings size={20} /> },
  ]

  const handleNav = (id: string) => {
    router.push(`/student/dashboard?tab=${id}`, { scroll: false })
    setIsOpen(false) // Close sidebar on mobile after navigating
  }

  const handleLogout = () => {
    localStorage.removeItem('hkw_student_auth')
    router.push('/student')
  }

  return (
    <>
      <button className={styles.mobileToggleBtn} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {isOpen && <div className={styles.mobileOverlay} onClick={() => setIsOpen(false)} />}

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.logoArea}>
          <div className={styles.logo}>
          <Image
            src="/logo.png"
            alt="โรงเรียนฮั่วเคี้ยววิทยาลัย ขอนแก่น"
            width={45}
            height={45}
            className={styles.logoImg}
            priority
          />
        </div>
        <div>
          <h3 className={styles.logoTitle}>HKW Check</h3>
          <p className={styles.logoSub}>นักเรียน</p>
        </div>
      </div>
      
      <nav className={styles.nav}>
        {navItems.map((item) => {
          const isActive = currentTab === item.id
            
          return (
            <button 
              key={item.id} 
              onClick={() => handleNav(item.id)}
              className={`${styles.navItem} ${isActive ? styles.active : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className={styles.footer}>
        {studentName && (
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>
              <Image src="/logo.jpg" alt="logo" width={32} height={32} className={styles.userAvatarImg} />
            </div>
            <div className={styles.userDetails}>
              <span className={styles.userName}>{studentName}</span>
              {className && <span className={styles.userClass}>ชั้น {className}</span>}
            </div>
          </div>
        )}
        <button onClick={handleLogout} className={styles.logoutBtn}>
          <LogOut size={20} />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </aside>
    </>
  )
}
