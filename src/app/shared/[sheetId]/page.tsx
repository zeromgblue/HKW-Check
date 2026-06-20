/* eslint-disable */
'use client'

import { useEffect, useState, use } from 'react'
import { db } from '@/lib/firebase'
import { doc, getDoc } from 'firebase/firestore'
import styles from './page.module.css'
import { FileSpreadsheet, BookOpen, CheckCircle2, XCircle, Clock, X } from 'lucide-react'

type CellFormat = { b?: boolean, i?: boolean, c?: string, s?: number }

type StudentRecord = {
  id: number
  name: string
  scores: Record<number, string>
  formats: Record<number, CellFormat>
}

type GradeSheet = {
  className: string
  subjectName: string
  columns: string[]
  students: StudentRecord[]
  assignments?: Record<number, string>
}

export default function SharedSheetPage({ params }: { params: Promise<{ sheetId: string }> }) {
  const resolvedParams = use(params)
  const sheetId = resolvedParams.sheetId
  
  const [sheetData, setSheetData] = useState<GradeSheet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isAssignmentsModalOpen, setIsAssignmentsModalOpen] = useState(false)

  useEffect(() => {
    async function fetchSheet() {
      try {
        const docRef = doc(db, 'grids', sheetId)
        const docSnap = await getDoc(docRef)
        
        if (docSnap.exists()) {
          setSheetData(docSnap.data() as GradeSheet)
        } else {
          setError('ไม่พบข้อมูลตารางคะแนนนี้ (อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง)')
        }
      } catch (err) {
        console.error(err)
        setError('เกิดข้อผิดพลาดในการโหลดข้อมูล')
      } finally {
        setLoading(false)
      }
    }
    
    fetchSheet()
  }, [sheetId])

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>กำลังโหลดข้อมูลตารางคะแนน...</p>
      </div>
    )
  }

  if (error || !sheetData) {
    return (
      <div className={styles.errorContainer}>
        <div className={styles.errorCard}>
          <FileSpreadsheet size={48} color="#dc3545" />
          <h2>ไม่พบข้อมูล</h2>
          <p>{error}</p>
        </div>
      </div>
    )
  }

  const { className, subjectName, columns, students, assignments } = sheetData

  const calculateTotal = (studentId: number) => {
    const student = students.find(s => s.id === studentId)
    if (!student) return 0
    let total = 0
    for (let i = 0; i < columns.length - 1; i++) {
      if (student.scores[i] === 'green' || student.scores[i] === 'orange') {
        total++
      }
    }
    return total
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerContent} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <img src="/logo.jpg" alt="School Logo" width={60} height={60} style={{ borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: '2px', border: '1px solid #e0e0e0' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <div>
            <h1 className={styles.title}>ตารางคะแนน: {className}</h1>
            {subjectName && <p className={styles.subtitle}>วิชา: {subjectName}</p>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button 
            className={styles.viewAssignmentsBtn} 
            onClick={() => setIsAssignmentsModalOpen(true)}
          >
            <BookOpen size={18} />
            ดูงาน
          </button>
          <div className={styles.badge}>โหมดดูข้อมูลเท่านั้น</div>
        </div>
      </header>

      {isAssignmentsModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>รายละเอียดงาน</h2>
              <button className={styles.closeBtn} onClick={() => setIsAssignmentsModalOpen(false)}><X size={24} /></button>
            </div>
            
            <div className={styles.assignmentsList}>
               {(!assignments || Object.keys(assignments).length === 0) ? (
                 <div className={styles.noDataCenter}>ไม่พบข้อมูลในระบบ</div>
               ) : (
                 columns.slice(0, -1).map((col, idx) => (
                   <div key={idx} className={styles.assignmentItem}>
                      <strong>{col}:</strong> {assignments[idx] || <span className={styles.noData}>ยังไม่ได้ระบุรายละเอียด</span>}
                   </div>
                 ))
               )}
            </div>
          </div>
        </div>
      )}

      <div className={styles.gridWrapper}>
        <div className={styles.gridContainer}>
          <table className={styles.excelTable}>
            <thead>
              <tr>
                <th className={styles.stickyCol}>ที่</th>
                <th className={styles.stickyCol2}>ชื่อ - นามสกุล</th>
                {columns.map((col, index) => (
                  <th key={index} className={index === columns.length - 1 ? styles.totalCol : ''}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((student) => {
                const total = calculateTotal(student.id);
                return (
                  <tr key={student.id}>
                    <td className={styles.stickyCol} align="center">{student.id}</td>
                    <td className={styles.stickyCol2}>
                      <div className={styles.cellContent}>{student.name}</div>
                    </td>
                    {columns.map((_, index) => {
                      const isTotalCol = index === columns.length - 1;
                      const val = student.scores[index]
                      
                      return (
                        <td key={index} className={`${isTotalCol ? styles.totalCell : ''} ${styles.scoreCell}`}>
                          {isTotalCol ? (
                             <div className={styles.totalDisplay}>{total}</div>
                          ) : (
                            <div 
                              className={`${styles.statusBox} ${val === 'green' ? styles.statusGreen : (val === 'red' ? styles.statusRed : (val === 'orange' ? styles.statusOrange : ''))}`}
                              title={val === 'green' ? 'ส่งแล้ว' : (val === 'red' ? 'ไม่ส่ง' : (val === 'orange' ? 'ส่งช้า' : 'ยังไม่มีข้อมูล'))}
                            >
                              {val === 'green' && <CheckCircle2 size={20} strokeWidth={2.5} />}
                              {val === 'red' && <XCircle size={20} strokeWidth={2.5} />}
                              {val === 'orange' && <Clock size={20} strokeWidth={2.5} />}
                            </div>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      
      <footer className={styles.footer}>
        สร้างโดย HKW Check
      </footer>
    </div>
  )
}
