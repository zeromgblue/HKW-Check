/* eslint-disable */
'use client'

import { useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Image from 'next/image'
import styles from './page.module.css'
import { Search, AlertCircle, CheckCircle, School } from 'lucide-react'
import { classData } from '@/data/mockStudents'
import { decodeClassId } from '@/lib/classCode'


type SearchStatus = 'idle' | 'searching' | 'found' | 'not_found'

interface StudentFound {
  id: number
  name: string
  className: string
}

export default function StudentJoinPage() {
  const router = useRouter()
  const params = useParams()
  const encodedId = params.classId as string
  
  // Decode the encrypted class ID
  const classId = decodeClassId(encodedId)
  
  const [fullName, setFullName] = useState('')
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [studentData, setStudentData] = useState<StudentFound | null>(null)

  // Check if class exists (classId could be null if decoding failed)
  const classExists = classId !== null && classData[classId] !== undefined
  const students = classId ? (classData[classId] || []) : []

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) return

    setStatus('searching')

    setTimeout(() => {
      const queryParts = fullName.trim().toLowerCase().split(/\s+/)

      const student = students.find(s => {
        const cleanName = s.name
          .replace(/เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว/g, '')
          .toLowerCase()
        return queryParts.every(part => cleanName.includes(part))
      })

      if (student) {
        setStudentData({
          id: student.id,
          name: student.name,
          className: classId!
        })
        setStatus('found')
      } else {
        setStudentData(null)
        setStatus('not_found')
      }
    }, 2000)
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

  // If class doesn't exist, show error
  if (!classExists) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.logoContainer}>
            <Image 
              src="/logo.png" 
              alt="HKW Logo" 
              width={100} 
              height={100} 
              className={styles.logoImage}
              priority
            />
          </div>
          <div className={styles.errorCard}>
            <AlertCircle size={56} className={styles.errorIcon} />
            <h3 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', fontWeight: 700 }}>
              ไม่พบห้องเรียนนี้
            </h3>
            <p style={{ lineHeight: '1.6' }}>
              ลิงก์ที่คุณเข้ามาไม่ถูกต้องหรือห้องเรียนนี้ไม่มีอยู่ในระบบ<br/>
              <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                กรุณาตรวจสอบลิงก์กับคุณครูอีกครั้ง
              </span>
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logoContainer}>
          <Image 
            src="/logo.png" 
            alt="HKW Logo" 
            width={100} 
            height={100} 
            className={styles.logoImage}
            priority
          />
        </div>

        {/* Class Badge */}
        <div className={styles.classBadge}>
          <School size={18} />
          <span>ชั้นเรียนห้อง {classId}</span>
        </div>

        <h1 className={styles.title}>เข้าสู่ระบบนักเรียน</h1>
        <h2 className={styles.subtitle}>โรงเรียนฮั่วเคี้ยววิทยาลัย ขอนแก่น</h2>

        {status === 'idle' && (
          <form onSubmit={handleSearch} className={styles.form}>
            <div className={styles.inputGroup}>
              <label className={styles.label}>ชื่อ - นามสกุล (ไม่ต้องใส่คำนำหน้า)</label>
              <input 
                type="text" 
                className={styles.input} 
                placeholder="กรุณากรอกชื่อนามสกุล" 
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
              กำลังค้นหาจากรายชื่อนักเรียนห้อง {classId}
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
              <h3 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', fontWeight: 700 }}>ไม่พบข้อมูลในห้อง {classId}</h3>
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

      </div>
    </div>
  )
}
