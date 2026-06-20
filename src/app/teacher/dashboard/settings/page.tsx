/* eslint-disable */
'use client'

import { useState } from 'react'
import styles from './page.module.css'
import { Link2, Copy, Check, ChevronDown, Share2, Users, School, ShieldCheck } from 'lucide-react'
import { classData } from '@/data/mockStudents'
import { encodeClassId } from '@/lib/classCode'

export default function SettingsPage() {
  const [selectedClass, setSelectedClass] = useState<string>('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const classKeys = Object.keys(classData)

  // Generate a secure share link based on selected class
  const getShareLink = () => {
    if (!selectedClass) return ''
    // Encode the class name into a secure hex code
    const encoded = encodeClassId(selectedClass)
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
    return `${origin}/student/join/${encoded}`
  }

  const handleCopy = async () => {
    const link = getShareLink()
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea')
      textarea.value = link
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleClassSelect = (className: string) => {
    setSelectedClass(className)
    setIsDropdownOpen(false)
    setCopied(false)
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>ตั้งค่า</h1>
        <p className={styles.subtitle}>จัดการระบบชั้นเรียนและแชร์ลิงก์ให้นักเรียน</p>
      </header>

      {/* Share Link Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionIconWrapper}>
            <Share2 size={22} />
          </div>
          <div>
            <h2 className={styles.sectionTitle}>แชร์ลิงก์ให้นักเรียน</h2>
            <p className={styles.sectionDesc}>สร้างลิงก์สำหรับนักเรียนเข้าสู่ระบบเฉพาะห้อง</p>
          </div>
        </div>

        <div className={styles.card}>
          {/* Class Selector */}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>
              <School size={16} />
              เลือกห้องเรียน
            </label>
            <div className={styles.customDropdown}>
              <div 
                className={styles.dropdownTrigger} 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              >
                <span className={selectedClass ? styles.dropdownValue : styles.dropdownPlaceholder}>
                  {selectedClass ? `ชั้น ${selectedClass}` : '-- กรุณาเลือกห้องเรียน --'}
                </span>
                <ChevronDown 
                  size={18} 
                  className={`${styles.dropdownArrow} ${isDropdownOpen ? styles.dropdownArrowOpen : ''}`}
                />
              </div>

              {isDropdownOpen && (
                <div className={styles.dropdownMenu}>
                  {classKeys.map(c => (
                    <div 
                      key={c} 
                      className={`${styles.dropdownItem} ${selectedClass === c ? styles.dropdownItemActive : ''}`}
                      onClick={() => handleClassSelect(c)}
                    >
                      <span>{c}</span>
                      <span className={styles.dropdownItemCount}>
                        <Users size={13} /> {classData[c].length} คน
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Link Display */}
          {selectedClass && (
            <div className={styles.linkSection}>
              <label className={styles.fieldLabel}>
                <Link2 size={16} />
                ลิงก์สำหรับห้อง {selectedClass}
              </label>
              <div className={styles.linkBox}>
                <div className={styles.linkText}>{getShareLink()}</div>
                <button 
                  className={`${styles.copyBtn} ${copied ? styles.copyBtnSuccess : ''}`}
                  onClick={handleCopy}
                >
                  {copied ? (
                    <>
                      <Check size={16} />
                      คัดลอกแล้ว!
                    </>
                  ) : (
                    <>
                      <Copy size={16} />
                      คัดลอกลิงก์
                    </>
                  )}
                </button>
              </div>
              <p className={styles.linkHint}>
                <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                ลิงก์นี้ถูกเข้ารหัสแล้ว — นักเรียนจะไม่เห็นชื่อห้องใน URL และไม่สามารถเปลี่ยนเลขเพื่อเข้าห้องอื่นได้ เมื่อกดเข้าจะแสดงว่าเป็นห้อง <strong>{selectedClass}</strong>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Classroom Overview */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionIconWrapper} style={{ background: 'rgba(76, 175, 80, 0.1)', color: '#388e3c' }}>
            <Users size={22} />
          </div>
          <div>
            <h2 className={styles.sectionTitle}>ภาพรวมชั้นเรียน</h2>
            <p className={styles.sectionDesc}>จำนวนนักเรียนในแต่ละห้อง</p>
          </div>
        </div>

        <div className={styles.classGrid}>
          {classKeys.map(c => (
            <div 
              key={c} 
              className={`${styles.classCard} ${selectedClass === c ? styles.classCardActive : ''}`}
              onClick={() => handleClassSelect(c)}
            >
              <div className={styles.classCardName}>{c}</div>
              <div className={styles.classCardCount}>{classData[c].length} คน</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
