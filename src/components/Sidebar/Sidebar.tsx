'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { Home, Table, Users, LogOut, Settings } from 'lucide-react'
import styles from './Sidebar.module.css'

export default function Sidebar() {
  const pathname = usePathname()

  const navItems = [
    { label: 'แดชบอร์ด', href: '/teacher/dashboard', icon: <Home size={20} /> },
    { label: 'ตารางคะแนน (Excel)', href: '/teacher/dashboard/grid', icon: <Table size={20} /> },
    { label: 'จัดการนักเรียน', href: '/teacher/dashboard/students', icon: <Users size={20} /> },
    { label: 'ตั้งค่า', href: '/teacher/dashboard/settings', icon: <Settings size={20} /> },
  ]

  return (
    <aside className={styles.sidebar}>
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
        <h3 className={styles.logoTitle}>HKW Check</h3>
      </div>
      
      <nav className={styles.nav}>
        {navItems.map((item) => {
          // Check if active (exact match for dashboard, prefix match for others)
          const isActive = item.href === '/teacher/dashboard' 
            ? pathname === item.href 
            : pathname.startsWith(item.href)
            
          return (
            <Link 
              key={item.href} 
              href={item.href}
              className={`${styles.navItem} ${isActive ? styles.active : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className={styles.footer}>
        <Link href="/" className={styles.logoutBtn}>
          <LogOut size={20} />
          <span>ออกจากระบบ</span>
        </Link>
      </div>
    </aside>
  )
}
