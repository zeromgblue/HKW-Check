/* eslint-disable */
'use client'

import { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import styles from './page.module.css'
import { 
  LogOut, CheckCircle, Clock, AlertCircle, Calendar, 
  BookOpen, FileSpreadsheet, Activity, BarChart3, CheckSquare, ChevronDown, XCircle,
  Sun, Moon
} from 'lucide-react'
import { db } from '@/lib/firebase'
import { collection, getDocs, query, where } from 'firebase/firestore'
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'
import StudentSidebar from '@/components/StudentSidebar/StudentSidebar'

interface StudentAuth {
  id: number
  name: string
  className: string
}

interface GridData {
  id: string
  subjectName: string
  columns: string[]
  assignments: Record<number, string>
  students: Array<{ id: number; name: string; scores: Record<number, string> }>
}

interface AttendanceRecord {
  date: string
  status: 'present' | 'late' | 'leave' | 'absent' | 'unknown'
}

type TabType = 'dashboard' | 'attendance' | 'tasks' | 'grids' | 'analytics' | 'settings'

function StudentDashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = (searchParams.get('tab') as TabType) || 'dashboard'
  const [student, setStudent] = useState<StudentAuth | null>(null)
  const [loading, setLoading] = useState(true)
  const [theme, setTheme] = useState('light')
  
  // Data States
  const [gridsData, setGridsData] = useState<GridData[]>([])
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([])
  
  // Dropdown & Modal States
  const [isMonthDropdownOpen, setIsMonthDropdownOpen] = useState(false)
  const [isSubjectDropdownOpen, setIsSubjectDropdownOpen] = useState(false)
  const [viewingGridId, setViewingGridId] = useState<string | null>(null)
  
  const monthRef = useRef<HTMLDivElement>(null)
  const subjectRef = useRef<HTMLDivElement>(null)

  // Filters
  const currentMonthStr = new Date().toISOString().slice(0, 7) // YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr)
  const [selectedGridId, setSelectedGridId] = useState<string>('')

  // Stats
  const [totalTasksExpected, setTotalTasksExpected] = useState(0)
  const [totalTasksSubmitted, setTotalTasksSubmitted] = useState(0)
  const [totalTasksMissing, setTotalTasksMissing] = useState(0)
  
  const [presentCount, setPresentCount] = useState(0)
  const [lateCount, setLateCount] = useState(0)
  const [leaveCount, setLeaveCount] = useState(0)
  const [absentCount, setAbsentCount] = useState(0)

  useEffect(() => {
    // Suppress Recharts defaultProps warnings in development console
    const originalError = console.error
    console.error = (...args: any[]) => {
      if (typeof args[0] === 'string' && args[0].includes('Support for defaultProps will be removed')) {
        return
      }
      originalError.apply(console, args)
    }

    const checkAuth = async () => {
      const authData = localStorage.getItem('hkw_student_auth')
      if (!authData) {
        router.push('/student')
        return
      }
      try {
        const parsed = JSON.parse(authData)
        setStudent(parsed)
        fetchData(parsed)
      } catch (err) {
        router.push('/student')
      }
    }
    
    // Load theme
    const savedTheme = localStorage.getItem('hkw_theme') || 'light'
    setTheme(savedTheme)
    document.documentElement.setAttribute('data-theme', savedTheme)

    checkAuth()

    const handleClickOutside = (e: MouseEvent) => {
      if (monthRef.current && !monthRef.current.contains(e.target as Node)) {
        setIsMonthDropdownOpen(false)
      }
      if (subjectRef.current && !subjectRef.current.contains(e.target as Node)) {
        setIsSubjectDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      console.error = originalError
    }
  }, [router])

  // Apply theme when it changes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('hkw_theme', theme)
  }, [theme])

  const fetchData = async (stu: StudentAuth) => {
    try {
      const qGrids = query(collection(db, 'grids'), where('className', '==', stu.className))
      const gridsSnap = await getDocs(qGrids)
      const grids: GridData[] = []
      
      let expected = 0
      let submitted = 0
      let missing = 0

      gridsSnap.forEach(doc => {
        const data = doc.data() as Omit<GridData, 'id'>
        grids.push({ id: doc.id, ...data })
        
        const studentRecord = (data.students || []).find((s) => s.id === stu.id)
        const scores = studentRecord ? studentRecord.scores : {}
        const cols = data.columns || []
        const assignmentCols = cols.filter(c => c !== 'รวมส่งงาน')
        
        expected += assignmentCols.length
        
        assignmentCols.forEach((_, idx) => {
          const val = scores[idx]
          if (val === 'green' || val === 'orange') submitted++
          else if (val === 'red') missing++
        })
      })

      setGridsData(grids)
      if (grids.length > 0) setSelectedGridId(grids[0].id)
      
      setTotalTasksExpected(expected)
      setTotalTasksSubmitted(submitted)
      setTotalTasksMissing(missing)

      const attSnap = await getDocs(collection(db, 'attendance'))
      const history: AttendanceRecord[] = []
      const classPrefix = stu.className.replace(/\//g, '_')
      
      let pCount = 0, lCount = 0, leCount = 0, aCount = 0

      attSnap.forEach(doc => {
        if (doc.id.startsWith(classPrefix)) {
          const data = doc.data()
          const date = data.date || doc.id.split('_').pop()
          const records = data.records || {}
          const status = records[stu.id]
          
          if (status && status !== 'unknown') {
            history.push({ date, status })
            if (status === 'present') pCount++
            if (status === 'late') lCount++
            if (status === 'leave') leCount++
            if (status === 'absent') aCount++
          }
        }
      })
      
      history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

      setAttendanceHistory(history)
      setPresentCount(pCount)
      setLateCount(lCount)
      setLeaveCount(leCount)
      setAbsentCount(aCount)

    } catch (error) {
      console.error("Error fetching student data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('hkw_student_auth')
    router.push('/student')
  }

  const availableMonths = useMemo(() => {
    const months = new Set<string>()
    months.add(currentMonthStr)
    attendanceHistory.forEach(r => {
      if (r.date) months.add(r.date.substring(0, 7))
    })
    return Array.from(months).sort().reverse()
  }, [attendanceHistory, currentMonthStr])

  const formatMonth = (ym: string) => {
    const [y, m] = ym.split('-')
    const date = new Date(parseInt(y), parseInt(m) - 1, 1)
    return date.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
  }

  if (loading || !student) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingWrapper}>
          <div className={styles.loaderCircles}>
            <div className={styles.loaderCircle}></div>
            <div className={styles.loaderCircle}></div>
            <div className={styles.loaderCircle}></div>
          </div>
          <div className={styles.loadingText}>กำลังเตรียมข้อมูลของคุณ...</div>
        </div>
      </div>
    )
  }

  const filteredAttendance = attendanceHistory.filter(record => record.date.startsWith(selectedMonth))

  const attendanceChartData = [
    { name: 'มาเรียน', value: presentCount, color: '#34c759' },
    { name: 'สาย', value: lateCount, color: '#ff9f0a' },
    { name: 'ลา', value: leaveCount, color: '#007aff' },
    { name: 'ขาด', value: absentCount, color: '#ff3b30' },
  ].filter(d => d.value > 0)
  
  const totalAttDays = presentCount + lateCount + leaveCount + absentCount

  const taskGraphData = gridsData.map(grid => {
    let tExpected = 0
    let tSubmitted = 0
    const assignmentCols = grid.columns.filter(c => c !== 'รวมส่งงาน')
    tExpected = assignmentCols.length
    
    const sRec = grid.students.find(s => s.id === student.id)
    if (sRec && sRec.scores) {
      assignmentCols.forEach((_, idx) => {
        if (sRec.scores[idx] === 'green' || sRec.scores[idx] === 'orange') tSubmitted++
      })
    }
    const percentage = tExpected > 0 ? Math.round((tSubmitted / tExpected) * 100) : 0
    return {
      subject: grid.subjectName || 'ไม่ระบุ',
      percentage, submitted: tSubmitted, expected: tExpected
    }
  })

  const navigateTab = (tab: string) => {
    router.push(`/student/dashboard?tab=${tab}`, { scroll: false })
  }

  return (
    <div className={styles.pageWrapper}>
      <StudentSidebar studentName={student.name} className={student.className} />
      <div className={styles.container}>

      {/* Page Title Header */}
      <header className={`${styles.glassCard} ${styles.header}`}>
        <div className={styles.headerTop}>
          <div className={styles.avatar}>
            <img src="/logo.jpg" alt="โลโก้โรงเรียน" className={styles.avatarImg} />
          </div>
          <div>
            <h1 className={styles.title}>{student.name}</h1>
            <p className={styles.subtitle}>ชั้น {student.className} · เลขที่ {student.id}</p>
          </div>
        </div>
      </header>

      {/* DASHBOARD OVERVIEW */}
      {activeTab === 'dashboard' && (
        <>
        {/* Stats Cards */}
        <div className={styles.statsGrid}>
          <div className={`${styles.glassCard} ${styles.statCard} ${styles.noHover}`}>
            <div className={styles.statIconWrapper} style={{ backgroundColor: 'rgba(56, 142, 60, 0.1)', color: '#388e3c' }}>
              <Activity size={22} />
            </div>
            <div>
              <h3>การมาเรียนวันนี้</h3>
              {(() => {
                 const today = new Date().toISOString().split('T')[0]
                 const todayRecord = attendanceHistory.find(r => r.date === today)
                 let statusText = 'ยังไม่ถูกเช็ค'
                 let statusColor = 'var(--text-dark)'
                 if (todayRecord) {
                   if (todayRecord.status === 'present') { statusText = 'มาเรียน'; statusColor = '#2e7d32' }
                   else if (todayRecord.status === 'late') { statusText = 'สาย'; statusColor = '#f57f17' }
                   else if (todayRecord.status === 'leave') { statusText = 'ลา'; statusColor = '#1565c0' }
                   else if (todayRecord.status === 'absent') { statusText = 'ขาด'; statusColor = '#c62828' }
                 }
                 return <div className={styles.statNumber} style={{ color: statusColor }}>{statusText}</div>
              })()}
            </div>
          </div>
          
          <div className={`${styles.glassCard} ${styles.statCard}`} onClick={() => navigateTab('tasks')}>
            <div className={styles.statIconWrapper} style={{ backgroundColor: 'rgba(22, 163, 74, 0.1)', color: '#16a34a' }}>
              <CheckCircle size={22} />
            </div>
            <div>
              <h3>ส่งงานแล้ว</h3>
              <div className={styles.statNumber} style={{ color: '#16a34a' }}>{totalTasksSubmitted} <span style={{fontSize: '0.9rem'}}>งาน</span></div>
              <div className={styles.statHint}>คลิกดูรายละเอียด ➔</div>
            </div>
          </div>
          
          <div className={`${styles.glassCard} ${styles.statCard}`} onClick={() => navigateTab('tasks')}>
            <div className={styles.statIconWrapper} style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#dc2626' }}>
              <AlertCircle size={22} />
            </div>
            <div>
              <h3>ค้างส่ง</h3>
              <div className={styles.statNumber} style={{ color: '#dc2626' }}>{totalTasksMissing} <span style={{fontSize: '0.9rem'}}>งาน</span></div>
              <div className={styles.statHint}>คลิกดูรายละเอียด ➔</div>
            </div>
          </div>
        </div>

        {/* Quick summary chart */}
        <div className={styles.chartGrid}>
          <div className={`${styles.glassCard} ${styles.chartCard}`}>
            <div className={styles.chartCardHeader}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(52,199,89,0.1)', width: 38, height: 38 }}>
                <CheckCircle size={20} color="#34c759" />
              </div>
              <div>
                <h3 className={styles.chartTitle}>สัดส่วนการมาเรียน</h3>
                <p className={styles.chartSub}>ภาพรวมตลอดภาคเรียน</p>
              </div>
            </div>
            {totalAttDays === 0 ? (
              <div className={styles.emptyState}>ไม่มีข้อมูลการมาเรียน</div>
            ) : (
              <div style={{ position: 'relative', height: 200, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={attendanceChartData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value" startAngle={90} endAngle={-270}>
                      {attendanceChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <RechartsTooltip formatter={(value: any, name: any) => [`${value} วัน`, name]} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(10px)' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: 'absolute', textAlign: 'center', pointerEvents: 'none' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1 }}>{totalAttDays}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginTop: 4 }}>วันทั้งหมด</div>
                </div>
              </div>
            )}
          </div>

          <div className={`${styles.glassCard} ${styles.chartCard}`}>
            <div className={styles.chartCardHeader}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(0,122,255,0.1)', width: 38, height: 38 }}>
                <BarChart3 size={20} color="#007aff" />
              </div>
              <div>
                <h3 className={styles.chartTitle}>การส่งงานรายวิชา</h3>
                <p className={styles.chartSub}>อัตราส่งงาน (%)</p>
              </div>
            </div>
            {taskGraphData.length === 0 ? (
              <div className={styles.emptyState}>ไม่มีข้อมูลรายวิชา</div>
            ) : (
              <div style={{ height: 200, marginTop: '0.5rem' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                    <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={val => `${val}%`} />
                    <RechartsTooltip formatter={(value: any) => [`${value}%`, 'ส่งงานแล้ว']} cursor={{ fill: 'rgba(0,0,0,0.02)' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(10px)' }} />
                    <Bar dataKey="percentage" radius={[6, 6, 0, 0]} maxBarSize={35}>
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
        </>
      )}

      {/* Tab Content */}
      <div className={styles.contentArea}>
        
        {/* ATTENDANCE TAB */}
        {activeTab === 'attendance' && (
          <div className={`${styles.glassCard} ${styles.sectionBox}`}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>ประวัติการมาเรียน</h2>
              
              <div className={styles.customDropdown} ref={monthRef}>
                <div 
                  className={styles.selectorInput} 
                  onClick={() => setIsMonthDropdownOpen(!isMonthDropdownOpen)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Calendar size={16} style={{ opacity: 0.7 }} />
                    {formatMonth(selectedMonth)}
                  </div>
                  <ChevronDown size={16} />
                </div>
                {isMonthDropdownOpen && (
                  <div className={styles.dropdownPopup}>
                    {availableMonths.map((ym) => (
                      <div 
                        key={ym} 
                        className={`${styles.dropdownOption} ${selectedMonth === ym ? styles.active : ''}`}
                        onClick={() => { setSelectedMonth(ym); setIsMonthDropdownOpen(false) }}
                      >
                        {formatMonth(ym)}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {filteredAttendance.length === 0 ? (
              <div className={styles.emptyState}>
                <Calendar size={40} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                <p>ไม่พบประวัติการเช็คชื่อในเดือนนี้</p>
              </div>
            ) : (
              <div className={styles.list}>
                {filteredAttendance.map((record, index) => {
                  const d = new Date(record.date)
                  const dateStr = d.toLocaleDateString('th-TH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                  
                  let badgeClass = ''
                  let label = ''
                  let Icon = CheckCircle
                  
                  if (record.status === 'present') { badgeClass = styles.badgeGreen; label = 'มาเรียน'; Icon = CheckCircle }
                  else if (record.status === 'late') { badgeClass = styles.badgeOrange; label = 'สาย'; Icon = Clock }
                  else if (record.status === 'leave') { badgeClass = styles.badgeBlue; label = 'ลา'; Icon = BookOpen }
                  else if (record.status === 'absent') { badgeClass = styles.badgeRed; label = 'ขาด'; Icon = AlertCircle }

                  let accentClass = ''
                  if (record.status === 'present') accentClass = styles.accentGreen
                  else if (record.status === 'late') accentClass = styles.accentOrange
                  else if (record.status === 'leave') accentClass = styles.accentBlue
                  else if (record.status === 'absent') accentClass = styles.accentRed

                  return (
                    <div key={index} className={`${styles.listItem} ${accentClass}`}>
                      <div className={styles.historyDate}>{dateStr}</div>
                      <div className={`${styles.statusBadge} ${badgeClass}`}>
                        <Icon size={14} /> {label}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TASKS TAB */}
        {activeTab === 'tasks' && (
          <div className={`${styles.glassCard} ${styles.sectionBox}`}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>สถานะการส่งงาน</h2>
              
              {gridsData.length > 0 && (
                <div className={styles.customDropdown} ref={subjectRef}>
                  <div 
                    className={styles.selectorInput} 
                    onClick={() => setIsSubjectDropdownOpen(!isSubjectDropdownOpen)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <BookOpen size={16} style={{ opacity: 0.7 }} />
                      {gridsData.find(g => g.id === selectedGridId)?.subjectName || 'เลือกวิชา'}
                    </div>
                    <ChevronDown size={16} />
                  </div>
                  {isSubjectDropdownOpen && (
                    <div className={styles.dropdownPopup}>
                      {gridsData.map(grid => (
                        <div 
                          key={grid.id} 
                          className={`${styles.dropdownOption} ${selectedGridId === grid.id ? styles.active : ''}`}
                          onClick={() => { setSelectedGridId(grid.id); setIsSubjectDropdownOpen(false) }}
                        >
                          {grid.subjectName || 'วิชาไม่ได้ตั้งชื่อ'}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>

            {gridsData.length === 0 ? (
              <div className={styles.emptyState}>
                <BookOpen size={40} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                <p>ยังไม่มีข้อมูลรายวิชาสำหรับห้องนี้</p>
              </div>
            ) : selectedGridId ? (() => {
              const activeGrid = gridsData.find(g => g.id === selectedGridId)
              if (!activeGrid) return null

              const assignmentCols = activeGrid.columns.filter(c => c !== 'รวมส่งงาน')
              const studentRec = activeGrid.students.find(s => s.id === student.id)
              const scores = studentRec ? studentRec.scores : {}

              if (assignmentCols.length === 0) {
                 return <div className={styles.emptyState}>ยังไม่มีการสั่งงานในวิชานี้</div>
              }

              return (
                <div className={styles.list}>
                  {assignmentCols.map((colName, index) => {
                    const status = scores[index] || 'empty'
                    const assignmentDesc = activeGrid.assignments?.[index]
                    
                    let badgeClass = styles.badgeGray
                    let label = 'รอตรวจ'
                    let Icon = Activity
                    
                    if (status === 'green') { badgeClass = styles.badgeGreen; label = 'ส่งแล้ว'; Icon = CheckSquare }
                    else if (status === 'orange') { badgeClass = styles.badgeOrange; label = 'ส่งช้า'; Icon = Clock }
                    else if (status === 'red') { badgeClass = styles.badgeRed; label = 'ขาดส่ง'; Icon = AlertCircle }

                    let accentClass = styles.accentGray
                    if (status === 'green') accentClass = styles.accentGreen
                    else if (status === 'orange') accentClass = styles.accentOrange
                    else if (status === 'red') accentClass = styles.accentRed

                    return (
                      <div key={index} className={`${styles.listItem} ${accentClass}`}>
                        <div className={styles.listInfo}>
                          <h4>{colName}</h4>
                          {assignmentDesc && <p className={styles.listSub}>{assignmentDesc}</p>}
                        </div>
                        <div className={`${styles.statusBadge} ${badgeClass}`}>
                          <Icon size={14} /> {label}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })() : null}
          </div>
        )}

        {/* GRIDS TAB */}
        {activeTab === 'grids' && (
          <div className={`${styles.glassCard} ${styles.sectionBox}`}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>แฟ้มตารางคะแนนวิชา</h2>
            </div>

            {gridsData.length === 0 ? (
              <div className={styles.emptyState}>
                <FileSpreadsheet size={40} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                <p>ยังไม่มีข้อมูลแฟ้มตารางคะแนน</p>
              </div>
            ) : (
              <div className={styles.list}>
                {gridsData.map(grid => {
                  const assignmentCount = grid.columns.filter(c => c !== 'รวมส่งงาน').length
                  return (
                    <div key={grid.id} className={styles.listItem}>
                      <div className={styles.listInfo} style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                        <div className={styles.statIconWrapper} style={{ width: 40, height: 40, background: 'rgba(37,99,235,0.1)' }}>
                          <BookOpen size={18} color="#2563eb" />
                        </div>
                        <div>
                          <h4>{grid.subjectName || 'วิชาไม่ได้ตั้งชื่อ'}</h4>
                          <p className={styles.listSub}>จำนวนงาน: {assignmentCount} ชิ้น</p>
                        </div>
                      </div>
                      <button className={styles.gridCardBtn} onClick={() => setViewingGridId(grid.id)}>
                        <FileSpreadsheet size={16} /> ดูตารางคะแนน
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === 'analytics' && (
          <div className={styles.chartGrid}>
            <div className={`${styles.glassCard} ${styles.chartCard}`}>
              <div className={styles.chartCardHeader}>
                <div className={styles.statIconWrapper} style={{ background: 'rgba(52,199,89,0.1)', width: 38, height: 38 }}>
                  <CheckCircle size={20} color="#34c759" />
                </div>
                <div>
                  <h3 className={styles.chartTitle}>สัดส่วนการมาเรียน</h3>
                  <p className={styles.chartSub}>ตลอดปีการศึกษา</p>
                </div>
              </div>

              {totalAttDays === 0 ? (
                <div className={styles.emptyState}>ไม่มีข้อมูลการมาเรียน</div>
              ) : (
                <div style={{ position: 'relative', height: 220, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={attendanceChartData}
                        cx="50%" cy="50%"
                        innerRadius={60} outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                        startAngle={90} endAngle={-270}
                      >
                        {attendanceChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <RechartsTooltip 
                        formatter={(value: any, name: any) => [`${value} วัน`, name]}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(10px)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ position: 'absolute', textAlign: 'center', pointerEvents: 'none' }}>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1 }}>{totalAttDays}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: 4 }}>วันทั้งหมด</div>
                  </div>
                </div>
              )}
            </div>

            <div className={`${styles.glassCard} ${styles.chartCard}`}>
              <div className={styles.chartCardHeader}>
                <div className={styles.statIconWrapper} style={{ background: 'rgba(0,122,255,0.1)', width: 38, height: 38 }}>
                  <BarChart3 size={20} color="#007aff" />
                </div>
                <div>
                  <h3 className={styles.chartTitle}>การส่งงานรายวิชา</h3>
                  <p className={styles.chartSub}>เปรียบเทียบอัตราการส่งงาน (%)</p>
                </div>
              </div>

              {taskGraphData.length === 0 ? (
                <div className={styles.emptyState}>ไม่มีข้อมูลรายวิชา</div>
              ) : (
                <div style={{ height: 220, marginTop: '1rem' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={taskGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                      <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={val => `${val}%`} />
                      <RechartsTooltip 
                        formatter={(value: any) => [`${value}%`, 'ส่งงานแล้ว']}
                        cursor={{ fill: 'rgba(0,0,0,0.02)' }}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(10px)' }}
                      />
                      <Bar dataKey="percentage" radius={[6, 6, 0, 0]} maxBarSize={35}>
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

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className={`${styles.glassCard} ${styles.sectionBox}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>ตั้งค่า (Settings)</h2>
          </div>
          
          <div className={styles.settingsGroup}>
            <h3 className={styles.settingsGroupTitle}>ธีมของระบบ</h3>
            <div className={styles.themeOptions}>
              <button 
                className={`${styles.themeBtn} ${theme === 'light' ? styles.activeTheme : ''}`}
                onClick={() => setTheme('light')}
              >
                <Sun size={20} />
                <span>โหมดสว่าง (Light)</span>
              </button>
              <button 
                className={`${styles.themeBtn} ${theme === 'dark' ? styles.activeTheme : ''}`}
                onClick={() => setTheme('dark')}
              >
                <Moon size={20} />
                <span>โหมดมืด (Dark)</span>
              </button>
            </div>
          </div>
          
          <div className={styles.settingsGroup}>
            <h3 className={styles.settingsGroupTitle}>การแจ้งเตือน</h3>
            <label className={styles.toggleRow}>
              <div>
                <div className={styles.toggleTitle}>แจ้งเตือนเมื่อครูสั่งงานใหม่</div>
                <div className={styles.toggleSub}>รับการแจ้งเตือนผ่านเบราว์เซอร์</div>
              </div>
              <div className={styles.toggleSwitch}>
                <input type="checkbox" defaultChecked />
                <span className={styles.slider}></span>
              </div>
            </label>
            <label className={styles.toggleRow}>
              <div>
                <div className={styles.toggleTitle}>แจ้งเตือนงานค้างส่ง</div>
                <div className={styles.toggleSub}>เตือนเมื่อใกล้ถึงกำหนดส่ง</div>
              </div>
              <div className={styles.toggleSwitch}>
                <input type="checkbox" defaultChecked />
                <span className={styles.slider}></span>
              </div>
            </label>
          </div>
        </div>
      )}

      {/* Modal for Viewing Grid */}
      {viewingGridId && (() => {
        const activeGrid = gridsData.find(g => g.id === viewingGridId)
        if (!activeGrid) return null

        const calculateTotal = (stu: { scores: Record<number, string> }) => {
          let t = 0
          for (let i = 0; i < activeGrid.columns.length - 1; i++) {
            if (stu.scores[i] === 'green' || stu.scores[i] === 'orange') t++
          }
          return t
        }

        return (
          <div className={styles.modalOverlay} onClick={() => setViewingGridId(null)}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h2 className={styles.modalTitle}>
                  <BookOpen size={24} color="#007aff" /> {activeGrid.subjectName || 'วิชาไม่ได้ตั้งชื่อ'}
                </h2>
                <button className={styles.closeBtn} onClick={() => setViewingGridId(null)}>
                  <XCircle size={28} />
                </button>
              </div>

              {activeGrid.students.length === 0 ? (
                <div className={styles.emptyState}>ไม่พบข้อมูลนักเรียนในวิชานี้</div>
              ) : (
                <div className={styles.modalBody}>
                  <table className={styles.excelTable}>
                    <thead>
                      <tr>
                        <th>เลขที่</th>
                        <th>ชื่อ - นามสกุล</th>
                        {activeGrid.columns.map((col, idx) => (
                          <th key={idx} style={idx === activeGrid.columns.length - 1 ? { textAlign: 'center', background: 'rgba(0, 122, 255, 0.08)', color: '#007aff', minWidth: '100px' } : { minWidth: '120px' }}>
                            {col}
                            {idx !== activeGrid.columns.length - 1 && activeGrid.assignments?.[idx] && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem', fontWeight: 'normal' }}>
                                {activeGrid.assignments[idx]}
                              </div>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeGrid.students.map((stu) => {
                        const isMe = stu.id === student.id
                        const total = calculateTotal(stu)
                        return (
                          <tr 
                            key={stu.id} 
                            className={isMe ? styles.highlightRow : ''}
                          >
                            <td align="center" style={isMe ? { fontWeight: 700 } : {}}>{stu.id}</td>
                            <td style={{ minWidth: '200px', ...(isMe ? { fontWeight: 700, color: '#007aff' } : {}) }}>
                              {stu.name} {isMe && <span style={{ fontSize: '0.75rem', background: 'rgba(0,122,255,0.12)', padding: '2px 8px', borderRadius: '10px', marginLeft: '0.4rem' }}>คุณ</span>}
                            </td>
                            {activeGrid.columns.map((_, idx) => {
                              const isTotalCol = idx === activeGrid.columns.length - 1
                              const status = stu.scores[idx]
                              return (
                                <td key={idx} align="center" style={isTotalCol ? { fontWeight: 700, fontSize: '1.2rem', color: '#007aff', background: 'rgba(0, 122, 255, 0.04)' } : {}}>
                                  {isTotalCol ? total : (
                                    <div className={styles.cellIcon}>
                                      {status === 'green' && <CheckCircle size={20} color="#16a34a" />}
                                      {status === 'orange' && <Clock size={20} color="#d97706" />}
                                      {status === 'red' && <XCircle size={20} color="#dc2626" />}
                                      {(!status || status === 'empty') && <span style={{ color: '#cbd5e1' }}>-</span>}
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
              )}
            </div>
          </div>
        )
      })()}

      </div>
    </div>
  )
}

export default function StudentDashboard() {
  return (
    <Suspense fallback={<div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>กำลังโหลด...</div>}>
      <StudentDashboardContent />
    </Suspense>
  )
}
