/* eslint-disable */
'use client'

import { useState, useEffect } from 'react'
import styles from './page.module.css'
import { Users, CheckCircle, ChevronDown, Save, Calendar, CheckSquare, XSquare, BookOpen, Clock, AlertCircle, FileSpreadsheet, Plus, X, Trash2, TrendingUp, BarChart3, Activity } from 'lucide-react'
import { classData } from '@/data/mockStudents'
import { db } from '@/lib/firebase'
import { collection, query, where, getDocs, doc, setDoc, getDoc, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { useRouter } from 'next/navigation'
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
  CartesianGrid, RadialBarChart, RadialBar,
  BarChart, Bar
} from 'recharts'
import { usePet } from '@/lib/PetContext'
import { usePetStore } from '@/lib/petStore'

type GridData = {
  id: string
  subjectName: string
  className: string
  students: Array<{ id: number; name: string; scores: Record<number, string> }>
  columns: string[]
}

export default function Dashboard() {
  const [selectedClass, setSelectedClass] = useState<string>('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'attendance' | 'tasks' | 'grids' | 'analytics'>('attendance')
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [isInitialized, setIsInitialized] = useState(false)
  
  const [isNewGridModalOpen, setIsNewGridModalOpen] = useState(false)
  const [newSubjectName, setNewSubjectName] = useState('')
  const [isCreatingGrid, setIsCreatingGrid] = useState(false)
  
  const [gridsData, setGridsData] = useState<GridData[]>([])
  const [selectedGridId, setSelectedGridId] = useState<string>('')
  const [isLoadingGrids, setIsLoadingGrids] = useState(false)
  const router = useRouter()
  const { triggerPetAction } = usePet()
  const { recordSave } = usePetStore()
  
  const [toast, setToast] = useState<{show: boolean, msg: string, type: 'success' | 'error'}>({show: false, msg: '', type: 'success'})
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, msg, type })
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000)
  }

  const [confirmModal, setConfirmModal] = useState<{show: boolean, title: string, msg: string, onConfirm: () => void}>({show: false, title: '', msg: '', onConfirm: () => {}})

  const [isSavingAttendance, setIsSavingAttendance] = useState(false)
  
  // States for attendance and tasks
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, Record<number, string>>>({}) // class -> studentId -> status
  const [taskRecords, setTaskRecords] = useState<Record<string, Record<number, string>>>({}) // class -> studentId -> status
  
  // Handlers for class selection
  // On mount, restore saved class from localStorage
  useEffect(() => {
    const savedClass = localStorage.getItem('hkw_selectedClass')
    if (savedClass && classData[savedClass] && !isInitialized) {
      setIsInitialized(true)
      handleClassSelect(savedClass)
    } else {
      setIsInitialized(true)
    }
  }, [])

  const handleClassSelect = async (className: string) => {
    setSelectedClass(className)
    setIsDropdownOpen(false)
    // Save to localStorage so it persists across navigation
    localStorage.setItem('hkw_selectedClass', className)


    if (className) {
      setIsLoadingGrids(true)
      try {
        const q = query(collection(db, 'grids'), where('className', '==', className))
        const snapshot = await getDocs(q)
        const grids: GridData[] = []
        snapshot.forEach(doc => {
          grids.push({ id: doc.id, ...doc.data() } as GridData)
        })
        setGridsData(grids)
        if (grids.length > 0) {
          setSelectedGridId(grids[0].id)
        } else {
          setSelectedGridId('')
        }
      } catch (err) {
        console.error('Failed to fetch grids:', err)
      } finally {
        setIsLoadingGrids(false)
      }
    } else {
      setGridsData([])
      setSelectedGridId('')
    }
  }

  // Fetch attendance when class or date changes
  useEffect(() => {
    if (!selectedClass) return
    
    const fetchAttendance = async () => {
      const attendanceId = `${selectedClass.replace(/\//g, '_')}_${selectedDate}`
      try {
        const attDoc = await getDoc(doc(db, 'attendance', attendanceId))
        if (attDoc.exists()) {
          setAttendanceRecords(prev => ({...prev, [selectedClass]: attDoc.data().records}))
        } else {
          const students = classData[selectedClass] || []
          const defaultAtt: Record<number, string> = {}
          students.forEach(s => defaultAtt[s.id] = 'present')
          setAttendanceRecords(prev => ({...prev, [selectedClass]: defaultAtt}))
        }
      } catch (err) {
        console.error('Failed to fetch attendance:', err)
      }
    }
    
    fetchAttendance()
  }, [selectedClass, selectedDate])

  // Calculate current class stats
  const currentStudents = selectedClass ? classData[selectedClass] : []
  const studentCount = currentStudents.length
  
  const currentAttendance = attendanceRecords[selectedClass] || {}
  const presentCount = Object.values(currentAttendance).filter(s => s === 'present').length
  const lateCount = Object.values(currentAttendance).filter(s => s === 'late').length
  const leaveCount = Object.values(currentAttendance).filter(s => s === 'leave').length
  const absentCount = Object.values(currentAttendance).filter(s => s === 'absent').length

  // Handlers for status updates
  const setAttendance = (id: number, status: string) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [selectedClass]: {
        ...(prev[selectedClass] || {}),
        [id]: status
      }
    }))
  }

  const setTask = (id: number, status: string) => {
    setTaskRecords(prev => ({
      ...prev,
      [selectedClass]: {
        ...(prev[selectedClass] || {}),
        [id]: status
      }
    }))
  }

  const handleSaveAttendance = async () => {
    if (!selectedClass) return
    setIsSavingAttendance(true)
    const attendanceId = `${selectedClass.replace(/\//g, '_')}_${selectedDate}`
    const recordsToSave = attendanceRecords[selectedClass] || {}
    
    try {
      await setDoc(doc(db, 'attendance', attendanceId), {
        className: selectedClass,
        date: selectedDate,
        records: recordsToSave,
        updatedAt: new Date().toISOString()
      })
      showToast('✅ บันทึกการเช็คชื่อสำเร็จ!', 'success')
      triggerPetAction('success', 'บันทึกเช็คชื่อเรียบร้อยแล้วกั๊บ!')
      recordSave() // 🌟 ให้ EXP สัตว์เลี้ยง
    } catch (error) {
      console.error('Error saving attendance:', error)
      showToast('❌ เกิดข้อผิดพลาดในการบันทึก', 'error')
    } finally {
      setIsSavingAttendance(false)
    }
  }

  const handleCreateNewGrid = async () => {
    if (!newSubjectName.trim() || !selectedClass) return
    setIsCreatingGrid(true)
    
    try {
      let lookupName = selectedClass.trim()
      if (lookupName === 'ป.1') lookupName = 'ป.1/1'
      if (lookupName === 'ป.2') lookupName = 'ป.2/1'
      if (lookupName === 'ป.3') lookupName = 'ป.3/1'
      if (lookupName === 'ป.4') lookupName = 'ป.4/1'
      if (lookupName === 'ป.5') lookupName = 'ป.5/1'
      
      const initialStudents = (classData[lookupName] || []).map(s => ({
        ...s,
        scores: {},
        formats: {}
      }))
      
      const docRef = await addDoc(collection(db, 'grids'), {
        className: selectedClass,
        subjectName: newSubjectName.trim(),
        students: initialStudents,
        columns: ['งานที่ 1', 'งานที่ 2', 'งานที่ 3', 'รวมส่งงาน'],
        assignments: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
      
      router.push(`/teacher/dashboard/grid?sheetId=${docRef.id}`)
    } catch (error) {
      console.error("Error creating grid:", error)
      showToast("❌ เกิดข้อผิดพลาดในการสร้างตารางวิชาใหม่", 'error')
    } finally {
      setIsCreatingGrid(false)
    }
  }

  const handleDeleteGrid = (gridId: string, subjectName: string) => {
    setConfirmModal({
      show: true,
      title: 'ยืนยันการลบตาราง',
      msg: `คุณแน่ใจหรือไม่ว่าต้องการลบตารางวิชา "${subjectName}"?\n⚠️ ข้อมูลคะแนนและการตั้งค่าทั้งหมดจะหายไปและไม่สามารถกู้คืนได้`,
      onConfirm: async () => {
        setConfirmModal(prev => ({...prev, show: false}))
        try {
          await deleteDoc(doc(db, 'grids', gridId))
          setGridsData(prev => prev.filter(g => g.id !== gridId))
          if (selectedGridId === gridId) {
            setSelectedGridId('')
          }
          showToast('🗑️ ลบตารางวิชาสำเร็จ', 'success')
        } catch (err) {
          console.error("Error deleting grid:", err)
          showToast('❌ เกิดข้อผิดพลาดในการลบตาราง', 'error')
        }
      }
    })
  }

  // Trend data with actual Mon-Fri date ranges for last 6 weeks
  const trendData = (() => {
    const today = new Date()
    const weeks: Array<{ week: string; มา: number; ขาดลา: number }> = []

    for (let i = 5; i >= 0; i--) {
      // Find Monday of the week (i weeks ago)
      const d = new Date(today)
      d.setDate(d.getDate() - (i * 7))
      const dayOfWeek = d.getDay() // 0=Sun, 1=Mon...
      const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
      const monday = new Date(d)
      monday.setDate(d.getDate() + diffToMon)

      const friday = new Date(monday)
      friday.setDate(monday.getDate() + 4)

      const fmt = (dt: Date) => `${dt.getDate()}/${dt.getMonth() + 1}`
      const label = `${fmt(monday)} - ${fmt(friday)}`

      if (i === 0) {
        weeks.push({ week: label, มา: presentCount || 40, ขาดลา: (absentCount + lateCount + leaveCount) || 2 })
      } else {
        // Mock historical data for older weeks
        const mockPresent = 36 + Math.floor(Math.random() * 6)
        weeks.push({ week: label, มา: mockPresent, ขาดลา: studentCount - mockPresent })
      }
    }
    return weeks
  })()

  // Calculate Task Submission Data per subject
  const taskGraphData = gridsData.map(grid => {
    let totalExpected = 0;
    let totalSubmitted = 0;
    
    // Number of assignments (exclude the last column 'รวมส่งงาน' if it exists)
    const assignmentCols = grid.columns.filter(c => c !== 'รวมส่งงาน');
    const assignmentCount = assignmentCols.length;
    
    grid.students.forEach(student => {
      totalExpected += assignmentCount;
      Object.values(student.scores || {}).forEach(score => {
        if (score === 'green') totalSubmitted++;
      });
    });
    
    const percentage = totalExpected > 0 ? Math.round((totalSubmitted / totalExpected) * 100) : 0;
    
    return {
      subject: grid.subjectName || 'ไม่มีชื่อ',
      percentage,
      submitted: totalSubmitted,
      expected: totalExpected
    };
  });

  // Chart Data
  const attendanceChartData = [
    { name: 'มา', value: presentCount, color: '#4caf50' },
    { name: 'สาย', value: lateCount, color: '#ffb300' },
    { name: 'ลา', value: leaveCount, color: '#2196f3' },
    { name: 'ขาด', value: absentCount, color: '#f44336' },
  ]

  return (
    <div className={styles.container}>
      {/* Header with Dropdown */}
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <h1 className={styles.title}>แดชบอร์ดจัดการชั้นเรียน</h1>
            <p className={styles.subtitle}>{selectedClass ? `กำลังจัดการห้อง: ${selectedClass}` : 'กรุณาเลือกห้องเรียนเพื่อเริ่มต้น'}</p>
          </div>
          
          <div className={styles.classSelectorWrapper}>
            <div className={styles.customDropdown}>
              <div 
                className={styles.selectorInput} 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              >
                <span>{selectedClass || '-- เลือกห้องเรียน --'}</span>
                <ChevronDown size={20} style={{ transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
              </div>
              
              {isDropdownOpen && (
                <div className={styles.dropdownPopup}>
                  <div className={styles.dropdownOption} onClick={() => handleClassSelect('')}>
                    -- ไม่ระบุ --
                  </div>
                  {Object.keys(classData).map(c => (
                    <div 
                      key={c} 
                      className={styles.dropdownOption}
                      onClick={() => handleClassSelect(c)}
                    >
                      {c} <span style={{ color: 'var(--text-light)', fontSize: '0.9em' }}>({classData[c].length} คน)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Global Stats if no class selected */}
      {!selectedClass && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIconWrapper} style={{ backgroundColor: '#e3f2fd', color: '#1976d2' }}>
              <Users size={24} />
            </div>
            <div>
              <h3>จำนวนห้องเรียนทั้งหมด</h3>
              <div className={styles.statNumber}>{Object.keys(classData).length}</div>
            </div>
          </div>
        </div>
      )}

      {/* No class selected → prompt */}
      {!selectedClass && (
        <div className={styles.emptyMessage}>
          <Users size={56} />
          <p style={{ fontWeight: 700, fontSize: '1.4rem', marginBottom: '0.5rem' }}>เลือกห้องเรียนเพื่อเริ่มต้น</p>
          <p>ใช้ Dropdown ด้านบนขวาเพื่อเลือกห้องที่ต้องการจัดการครับ</p>
        </div>
      )}

      {/* Class Specific Content */}
      {selectedClass && (
        <div className={styles.contentArea}>
          
          {/* Class Stats */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: '#e8f5e9', color: '#388e3c' }}>
                <Users size={24} />
              </div>
              <div>
                <h3>นักเรียนทั้งหมด</h3>
                <div className={styles.statNumber}>{studentCount} คน</div>
              </div>
            </div>
            
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: '#fff3e0', color: '#f57c00' }}>
                <CheckCircle size={24} />
              </div>
              <div>
                <h3>มาเรียน (วันนี้)</h3>
                <div className={styles.statNumber} style={{ color: '#2e7d32' }}>{presentCount}</div>
              </div>
            </div>
            
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: '#ffebee', color: '#d32f2f' }}>
                <Calendar size={24} />
              </div>
              <div>
                <h3>ขาด/ลา/สาย</h3>
                <div className={styles.statNumber} style={{ color: '#d32f2f' }}>{absentCount + leaveCount + lateCount}</div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className={styles.tabsContainer}>
            <button 
              className={`${styles.tab} ${activeTab === 'attendance' ? styles.activeTab : ''}`}
              onClick={() => setActiveTab('attendance')}
            >
              เช็คชื่อ (Attendance)
            </button>
            <button 
              className={`${styles.tab} ${activeTab === 'tasks' ? styles.activeTab : ''}`}
              onClick={() => setActiveTab('tasks')}
            >
              เช็คงาน (Tasks)
            </button>
            <button 
              className={`${styles.tab} ${activeTab === 'grids' ? styles.activeTab : ''}`}
              onClick={() => setActiveTab('grids')}
            >
              แฟ้มรายวิชา (Grids)
            </button>
            <button 
              className={`${styles.tab} ${activeTab === 'analytics' ? styles.activeTab : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              กราฟสรุปผล (Analytics)
            </button>
          </div>

          {/* Tab Content */}
          <div className={styles.tabContent}>
            
            {/* ATTENDANCE TAB */}
            {activeTab === 'attendance' && (
              <div className={styles.studentList}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '12px' }}>
                  <h2 style={{fontSize: '1.2rem', color: 'var(--text-dark)', margin: 0}}>เช็คการมาเรียน</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <label style={{ fontWeight: 600, color: 'var(--text-light)' }}>เลือกวันที่:</label>
                    <input 
                      type="date" 
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', fontFamily: 'inherit' }}
                    />
                  </div>
                </div>

                {currentStudents.map(student => {
                  const status = currentAttendance[student.id] || 'present'
                  return (
                    <div key={student.id} className={styles.studentCard}>
                      <div className={styles.studentInfo}>
                        <div className={styles.studentNumber}>{student.id}</div>
                        <div className={styles.studentName}>{student.name}</div>
                      </div>
                      <div className={styles.attendanceActions}>
                        <button 
                          className={`${styles.attBtn} ${status === 'present' ? `${styles.active} ${styles.present}` : ''}`}
                          onClick={() => setAttendance(student.id, 'present')}
                        >มาเรียน</button>
                        <button 
                          className={`${styles.attBtn} ${status === 'late' ? `${styles.active} ${styles.late}` : ''}`}
                          onClick={() => setAttendance(student.id, 'late')}
                        >สาย</button>
                        <button 
                          className={`${styles.attBtn} ${status === 'leave' ? `${styles.active} ${styles.leave}` : ''}`}
                          onClick={() => setAttendance(student.id, 'leave')}
                        >ลา</button>
                        <button 
                          className={`${styles.attBtn} ${status === 'absent' ? `${styles.active} ${styles.absent}` : ''}`}
                          onClick={() => setAttendance(student.id, 'absent')}
                        >ขาด</button>
                      </div>
                    </div>
                  )
                })}
                <button className={`${styles.fab} ${isSavingAttendance ? styles.saving : ''}`} onClick={handleSaveAttendance} disabled={isSavingAttendance}>
                  <Save size={20} /> {isSavingAttendance ? 'กำลังบันทึก...' : 'บันทึกการเช็คชื่อ'}
                </button>
              </div>
            )}

            {/* TASKS TAB */}
            {activeTab === 'tasks' && (
              <div className={styles.studentList}>
                <div className={styles.taskHeader}>
                  <h2 style={{fontSize: '1.2rem', color: 'var(--text-dark)'}}>สรุปการส่งงานรายวิชา</h2>
                  {gridsData.length > 0 ? (
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <select 
                        className={styles.taskSelector}
                        value={selectedGridId}
                        onChange={(e) => setSelectedGridId(e.target.value)}
                      >
                        {gridsData.map(grid => (
                          <option key={grid.id} value={grid.id}>{grid.subjectName || 'วิชาไม่ได้ตั้งชื่อ'}</option>
                        ))}
                      </select>
                      <button 
                        className={styles.attBtn} 
                        style={{ background: '#e3f2fd', color: '#1565c0', border: '1px solid #bbdefb', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1rem' }}
                        onClick={() => router.push(`/teacher/dashboard/grid?sheetId=${selectedGridId}`)}
                      >
                        <BookOpen size={16} /> แก้ไขตาราง
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-light)' }}>
                      {isLoadingGrids ? 'กำลังโหลด...' : 'ยังไม่มีตารางคะแนนสำหรับห้องนี้'}
                    </span>
                  )}
                </div>

                {gridsData.length > 0 && selectedGridId ? (() => {
                  const activeGrid = gridsData.find(g => g.id === selectedGridId)
                  if (!activeGrid) return null

                  return activeGrid.students.map(student => {
                    let greenCount = 0
                    let orangeCount = 0
                    let redCount = 0

                    if (student.scores) {
                      Object.values(student.scores).forEach(score => {
                        if (score === 'green') greenCount++
                        if (score === 'orange') orangeCount++
                        if (score === 'red') redCount++
                      })
                    }

                    return (
                      <div key={student.id} className={styles.studentCard}>
                        <div className={styles.studentInfo}>
                          <div className={styles.studentNumber}>{student.id}</div>
                          <div className={styles.studentName}>{student.name}</div>
                        </div>
                        <div className={styles.taskStatsGroup}>
                          <div className={styles.statBadge} style={{ background: '#dcfce7', color: '#166534' }}>
                            <CheckSquare size={16} /> ส่งแล้ว {greenCount}
                          </div>
                          <div className={styles.statBadge} style={{ background: '#ffedd5', color: '#9a3412' }}>
                            <Clock size={16} /> ส่งช้า {orangeCount}
                          </div>
                          <div className={styles.statBadge} style={{ background: '#fee2e2', color: '#991b1b' }}>
                            <AlertCircle size={16} /> ค้าง {redCount}
                          </div>
                        </div>
                      </div>
                    )
                  })
                })() : (
                  !isLoadingGrids && (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-light)' }}>
                      <BookOpen size={48} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                      <p>ยังไม่มีข้อมูลรายวิชาสำหรับห้องนี้</p>
                      <p style={{ fontSize: '0.9rem' }}>สร้างตารางคะแนนสำหรับวิชานี้ที่เมนู "ตารางคะแนน (Excel)"</p>
                    </div>
                  )
                )}
              </div>
            )}

            {/* GRIDS TAB */}
            {activeTab === 'grids' && (
              <div className={styles.gridsContainer}>
                <div className={styles.sectionTitle}>
                  แฟ้มตารางคะแนน - {selectedClass}
                </div>
                
                {isLoadingGrids ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-light)' }}>กำลังโหลดแฟ้มรายวิชา...</div>
                ) : (
                  <>
                    {gridsData.map(grid => (
                      <div key={grid.id} className={styles.gridFileCard}>
                        <div className={styles.gridFileTitle}>
                          <FileSpreadsheet size={24} color="#007aff" />
                          <span>{grid.subjectName || 'วิชาไม่ได้ตั้งชื่อ'}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button 
                            className={styles.attBtn} 
                            style={{ padding: '0.6rem 1rem', background: '#ffebee', color: '#d32f2f', border: '1px solid #ffcdd2', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                            onClick={() => handleDeleteGrid(grid.id, grid.subjectName)}
                          >
                            <Trash2 size={16} /> ลบ
                          </button>
                          <button 
                            className={styles.attBtn} 
                            style={{ padding: '0.6rem 1rem', background: '#e3f2fd', color: '#1565c0', border: '1px solid #bbdefb', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                            onClick={() => router.push(`/teacher/dashboard/grid?sheetId=${grid.id}`)}
                          >
                            <BookOpen size={16} /> แก้ไขตาราง
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    <button className={styles.newGridBtn} onClick={() => setIsNewGridModalOpen(true)}>
                      <Plus size={20} /> เพิ่มตารางวิชาใหม่
                    </button>
                  </>
                )}
              </div>
            )}

            {/* ANALYTICS TAB */}
            {activeTab === 'analytics' && (
              <div className={styles.analyticsContainer}>

                {/* Top Row: Donut + Area */}
                <div className={styles.chartGrid}>

                  {/* Premium Donut Chart */}
                  <div className={styles.chartCard}>
                    <div className={styles.chartCardHeader}>
                      <span className={styles.chartIcon}><CheckCircle size={24} color="#f57c00" strokeWidth={2.5} /></span>
                      <div>
                        <h3 className={styles.chartTitle}>สัดส่วนการมาเรียน</h3>
                        <p className={styles.chartSub}>วันนี้ · {selectedClass}</p>
                      </div>
                    </div>
                    <div className={styles.donutWrapper}>
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie
                            data={attendanceChartData}
                            cx="50%" cy="50%"
                            innerRadius={70} outerRadius={95}
                            paddingAngle={4}
                            dataKey="value"
                            startAngle={90} endAngle={-270}
                          >
                            {attendanceChartData.map((entry, index) => (
                              <Cell key={`c-${index}`} fill={entry.color} stroke="none" />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: 'rgba(255,255,255,0.9)',
                              border: 'none',
                              borderRadius: '12px',
                              boxShadow: '0 8px 30px rgba(0,0,0,0.1)',
                              fontSize: '0.95rem',
                              padding: '10px 14px'
                            }}
                            formatter={(value: any, name: any) => [`${value} คน`, name]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center label */}
                      <div className={styles.donutCenter}>
                        <span className={styles.donutTotal}>{studentCount}</span>
                        <span className={styles.donutLabel}>ทั้งหมด</span>
                      </div>
                    </div>
                    {/* Legend */}
                    <div className={styles.legendGrid}>
                      {attendanceChartData.map(d => (
                        <div key={d.name} className={styles.legendItem}>
                          <div className={styles.legendDot} style={{ background: d.color }} />
                          <div>
                            <span className={styles.legendName}>{d.name}</span>
                            <span className={styles.legendValue}>{d.value} คน</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Premium Area Chart */}
                  <div className={styles.chartCardFull}>
                    <div className={styles.chartCardHeader}>
                      <span className={styles.chartIcon}><TrendingUp size={24} color="#007aff" strokeWidth={2.5}/></span>
                      <div>
                        <h3 className={styles.chartTitle}>เทรนด์การมาเรียน</h3>
                        <p className={styles.chartSub}>ย้อนหลัง 6 สัปดาห์</p>
                      </div>
                    </div>
                    <ResponsiveContainer width="100%" height={270}>
                      <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#34c759" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#34c759" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="absentGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ff3b30" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#ff3b30" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" />
                        <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#8e9196' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 12, fill: '#8e9196' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            background: 'rgba(255,255,255,0.95)',
                            border: 'none',
                            borderRadius: '12px',
                            boxShadow: '0 8px 30px rgba(0,0,0,0.1)',
                            padding: '10px 14px'
                          }}
                          formatter={(value: any, name: any) => [`${value} คน`, name]}
                        />
                        <Area type="monotone" dataKey="มา" stroke="#34c759" strokeWidth={3} fillOpacity={1} fill="url(#presentGrad)" dot={{ fill: '#34c759', strokeWidth: 2, r: 4, stroke: '#fff' }} activeDot={{ r: 6, strokeWidth: 0 }} />
                        <Area type="monotone" dataKey="ขาดลา" stroke="#ff3b30" strokeWidth={3} fillOpacity={1} fill="url(#absentGrad)" dot={{ fill: '#ff3b30', strokeWidth: 2, r: 4, stroke: '#fff' }} activeDot={{ r: 6, strokeWidth: 0 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                </div>

                {/* Bottom Row: Radial Bar (attendance rate per type) */}
                <div className={styles.chartCardFull}>
                  <div className={styles.chartCardHeader}>
                    <span className={styles.chartIcon}><Activity size={24} color="#f57c00" strokeWidth={2.5}/></span>
                    <div>
                      <h3 className={styles.chartTitle}>อัตราการมาเรียน (% ของห้อง)</h3>
                      <p className={styles.chartSub}>แสดงเป็นเปอร์เซ็นต์จากนักเรียนทั้งหมด {studentCount} คน</p>
                    </div>
                  </div>
                  <div className={styles.radialGrid}>
                    {[
                      { label: 'มาเรียน', count: presentCount, color: '#34c759', bg: '#f0fff4' },
                      { label: 'สาย', count: lateCount, color: '#ff9f0a', bg: '#fffbf0' },
                      { label: 'ลา', count: leaveCount, color: '#007aff', bg: '#f0f7ff' },
                      { label: 'ขาด', count: absentCount, color: '#ff3b30', bg: '#fff5f5' },
                    ].map(item => {
                      const pct = studentCount ? Math.round((item.count / studentCount) * 100) : 0
                      return (
                        <div key={item.label} className={styles.radialItem} style={{ background: item.bg }}>
                          <div className={styles.radialChartWrap}>
                            <ResponsiveContainer width={120} height={120}>
                              <RadialBarChart
                                cx="50%" cy="50%"
                                innerRadius={38} outerRadius={52}
                                startAngle={90} endAngle={-270}
                                data={[{ value: pct, fill: item.color }, { value: 100 - pct, fill: 'rgba(0,0,0,0.05)' }]}
                              >
                                <RadialBar dataKey="value" cornerRadius={8} background={false} />
                              </RadialBarChart>
                            </ResponsiveContainer>
                            <div className={styles.radialCenter}>
                              <span className={styles.radialPct} style={{ color: item.color }}>{pct}%</span>
                            </div>
                          </div>
                          <div className={styles.radialInfo}>
                            <span className={styles.radialLabel}>{item.label}</span>
                            <span className={styles.radialCount} style={{ color: item.color }}>{item.count} คน</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Task Submission Graph */}
                <div className={styles.chartCardFull} style={{ marginTop: '1.5rem' }}>
                  <div className={styles.chartCardHeader}>
                    <span className={styles.chartIcon}><BarChart3 size={24} color="#9c27b0" strokeWidth={2.5}/></span>
                    <div>
                      <h3 className={styles.chartTitle}>ภาพรวมการส่งงานแต่ละวิชา</h3>
                      <p className={styles.chartSub}>เปอร์เซ็นต์การส่งงานของนักเรียนทั้งห้อง</p>
                    </div>
                  </div>
                  
                  {gridsData.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-light)' }}>
                      ยังไม่มีตารางวิชาให้แสดงข้อมูล
                    </div>
                  ) : (
                    <div style={{ padding: '1rem 0' }}>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={taskGraphData} margin={{ top: 20, right: 30, left: -20, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                          <XAxis dataKey="subject" tick={{ fontSize: 13, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${val}%`} />
                          <Tooltip 
                            cursor={{ fill: 'rgba(0,0,0,0.02)' }}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', padding: '12px' }}
                            formatter={(value: any) => [`${value}%`, 'อัตราการส่งงาน']}
                          />
                          <Bar dataKey="percentage" radius={[6, 6, 0, 0]} maxBarSize={50}>
                            {taskGraphData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.percentage >= 80 ? '#34c759' : entry.percentage >= 50 ? '#ffcc00' : '#ff3b30'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* New Grid Modal */}
      {isNewGridModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <h3 className={styles.modalTitle}>สร้างตารางวิชาใหม่</h3>
            <input 
              type="text" 
              className={styles.modalInput} 
              placeholder="เช่น คณิตศาสตร์เพิ่มเติม, วิทยาศาสตร์" 
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              autoFocus
            />
            <div className={styles.modalActions}>
              <button 
                className={styles.modalCancelBtn} 
                onClick={() => setIsNewGridModalOpen(false)}
                disabled={isCreatingGrid}
              >
                ยกเลิก
              </button>
              <button 
                className={styles.modalConfirmBtn} 
                onClick={handleCreateNewGrid}
                disabled={isCreatingGrid || !newSubjectName.trim()}
              >
                {isCreatingGrid ? 'กำลังสร้าง...' : 'สร้างตาราง'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.show && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <h3 className={styles.modalTitle} style={{ color: '#d32f2f' }}>{confirmModal.title}</h3>
            <p style={{ marginBottom: '1.5rem', lineHeight: '1.5', color: 'var(--text-dark)', whiteSpace: 'pre-wrap' }}>
              {confirmModal.msg}
            </p>
            <div className={styles.modalActions}>
              <button 
                className={styles.modalCancelBtn} 
                onClick={() => setConfirmModal(prev => ({...prev, show: false}))}
              >
                ยกเลิก
              </button>
              <button 
                className={styles.modalDeleteBtn} 
                onClick={confirmModal.onConfirm}
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <div className={`${styles.toast} ${toast.show ? styles.show : ''} ${styles[toast.type]}`}>
        {toast.msg}
      </div>
    </div>
  )
}
