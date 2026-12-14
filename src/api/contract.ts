import type { Booking, BookingRequest, Service, Slot } from '../booking'

export interface BarberApi {
  services(): Promise<Service[]>
  slots(date: string, serviceIds: string[], partySize: number): Promise<Slot[]>
  book(data: BookingRequest, key: string): Promise<Booking>
  lookup(phone: string): Promise<Booking[]>
  cancel(key: string, id: string): Promise<void>
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}
