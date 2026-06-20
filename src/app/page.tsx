/* eslint-disable */
'use client'

import { useRouter } from 'next/navigation'
import Image from 'next/image'
import styles from './page.module.css'
import { GraduationCap, Users } from 'lucide-react'

export default function Home() {
  const router = useRouter()
  
  return (
    <div className={styles.container}>
      <div className={styles.blob1}></div>
      <div className={styles.blob2}></div>
      
      <div className={styles.card}>
        <div className={styles.logoContainer}>
          <Image 
            src="/logo.png" 
            alt="School Logo" 
            width={120} 
            height={120} 
            className={styles.logo}
            priority
          />
        </div>
        <h1 className={styles.title}>ระบบติดตามงานนักเรียน</h1>
        <h2 className={styles.subtitle}>โรงเรียนฮั่วเคี้ยววิทยาลัย ขอนแก่น</h2>
        
        <div className={styles.buttonGroup}>
          <button 
            className={styles.primaryButton}
            onClick={() => router.push('/teacher')}
          >
            <GraduationCap size={20} className={styles.icon} />
            ส่วนของคุณครู (Teacher)
          </button>
          <button 
            className={styles.secondaryButton}
            onClick={() => router.push('/student')}
          >
            <Users size={20} className={styles.icon} />
            ส่วนของนักเรียนและผู้ปกครอง
          </button>
        </div>
        
        <div className={styles.footer}>
          <p>© 2026 Hua Chiew Wittayalai School. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
