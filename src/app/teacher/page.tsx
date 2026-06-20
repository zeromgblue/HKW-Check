/* eslint-disable */
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from './page.module.css'
import { Lock, Mail } from 'lucide-react'

export default function TeacherLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    
    // จำลองการ Login (จะเชื่อมต่อ Firebase จริงในภายหลัง)
    setTimeout(() => {
      setLoading(false)
      router.push('/teacher/dashboard')
    }, 1000)
  }

  return (
    <div className={styles.container}>
      <div className={styles.loginCard}>
        <div className={styles.header}>
          <div className={styles.iconWrapper}>
            <Lock size={32} className={styles.headerIcon} />
          </div>
          <h1 className={styles.title}>ระบบจัดการคุณครู</h1>
          <p className={styles.subtitle}>ลงชื่อเข้าใช้เพื่อจัดการชั้นเรียนของคุณ</p>
        </div>

        <form onSubmit={handleLogin} className={styles.form}>
          <div className={styles.inputGroup}>
            <div className={styles.inputIcon}>
              <Mail size={18} />
            </div>
            <input 
              type="email" 
              placeholder="อีเมล (Email)" 
              className={styles.input}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className={styles.inputGroup}>
            <div className={styles.inputIcon}>
              <Lock size={18} />
            </div>
            <input 
              type="password" 
              placeholder="รหัสผ่าน (Password)" 
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className={styles.forgotPassword}>
            <a href="#">ลืมรหัสผ่าน?</a>
          </div>

          <button 
            type="submit" 
            className={styles.loginButton}
            disabled={loading}
          >
            {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>

        <div className={styles.backLink}>
          <a href="#" onClick={(e) => { e.preventDefault(); router.push('/') }}>
            ← กลับไปหน้าหลัก
          </a>
        </div>
      </div>
    </div>
  )
}
