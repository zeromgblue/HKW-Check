/* eslint-disable */
'use client'

import { Suspense, useEffect, useState } from 'react'
import styles from './page.module.css'
import { Plus, Save, Share2, FileSpreadsheet, ChevronDown, CheckCircle2, BookOpen, UserPlus, Trash2, RotateCcw, XCircle, Clock, X } from 'lucide-react'
import { classData } from '@/data/mockStudents'
import { db } from '@/lib/firebase'
import { collection, addDoc, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { useSearchParams } from 'next/navigation'

type CellFormat = { b?: boolean, i?: boolean, c?: string, s?: number }

type StudentRecord = {
  id: number
  name: string
  scores: Record<number, string>
  formats: Record<number, CellFormat>
}

export default function GridPageWrapper() {
  return (
    <Suspense fallback={<div style={{ padding: '4rem', textAlign: 'center', fontSize: '1.2rem', color: 'var(--text-light)' }}>กำลังโหลดข้อมูล...</div>}>
      <GridPage />
    </Suspense>
  )
}

function GridPage() {
  const [isSetup, setIsSetup] = useState(false)
  const [studentCount, setStudentCount] = useState<number>(0)
  const [className, setClassName] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [columns, setColumns] = useState(['งานที่ 1', 'งานที่ 2', 'งานที่ 3', 'รวมส่งงาน'])
  
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [sheetId, setSheetId] = useState<string | null>(null)
  
  const [activeCell, setActiveCell] = useState<{studentId: number, colIndex: number} | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<string | null>(null)
  
  const [toast, setToast] = useState<{show: boolean, msg: string, type: 'success' | 'error'}>({show: false, msg: '', type: 'success'})
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, msg, type })
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000)
  }
  
  const [assignments, setAssignments] = useState<Record<number, string>>({})
  const [isAssignmentsModalOpen, setIsAssignmentsModalOpen] = useState(false)
  const [editingAssignmentCol, setEditingAssignmentCol] = useState<number | ''>('')
  const [editingAssignmentName, setEditingAssignmentName] = useState('')
  
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false)
  const [newStudentId, setNewStudentId] = useState('')
  const [newStudentName, setNewStudentName] = useState('')
  
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [columnToDelete, setColumnToDelete] = useState<number | null>(null)
  
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)

  const searchParams = useSearchParams()
  const urlSheetId = searchParams.get('sheetId')

  useEffect(() => {
    if (urlSheetId) {
      setSheetId(urlSheetId)
      const loadGrid = async () => {
        try {
          const docRef = doc(db, 'grids', urlSheetId)
          const docSnap = await getDoc(docRef)
          if (docSnap.exists()) {
            const data = docSnap.data()
            setClassName(data.className || '')
            setSubjectName(data.subjectName || '')
            setStudents(data.students || [])
            setStudentCount(data.students?.length || 0)
            setColumns(data.columns || ['งานที่ 1', 'งานที่ 2', 'งานที่ 3', 'รวมส่งงาน'])
            setAssignments(data.assignments || {})
            setIsSetup(true)
          }
        } catch (error) {
          console.error("Error loading grid:", error)
        }
      }
      loadGrid()
    }
  }, [urlSheetId])

  const handleSetup = (e: React.FormEvent) => {
    e.preventDefault()
    
    // Normalize class name for alias checking
    let lookupName = className.trim()
    if (lookupName === 'ป.1') lookupName = 'ป.1/1'
    if (lookupName === 'ป.2') lookupName = 'ป.2/1'
    if (lookupName === 'ป.3') lookupName = 'ป.3/1'
    if (lookupName === 'ป.4') lookupName = 'ป.4/1'
    if (lookupName === 'ป.5') lookupName = 'ป.5/1'
    
    let initialStudents: StudentRecord[] = []
    
    if (classData[lookupName]) {
      initialStudents = classData[lookupName].map(s => ({
        ...s,
        scores: {},
        formats: {}
      }))
      setStudentCount(classData[lookupName].length)
    } else if (studentCount > 0 && className) {
      // Mock data generation for other classes
      initialStudents = Array.from({ length: studentCount || 0 }, (_, i) => ({
        id: i + 1,
        name: `นักเรียนคนที่ ${i + 1}`,
        scores: {},
        formats: {}
      }))
    }

    if (initialStudents.length > 0) {
      setStudents(initialStudents)
      setIsSetup(true)
    }
  }

  const addColumn = () => {
    const newCols = [...columns]
    newCols.splice(newCols.length - 1, 0, `งานที่ ${newCols.length}`)
    setColumns(newCols)
  }

  const handleScoreClick = (studentId: number, colIndex: number) => {
    setStudents(prev => prev.map(s => {
      if (s.id !== studentId) return s
      const currentVal = s.scores[colIndex]
      let nextVal = ''
      if (!currentVal) nextVal = 'green'
      else if (currentVal === 'green') nextVal = 'red'
      else if (currentVal === 'red') nextVal = 'orange'
      else nextVal = '' // cycle back to empty
      
      const newScores = { ...s.scores, [colIndex]: nextVal }
      return { ...s, scores: newScores }
    }))
  }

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

  const deleteColumn = (indexToDelete: number) => {
    setColumns(prev => prev.filter((_, i) => i !== indexToDelete))

    setAssignments(prev => {
      const newAssignments: Record<number, string> = {}
      Object.keys(prev).forEach(k => {
        const key = Number(k)
        if (key < indexToDelete) newAssignments[key] = prev[key]
        else if (key > indexToDelete) newAssignments[key - 1] = prev[key]
      })
      return newAssignments
    })

    setStudents(prev => prev.map(s => {
      const newScores: Record<number, string> = {}
      Object.keys(s.scores).forEach(k => {
        const key = Number(k)
        if (key < indexToDelete) newScores[key] = s.scores[key]
        else if (key > indexToDelete) newScores[key - 1] = s.scores[key]
      })

      const newFormats: Record<number, CellFormat> = {}
      Object.keys(s.formats).forEach(k => {
        const key = Number(k)
        if (key < indexToDelete) newFormats[key] = s.formats[key]
        else if (key > indexToDelete) newFormats[key - 1] = s.formats[key]
      })

      return { ...s, scores: newScores, formats: newFormats }
    }))
    
    setActiveCell(null)
  }

  const handleSave = async () => {
    setIsSaving(true)
    setSaveStatus('กำลังบันทึก...')
    try {
      if (sheetId) {
        // Update existing
        await updateDoc(doc(db, 'grids', sheetId), {
          columns,
          students,
          assignments,
          updatedAt: serverTimestamp()
        })
      } else {
        // Create new
        const docRef = await addDoc(collection(db, 'grids'), {
          className,
          subjectName,
          columns,
          students,
          assignments,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
        setSheetId(docRef.id)
      }
      setSaveStatus('บันทึกสำเร็จ')
      showToast('✅ บันทึกข้อมูลลงฐานข้อมูลเรียบร้อยแล้ว!', 'success')
      setTimeout(() => setSaveStatus(null), 3000)
    } catch (error) {
      console.error(error)
      setSaveStatus('เกิดข้อผิดพลาด')
      showToast('❌ เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error')
      setTimeout(() => setSaveStatus(null), 3000)
    } finally {
      setIsSaving(false)
    }
  }

  const handleShare = () => {
    if (!sheetId) {
      alert('กรุณาบันทึกข้อมูลก่อนแชร์ลิงก์ เพื่อให้ระบบสร้างลิงก์สำหรับห้องนี้ครับ')
      return
    }
    const url = `${window.location.origin}/shared/${sheetId}`
    navigator.clipboard.writeText(url)
    alert('คัดลอกลิงก์เรียบร้อยแล้ว!\nสามารถนำลิงก์ไปให้นักเรียนได้เลย:\n' + url)
  }

  const handleExportExcel = () => {
    const headerRow = ['เลขที่', 'ชื่อ-สกุล', ...columns].join(',')
    
    const dataRows = students.map(student => {
      const row = [student.id, `"${student.name}"`]
      
      for (let i = 0; i < columns.length; i++) {
        if (i === columns.length - 1) {
          row.push(calculateTotal(student.id).toString())
        } else {
          const score = student.scores[i]
          let scoreText = ''
          if (score === 'green') scoreText = 'ส่งแล้ว'
          else if (score === 'red') scoreText = 'ขาดส่ง'
          else if (score === 'orange') scoreText = 'ส่งช้า'
          
          row.push(`"${scoreText}"`)
        }
      }
      return row.join(',')
    })
    
    const csvContent = "\uFEFF" + [headerRow, ...dataRows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `ตารางคะแนน_${className || 'ห้อง'}_${subjectName || 'วิชา'}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleNameChange = (studentId: number, val: string) => {
    setStudents(prev => prev.map(s => {
      if (s.id !== studentId) return s
      return { ...s, name: val }
    }))
  }

  const handleColNameChange = (colIndex: number, val: string) => {
    setColumns(prev => prev.map((c, i) => i === colIndex ? val : c))
  }

  if (!isSetup) {
    return (
      <div className={styles.setupContainer}>
        <div className={styles.setupCard}>
          <div className={styles.iconWrapper}>
            <FileSpreadsheet size={32} />
          </div>
          <h2 className={styles.setupTitle}>ตั้งค่าตารางคะแนนใหม่</h2>
          <p className={styles.setupSubtitle}>กรุณาระบุข้อมูลชั้นเรียนก่อนเริ่มใช้งาน</p>
          
          <form onSubmit={handleSetup} className={styles.setupForm}>
            <div className={styles.inputGroup}>
              <label>เลือกห้องเรียนที่จะแก้ไข</label>
              <div className={styles.customDropdown}>
                <div 
                  className={styles.setupInput} 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ opacity: className ? 1 : 0.6 }}>{className || '-- เลือกห้องเรียน --'}</span>
                  <ChevronDown size={18} style={{ transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                </div>
                
                {isDropdownOpen && (
                  <div className={styles.dropdownPopup}>
                    <div 
                      className={styles.dropdownOption} 
                      onClick={() => {
                        setClassName('');
                        setStudentCount(0);
                        setIsDropdownOpen(false);
                      }}
                    >
                      -- ไม่ระบุ / สร้างใหม่ --
                    </div>
                    {Object.keys(classData).map(c => (
                      <div 
                        key={c} 
                        className={styles.dropdownOption}
                        onClick={() => {
                          setClassName(c);
                          setStudentCount(classData[c].length);
                          setIsDropdownOpen(false);
                        }}
                      >
                        {c} <span style={{ color: 'var(--text-light)', fontSize: '0.9em' }}>({classData[c].length} คน)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label>ชื่อวิชา (ไม่บังคับ)</label>
              <input 
                type="text" 
                placeholder="เช่น คณิตศาสตร์, ภาษาไทย"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className={styles.setupInput}
              />
            </div>
            
            <button type="submit" className={styles.submitBtn}>
              สร้างตารางคะแนน
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Mobile Top Bar */}
      <div className={styles.mobileTopBar}>
        <img src="/logo.jpg" alt="School Logo" width={32} height={32} style={{ borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: '1px', border: '1px solid #e0e0e0' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
        <span className={styles.mobileTopBarTitle}>ตารางคะแนน: {className} {subjectName && `| ${subjectName}`}</span>
      </div>

      <header className={styles.header}>
        <div className={styles.desktopTitleInfo} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <img src="/logo.jpg" alt="School Logo" width={60} height={60} style={{ borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: '2px', border: '1px solid #e0e0e0' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <div>
            <h1 className={styles.title}>ตารางคะแนน: {className} {subjectName && <span style={{ fontWeight: 'normal', fontSize: '1.4rem' }}>| {subjectName}</span>}</h1>
            <p className={styles.subtitle}>จำนวนนักเรียน {studentCount} คน {sheetId && <span style={{color: 'var(--primary)', marginLeft: '1rem', fontSize: '0.9rem'}}>(รหัสเอกสาร: {sheetId})</span>}</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.shareBtn} onClick={handleExportExcel} style={{ background: '#10b981', color: 'white', borderColor: '#059669' }}>
            <FileSpreadsheet size={18} />
            <span className={styles.btnText}>Export Excel</span>
          </button>
          <button className={styles.shareBtn} onClick={handleShare}>
            <Share2 size={18} />
            <span className={styles.btnText}>แชร์ลิงก์</span>
          </button>
          <button className={`${styles.saveBtn} ${isSaving ? styles.saving : ''}`} onClick={handleSave} disabled={isSaving}>
            {saveStatus === 'บันทึกสำเร็จ' ? <CheckCircle2 size={18} color="#2e7d32" /> : <Save size={18} />}
            <span className={styles.btnText}>{saveStatus || 'บันทึก'}</span>
          </button>
        </div>
      </header>

      {/* Toolbar แบบใหม่ */}
      {(() => {
        return (
          <div className={styles.toolbar}>
            <button className={styles.actionBtn} onClick={() => setIsAssignmentsModalOpen(true)}>
              <BookOpen size={16} />
              <span className={styles.btnText}>ดูงาน</span>
            </button>
            <button className={styles.actionBtn} onClick={() => setIsAddStudentModalOpen(true)}>
              <UserPlus size={16} />
              <span className={styles.btnText}>เพิ่มนักเรียน</span>
            </button>
            <button className={styles.actionBtn} onClick={addColumn}>
              <Plus size={16} />
              <span className={styles.btnText}>เพิ่มช่อง</span>
            </button>
            <button 
              className={styles.actionBtn} 
              style={{ color: '#dc3545', borderColor: '#fee2e2', background: '#fff5f5' }} 
              onClick={() => setIsResetModalOpen(true)}
            >
              <RotateCcw size={16} />
              <span className={styles.btnText}>รีเซ็ต</span>
            </button>
          </div>
        )
      })()}

      {isAddStudentModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '400px' }}>
            <div className={styles.modalHeader}>
              <h2>เพิ่มรายชื่อนักเรียน</h2>
              <button className={styles.closeBtn} onClick={() => setIsAddStudentModalOpen(false)}><X size={24} /></button>
            </div>
            <div className={styles.formCol}>
              <div className={styles.inputGroup}>
                <label>เลขที่</label>
                <input 
                  type="number" 
                  value={newStudentId} 
                  onChange={(e) => setNewStudentId(e.target.value)} 
                  className={styles.modalInput}
                  placeholder="เช่น 15"
                />
              </div>
              <div className={styles.inputGroup} style={{ marginTop: '1rem' }}>
                <label>ชื่อ - นามสกุล</label>
                <input 
                  type="text" 
                  value={newStudentName} 
                  onChange={(e) => setNewStudentName(e.target.value)} 
                  className={styles.modalInput}
                  placeholder="เช่น ด.ช. รักดี เรียนเก่ง"
                />
              </div>
              <button 
                className={styles.submitBtn} 
                style={{ marginTop: '1.5rem', width: '100%' }}
                onClick={() => {
                  if (newStudentId && newStudentName) {
                    const idNum = parseInt(newStudentId)
                    if (students.some(s => s.id === idNum)) {
                      alert('เลขที่นี้มีอยู่ในระบบแล้ว กรุณาใช้เลขที่อื่น')
                      return
                    }
                    const newStudent = {
                      id: idNum,
                      name: newStudentName,
                      scores: {},
                      formats: {}
                    }
                    const updatedStudents = [...students, newStudent].sort((a, b) => a.id - b.id)
                    setStudents(updatedStudents)
                    setStudentCount(updatedStudents.length)
                    setIsAddStudentModalOpen(false)
                    setNewStudentId('')
                    setNewStudentName('')
                  }
                }}
              >
                บันทึกรายชื่อ
              </button>
            </div>
          </div>
        </div>
      )}

      {isAssignmentsModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>รายละเอียดงาน</h2>
              <button className={styles.closeBtn} onClick={() => setIsAssignmentsModalOpen(false)}><X size={24} /></button>
            </div>
            
            <div className={styles.assignmentsList}>
               {columns.slice(0, -1).map((col, idx) => (
                 <div key={idx} className={styles.assignmentItem}>
                    <strong>{col}:</strong> {assignments[idx] || <span className={styles.noData}>ยังไม่ได้ระบุรายละเอียด</span>}
                 </div>
               ))}
            </div>
            
            <div className={styles.addAssignmentForm}>
               <h3>เพิ่ม/แก้ไข รายละเอียดงาน</h3>
               <div className={styles.formRow}>
                 <select 
                   value={editingAssignmentCol} 
                   onChange={(e) => setEditingAssignmentCol(e.target.value === '' ? '' : Number(e.target.value))}
                   className={styles.modalInput}
                 >
                   <option value="">-- เลือกช่องคะแนน --</option>
                   {columns.slice(0, -1).map((col, idx) => (
                     <option key={idx} value={idx}>{col}</option>
                   ))}
                 </select>
                 <input 
                   type="text" 
                   placeholder="รายละเอียดงาน..."
                   value={editingAssignmentName}
                   onChange={(e) => setEditingAssignmentName(e.target.value)}
                   className={styles.modalInput}
                 />
                 <button 
                   className={styles.saveAssignmentBtn}
                   onClick={() => {
                     if (editingAssignmentCol !== '' && editingAssignmentName) {
                       setAssignments(prev => ({...prev, [editingAssignmentCol as number]: editingAssignmentName}));
                       setEditingAssignmentCol('');
                       setEditingAssignmentName('');
                     }
                   }}
                 >
                   บันทึกงาน
                 </button>
               </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && columnToDelete !== null && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h2 style={{ color: '#dc3545', margin: '0 0 1rem 0' }}>ยืนยันการลบช่องคะแนน</h2>
            <p style={{ color: 'var(--text-dark)', marginBottom: '2rem', lineHeight: '1.5' }}>
              คุณต้องการลบช่อง <strong>"{columns[columnToDelete]}"</strong> ใช่หรือไม่?<br/>
              <span style={{ fontSize: '0.9em', color: 'var(--text-light)' }}>คะแนนและรายละเอียดงานในช่องนี้จะถูกลบทั้งหมด</span>
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button 
                className={styles.actionBtn} 
                style={{ background: '#f1f5f9', color: 'var(--text-dark)', padding: '0.8rem 1.5rem', justifyContent: 'center' }}
                onClick={() => {
                  setIsDeleteModalOpen(false)
                  setColumnToDelete(null)
                }}
              >
                ยกเลิก
              </button>
              <button 
                className={styles.saveAssignmentBtn} 
                style={{ background: '#dc3545', padding: '0.8rem 1.5rem', width: 'auto' }}
                onClick={() => {
                  deleteColumn(columnToDelete)
                  setIsDeleteModalOpen(false)
                  setColumnToDelete(null)
                }}
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {isResetModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h2 style={{ color: '#dc3545', margin: '0 0 1rem 0' }}>ยืนยันการรีเซ็ตข้อมูล</h2>
            <p style={{ color: 'var(--text-dark)', marginBottom: '2rem', lineHeight: '1.5' }}>
              คุณต้องการล้างข้อมูลการเช็คงานทั้งหมดใช่หรือไม่?<br/>
              <span style={{ fontSize: '0.9em', color: 'var(--text-light)' }}>สถานะการส่งงานของนักเรียนทุกคนจะถูกลบและไม่สามารถกู้คืนได้ (รายชื่อนักเรียนและชื่อช่องงานจะยังคงอยู่)</span>
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button 
                className={styles.actionBtn} 
                style={{ background: '#f1f5f9', color: 'var(--text-dark)', padding: '0.8rem 1.5rem', justifyContent: 'center' }}
                onClick={() => setIsResetModalOpen(false)}
              >
                ยกเลิก
              </button>
              <button 
                className={styles.saveAssignmentBtn} 
                style={{ background: '#dc3545', padding: '0.8rem 1.5rem', width: 'auto' }}
                onClick={() => {
                  setStudents(prev => prev.map(s => ({ ...s, scores: {} })))
                  setIsResetModalOpen(false)
                }}
              >
                ยืนยันการรีเซ็ต
              </button>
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
                  <th key={index} className={`${index === columns.length - 1 ? styles.totalCol : ''} ${styles.headerTh}`}>
                    {index === columns.length - 1 ? (
                      col
                    ) : (
                      <div className={styles.headerInputWrapper}>
                        <input 
                          type="text" 
                          value={col}
                          onChange={(e) => handleColNameChange(index, e.target.value)}
                          className={styles.headerInput}
                        />
                        <button 
                          className={styles.deleteColBtn}
                          onClick={() => {
                            setColumnToDelete(index)
                            setIsDeleteModalOpen(true)
                          }}
                          title="ลบช่องคะแนนนี้"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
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
                      <input 
                        type="text" 
                        value={student.name}
                        onChange={(e) => handleNameChange(student.id, e.target.value)}
                        className={styles.cellInput}
                      />
                    </td>
                    {columns.map((_, index) => {
                      const isTotalCol = index === columns.length - 1;
                      const val = student.scores[index]
                      
                      return (
                        <td key={index} className={`${isTotalCol ? styles.totalCell : ''} ${styles.scoreCell}`}>
                          {isTotalCol ? (
                            <div className={styles.totalDisplay}>{total}</div>
                          ) : (
                            <button 
                              className={`${styles.statusBox} ${val === 'green' ? styles.statusGreen : (val === 'red' ? styles.statusRed : (val === 'orange' ? styles.statusOrange : ''))}`}
                              onClick={() => handleScoreClick(student.id, index)}
                              title={val === 'green' ? 'ส่งแล้ว' : (val === 'red' ? 'ไม่ส่ง' : (val === 'orange' ? 'ส่งช้า' : 'คลิกเพื่อเช็คงาน'))}
                            >
                              {val === 'green' && <CheckCircle2 size={20} strokeWidth={2.5} />}
                              {val === 'red' && <XCircle size={20} strokeWidth={2.5} />}
                              {val === 'orange' && <Clock size={20} strokeWidth={2.5} />}
                            </button>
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

      {/* Toast Notification */}
      <div className={`${styles.toast} ${toast.show ? styles.show : ''} ${styles[toast.type]}`}>
        {toast.msg}
      </div>
    </div>
  )
}
