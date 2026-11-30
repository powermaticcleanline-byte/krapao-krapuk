// วันที่แบบไทย และวันเงินเดือนเข้า (วันทำงานสุดท้ายของเดือน)

export const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
export const MONTHS_LONG = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']

/** วันหยุดราชการที่วันที่ตายตัว (MM-DD) วันหยุดตามจันทรคติให้ผู้ใช้เลื่อนเองได้ในหน้ารายรับ */
export const FIXED_HOLIDAYS = ['01-01', '04-06', '04-13', '04-14', '04-15', '05-01', '05-04', '06-03', '07-28', '08-12', '10-13', '10-23', '12-05', '12-10', '12-31']

const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => iso(new Date())
export const beYear = (y: number) => y + 543

export function isHoliday(d: Date, extra: string[] = []): boolean {
  const day = d.getDay()
  if (day === 0 || day === 6) return true
  const md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return FIXED_HOLIDAYS.includes(md) || extra.includes(iso(d))
}

/** วันทำงานสุดท้ายของเดือน ถ้าตรงวันหยุดเลื่อนขึ้นมาก่อน (month = 0-11) */
export function lastBusinessDay(year: number, month: number, extra: string[] = []): Date {
  const d = new Date(year, month + 1, 0)
  while (isHoliday(d, extra)) d.setDate(d.getDate() - 1)
  return d
}

export function monthLabel(year: number, month: number, long = true): string {
  return `${(long ? MONTHS_LONG : MONTHS_SHORT)[month]} ${beYear(year)}`
}

/** ป้ายเดือนแบบสั้นที่อยู่ห่างจากเดือนนี้ไป n เดือน เช่น "ส.ค. 70" */
export function monthsFromNow(n: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth() + n, 1)
  return `${MONTHS_SHORT[d.getMonth()]} ${String(beYear(d.getFullYear())).slice(2)}`
}

export function shortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]} ${String(beYear(y)).slice(2)}`
}

/** จำนวนวันจากวันนี้ถึงวันครบกำหนดถัดไป (dueDay ของเดือนนี้หรือเดือนหน้า) */
export function daysUntilDue(dueDay: number, from = new Date()): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let due = new Date(from.getFullYear(), from.getMonth(), dueDay)
  if (due < start) due = new Date(from.getFullYear(), from.getMonth() + 1, dueDay)
  return Math.round((due.getTime() - start.getTime()) / 864e5)
}

/** สตรีคคู่: นับวันติดกันย้อนจากวันนี้ (หรือเมื่อวาน ถ้าวันนี้ยังไม่ครบ) ที่ทั้งคู่จดแล้ว */
export function coupleStreak(days: Record<string, { me?: boolean; partner?: boolean }>, today = new Date(), freezes: string[] = []): number {
  const both = (k: string) => !!(days[k]?.me && days[k]?.partner) || freezes.includes(k)
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!both(iso(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (both(iso(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

/** บิลที่ใส่วันนี้ ครบกำหนดเดือนไหน: ถ้าวันครบกำหนดของเดือนนี้ผ่านไปแล้ว แปลว่าบิลนี้ครบเดือนหน้า */
export function billMonthFor(dueDay: number, now = new Date()): string {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const d = Math.min(dueDay, last) >= now.getDate() ? now : new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
