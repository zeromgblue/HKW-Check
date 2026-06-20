/* eslint-disable */
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ระบบเช็คชื่อและติดตามงานนักเรียน (HKW Check)',
  description: 'โรงเรียนฮั่วเคี้ยววิทยาลัย ขอนแก่น',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  )
}
