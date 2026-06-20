/* eslint-disable */
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import styles from './page.module.css'
import { Search, ArrowLeft, AlertCircle, CheckCircle } from 'lucide-react'
import { classData } from '@/data/mockStudents'
import Link from 'next/link'

type SearchStatus = 'idle' | 'searching' | 'found' | 'not_found'

interface StudentFound {
  id: number
  name: string
  className: string
}

export default function StudentLogin() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [studentData, setStudentData] = useState<StudentFound | null>(null)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) return

    setStatus('searching')

    // Simulate network delay for "Searching" animation
    setTimeout(() => {
      // Split the entered name into words (ignoring extra spaces)
      const queryParts = fullName.trim().toLowerCase().split(/\s+/)

      let found: StudentFound | null = null

      // Search through all classes
      for (const [className, students] of Object.entries(classData)) {
        const student = students.find(s => {
          // Remove prefixes for better matching
          const cleanName = s.name
            .replace(/เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว/g, '')
            .toLowerCase()
          
          // Check if ALL parts of the user's input are found in the student's name
          return queryParts.every(part => cleanName.includes(part))
        })

        if (student) {
          found = {
            id: student.id,
            name: student.name,
            className: className
          }
          break // Stop searching once found
        }
      }

      if (found) {
        setStudentData(found)
        setStatus('found')
      } else {
        setStudentData(null)
        setStatus('not_found')
      }
    }, 2000) // 2 seconds delay to show off the cool animation
  }

  const handleLogin = () => {
    if (studentData) {
      localStorage.setItem('hkw_student_auth', JSON.stringify(studentData))
      router.push('/student/dashboard')
    }
  }

  const handleReset = () => {
    setStatus('idle')
    setStudentData(null)
    setFullName('')
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logoContainer}>
          <Image 
            src="/logo.png" 
            alt="HKW Logo" 
            width={110} 
            height={110} 
            className={styles.logoImage}
            priority
          />
        </div>
        <h1 className={styles.title}>ระบบนักเรียน/ผู้ปกครอง</h1>
        <h2 className={styles.subtitle}>โรงเรียนฮั่วเคี้ยววิทยาลัย ขอนแก่น</h2>

        {status === 'idle' && (
          <form onSubmit={handleSearch} className={styles.form}>
            <div className={styles.inputGroup}>
              <label className={styles.label}>ชื่อ - นามสกุล (ไม่ต้องใส่คำนำหน้า)</label>
              <input 
                type="text" 
                className={styles.input} 
                placeholder="เช่น พอใจ ศรีไทย" 
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            
            <button type="submit" className={styles.primaryButton}>
              <Search size={20} />
              ค้นหาข้อมูลนักเรียน
            </button>
          </form>
        )}

        {status === 'searching' && (
          <div className={styles.loaderContainer}>
            <div className={styles.scanner}>
              <Search size={32} className={styles.scannerFace} />
              <div className={styles.scanLine}></div>
            </div>
            <h3 className={styles.searchingText}>กำลังค้นหาข้อมูล...</h3>
            <p style={{ color: 'var(--text-light)', fontSize: '0.95rem' }}>
              กำลังสแกนฐานข้อมูลรายชื่อนักเรียน
            </p>
          </div>
        )}

        {status === 'found' && studentData && (
          <div className={styles.resultCard}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', marginBottom: '1.5rem' }}>
              <CheckCircle size={28} style={{ color: '#28a745', filter: 'drop-shadow(0 2px 4px rgba(40,167,69,0.2))' }} />
              <h3 style={{ color: '#28a745', fontSize: '1.25rem', margin: 0, fontWeight: 700 }}>
                พบข้อมูลนักเรียนแล้ว!
              </h3>
            </div>
            
            <div className={styles.profileCard}>
              <div className={styles.profileAvatar}>
                {studentData.name.replace(/เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว/g, '').trim().charAt(0)}
              </div>
              <div className={styles.profileDetails}>
                <h2 className={styles.profileName}>{studentData.name}</h2>
                <div className={styles.profileBadges}>
                  <span className={styles.compactBadge}>ชั้น {studentData.className}</span>
                  <span className={styles.compactBadge}>เลขที่ {studentData.id}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <button onClick={handleLogin} className={styles.primaryButton} style={{ marginTop: 0 }}>
                เข้าสู่ระบบด้วยชื่อนี้
              </button>
              <button onClick={() => setStatus('idle')} className={styles.secondaryButton}>
                ไม่ใช่ฉัน? ค้นหาใหม่
              </button>
            </div>
          </div>
        )}

        {status === 'not_found' && (
          <>
            <div className={styles.errorCard}>
              <AlertCircle size={56} className={styles.errorIcon} />
              <h3 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', fontWeight: 700 }}>ไม่พบข้อมูลในระบบ</h3>
              <p style={{ lineHeight: '1.6' }}>
                โปรดตรวจสอบการสะกดชื่อและนามสกุลอีกครั้ง<br/>
                <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>(ไม่ต้องใส่ เด็กชาย/เด็กหญิง/นาย/นางสาว)</span>
              </p>
            </div>
            <button onClick={handleReset} className={styles.primaryButton}>
              <Search size={20} />
              ค้นหาใหม่อีกครั้ง
            </button>
          </>
        )}

        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={18} /> กลับหน้าหลัก
        </Link>
      </div>
    </div>
  )
}
