import { describe, it, expect } from 'vitest'
import {
  MAX_OFFLINE_ROOMS_PER_SLOT,
  countOverlappingOfflineBookings,
  type OfflineBookingSlotRef,
} from './booking.helpers'
import { parseDateString, timeStringToDate } from '../../utils/date-time'

describe('Kapasitas 2 ruangan OFFLINE (countOverlappingOfflineBookings)', () => {
  const targetDate = parseDateString('2026-12-10')
  const otherDate = parseDateString('2026-12-11')

  const makeBooking = (
    id: string,
    metode: string,
    tanggal: Date,
    jamMulai: string,
    jamSelesai: string
  ): OfflineBookingSlotRef => ({
    id,
    metode,
    jadwal: {
      tanggal,
      jam_mulai: timeStringToDate(jamMulai),
      jam_selesai: timeStringToDate(jamSelesai),
      metode,
    },
  })

  it('menghitung tepat 2 booking OFFLINE di tanggal dan jam yang sama', () => {
    const bookings: OfflineBookingSlotRef[] = [
      makeBooking('b1', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b2', 'OFFLINE', targetDate, '09:00', '10:00'),
    ]

    const count = countOverlappingOfflineBookings(
      bookings,
      targetDate,
      timeStringToDate('09:00'),
      timeStringToDate('10:00')
    )
    expect(count).toBe(2)
    expect(count >= MAX_OFFLINE_ROOMS_PER_SLOT).toBe(true)
  })

  it('tidak menghitung booking ONLINE di jam yang sama', () => {
    const bookings: OfflineBookingSlotRef[] = [
      makeBooking('b1', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b2', 'ONLINE', targetDate, '09:00', '10:00'),
      makeBooking('b3', 'ONLINE', targetDate, '09:00', '10:00'),
    ]

    const count = countOverlappingOfflineBookings(
      bookings,
      targetDate,
      timeStringToDate('09:00'),
      timeStringToDate('10:00')
    )
    expect(count).toBe(1)
  })

  it('tidak menutup jam lain yang tidak bertabrakan (10:00 tetap bebas meski 09:00 penuh)', () => {
    const bookings: OfflineBookingSlotRef[] = [
      makeBooking('b1', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b2', 'OFFLINE', targetDate, '09:00', '10:00'),
    ]

    const countAt10 = countOverlappingOfflineBookings(
      bookings,
      targetDate,
      timeStringToDate('10:00'),
      timeStringToDate('11:00')
    )
    expect(countAt10).toBe(0)
  })

  it('menghitung jam yang bertabrakan sebagian (misal 09:30-10:30 dengan 09:00-10:00)', () => {
    const bookings: OfflineBookingSlotRef[] = [
      makeBooking('b1', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b2', 'OFFLINE', targetDate, '09:30', '10:30'),
    ]

    const count = countOverlappingOfflineBookings(
      bookings,
      targetDate,
      timeStringToDate('09:00'),
      timeStringToDate('10:00')
    )
    expect(count).toBe(2)
  })

  it('mengabaikan booking di tanggal lain dan booking yang dikecualikan (reschedule/continue)', () => {
    const bookings: OfflineBookingSlotRef[] = [
      makeBooking('b1', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b2', 'OFFLINE', targetDate, '09:00', '10:00'),
      makeBooking('b3', 'OFFLINE', otherDate, '09:00', '10:00'),
    ]

    const count = countOverlappingOfflineBookings(
      bookings,
      targetDate,
      timeStringToDate('09:00'),
      timeStringToDate('10:00'),
      'b1'
    )
    expect(count).toBe(1)
  })
})
